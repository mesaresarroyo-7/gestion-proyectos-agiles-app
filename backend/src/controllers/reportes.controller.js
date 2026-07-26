const pool = require('../config/db');

/**
 * GET /api/reportes/productos-mas-vendidos
 * Reporte de productos más vendidos con totales agregados.
 */
const productosMasVendidos = async (req, res, next) => {
  try {
    const result = await pool.query(`
      SELECT
        p.id,
        p.nombre,
        p.codigo_barras,
        p.categoria,
        p.precio AS precio_actual,
        p.stock AS stock_actual,
        SUM(dv.cantidad) AS total_vendido,
        SUM(dv.subtotal) AS total_ingresos,
        COUNT(dv.id) AS veces_vendido
      FROM detalle_ventas dv
      JOIN productos p ON p.id = dv.producto_id
      JOIN ventas v ON v.id = dv.venta_id
      WHERE v.estado = 'COMPLETADA'
      GROUP BY p.id, p.nombre, p.codigo_barras, p.categoria, p.precio, p.stock
      ORDER BY total_vendido DESC
    `);

    res.json(result.rows);
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/reportes/resumen-dashboard
 * Datos agregados para el dashboard administrativo.
 */
const resumenDashboard = async (req, res, next) => {
  try {
    // Total de ventas completadas
    const ventasResult = await pool.query(
      "SELECT COUNT(*) AS total_ventas, COALESCE(SUM(total), 0) AS ingresos_totales FROM ventas WHERE estado = 'COMPLETADA'"
    );

    // Total de compras
    const comprasResult = await pool.query(
      "SELECT COUNT(*) AS total_compras, COALESCE(SUM(total), 0) AS gastos_totales FROM compras WHERE estado = 'COMPLETADA'"
    );

    // Productos activos
    const productosResult = await pool.query(
      "SELECT COUNT(*) AS total_productos FROM productos WHERE estado = 'ACTIVO'"
    );

    // Productos con stock bajo
    const stockBajoResult = await pool.query(
      "SELECT COUNT(*) AS productos_stock_bajo FROM productos WHERE stock <= stock_minimo AND estado = 'ACTIVO'"
    );

    // Proveedores activos
    const proveedoresResult = await pool.query(
      'SELECT COUNT(*) AS total_proveedores FROM proveedores WHERE activo = true'
    );

    // Ventas del día
    const ventasHoyResult = await pool.query(
      "SELECT COUNT(*) AS ventas_hoy, COALESCE(SUM(total), 0) AS ingresos_hoy FROM ventas WHERE estado = 'COMPLETADA' AND DATE(fecha_venta) = CURRENT_DATE"
    );

    // Últimas 5 ventas
    const ultimasVentasResult = await pool.query(
      `SELECT v.id, v.numero_comprobante, v.tipo_comprobante, v.total, v.fecha_venta, u.nombre AS vendedor
       FROM ventas v
       JOIN usuarios u ON u.id = v.usuario_id
       WHERE v.estado = 'COMPLETADA'
       ORDER BY v.fecha_venta DESC LIMIT 5`
    );

    // Productos con stock bajo (detalle)
    const stockBajoDetalle = await pool.query(
      `SELECT id, nombre, codigo_barras, stock, stock_minimo 
       FROM productos 
       WHERE stock <= stock_minimo AND estado = 'ACTIVO' 
       ORDER BY stock ASC LIMIT 10`
    );

    res.json({
      ventas: {
        total: parseInt(ventasResult.rows[0].total_ventas),
        ingresos: parseFloat(ventasResult.rows[0].ingresos_totales)
      },
      compras: {
        total: parseInt(comprasResult.rows[0].total_compras),
        gastos: parseFloat(comprasResult.rows[0].gastos_totales)
      },
      productos: {
        total: parseInt(productosResult.rows[0].total_productos),
        stock_bajo: parseInt(stockBajoResult.rows[0].productos_stock_bajo)
      },
      proveedores: {
        total: parseInt(proveedoresResult.rows[0].total_proveedores)
      },
      hoy: {
        ventas: parseInt(ventasHoyResult.rows[0].ventas_hoy),
        ingresos: parseFloat(ventasHoyResult.rows[0].ingresos_hoy)
      },
      ultimas_ventas: ultimasVentasResult.rows,
      alertas_stock: stockBajoDetalle.rows
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/reportes/ventas-por-dia
 * Serie de ventas de los últimos N días (default 30) para gráficos.
 * Incluye días sin ventas con valor 0 usando generate_series.
 */
const ventasPorDia = async (req, res, next) => {
  try {
    const dias = Math.min(Math.max(parseInt(req.query.dias, 10) || 30, 7), 90);

    const result = await pool.query(`
      SELECT
        d.dia::date AS fecha,
        COALESCE(COUNT(v.id), 0) AS num_ventas,
        COALESCE(SUM(v.total), 0) AS total_dia
      FROM generate_series(
        CURRENT_DATE - ($1::int - 1) * INTERVAL '1 day',
        CURRENT_DATE,
        INTERVAL '1 day'
      ) AS d(dia)
      LEFT JOIN ventas v 
        ON DATE(v.fecha_venta) = d.dia::date 
        AND v.estado = 'COMPLETADA'
      GROUP BY d.dia
      ORDER BY d.dia ASC
    `, [dias]);

    res.json(result.rows.map(r => ({
      fecha: r.fecha,
      num_ventas: parseInt(r.num_ventas, 10),
      total_dia: parseFloat(r.total_dia)
    })));
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/reportes/ventas-por-categoria
 * Ingresos agrupados por categoría de producto.
 */
const ventasPorCategoria = async (req, res, next) => {
  try {
    const result = await pool.query(`
      SELECT 
        COALESCE(p.categoria, 'Sin categoría') AS categoria,
        SUM(dv.cantidad) AS unidades_vendidas,
        SUM(dv.subtotal) AS ingresos
      FROM detalle_ventas dv
      JOIN productos p ON p.id = dv.producto_id
      JOIN ventas v ON v.id = dv.venta_id
      WHERE v.estado = 'COMPLETADA'
      GROUP BY COALESCE(p.categoria, 'Sin categoría')
      ORDER BY ingresos DESC
    `);

    res.json(result.rows.map(r => ({
      categoria: r.categoria,
      unidades_vendidas: parseInt(r.unidades_vendidas, 10),
      ingresos: parseFloat(r.ingresos)
    })));
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/reportes/inventario-valorizado
 * Valorización del inventario actual (stock x precio de venta),
 * agrupado por categoría, más el total general.
 */
const inventarioValorizado = async (req, res, next) => {
  try {
    const result = await pool.query(`
      SELECT 
        COALESCE(categoria, 'Sin categoría') AS categoria,
        COUNT(*) AS num_productos,
        SUM(stock) AS unidades_totales,
        SUM(stock * precio) AS valor_total
      FROM productos
      WHERE estado = 'ACTIVO'
      GROUP BY COALESCE(categoria, 'Sin categoría')
      ORDER BY valor_total DESC
    `);

    const categorias = result.rows.map(r => ({
      categoria: r.categoria,
      num_productos: parseInt(r.num_productos, 10),
      unidades_totales: parseInt(r.unidades_totales, 10),
      valor_total: parseFloat(r.valor_total)
    }));

    res.json({
      categorias,
      resumen: {
        num_productos: categorias.reduce((a, c) => a + c.num_productos, 0),
        unidades_totales: categorias.reduce((a, c) => a + c.unidades_totales, 0),
        valor_total: parseFloat(categorias.reduce((a, c) => a + c.valor_total, 0).toFixed(2))
      }
    });
  } catch (error) {
    next(error);
  }
};

/* ============================================================
 * NUEVOS ENDPOINTS — DCSA-21 Reportes Compras
 * ============================================================ */

/**
 * GET /api/reportes/compras-por-dia?dias=30
 * Serie de compras de los últimos N días.
 */
const comprasPorDia = async (req, res, next) => {
  try {
    const dias = Math.min(Math.max(parseInt(req.query.dias, 10) || 30, 7), 90);

    const result = await pool.query(`
      SELECT
        d.dia::date AS fecha,
        COALESCE(COUNT(c.id), 0) AS num_compras,
        COALESCE(SUM(c.total), 0) AS total_dia
      FROM generate_series(
        CURRENT_DATE - ($1::int - 1) * INTERVAL '1 day',
        CURRENT_DATE,
        INTERVAL '1 day'
      ) AS d(dia)
      LEFT JOIN compras c
        ON DATE(c.fecha_compra) = d.dia::date
        AND c.estado = 'COMPLETADA'
      GROUP BY d.dia
      ORDER BY d.dia ASC
    `, [dias]);

    res.json(result.rows.map(r => ({
      fecha: r.fecha,
      num_compras: parseInt(r.num_compras, 10),
      total_dia: parseFloat(r.total_dia)
    })));
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/reportes/compras-por-proveedor
 * Total de compras agrupadas por proveedor.
 */
const comprasPorProveedor = async (req, res, next) => {
  try {
    const result = await pool.query(`
      SELECT
        p.id AS proveedor_id,
        p.razon_social,
        p.ruc,
        COUNT(c.id) AS num_compras,
        COALESCE(SUM(c.total), 0) AS total_gastado,
        MAX(c.fecha_compra) AS ultima_compra
      FROM proveedores p
      LEFT JOIN compras c ON c.proveedor_id = p.id AND c.estado = 'COMPLETADA'
      WHERE p.activo = true
      GROUP BY p.id, p.razon_social, p.ruc
      ORDER BY total_gastado DESC
    `);

    res.json(result.rows.map(r => ({
      proveedor_id: r.proveedor_id,
      razon_social: r.razon_social,
      ruc: r.ruc,
      num_compras: parseInt(r.num_compras, 10),
      total_gastado: parseFloat(r.total_gastado),
      ultima_compra: r.ultima_compra
    })));
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/reportes/top-productos-comprados
 * Top productos más comprados (por cantidad ingresada).
 */
const topProductosComprados = async (req, res, next) => {
  try {
    const result = await pool.query(`
      SELECT
        p.id, p.nombre, p.codigo_barras, p.categoria,
        p.stock AS stock_actual,
        SUM(dc.cantidad) AS total_comprado,
        SUM(dc.subtotal) AS total_invertido,
        COUNT(DISTINCT dc.compra_id) AS veces_comprado
      FROM detalle_compras dc
      JOIN productos p ON p.id = dc.producto_id
      JOIN compras c ON c.id = dc.compra_id
      WHERE c.estado = 'COMPLETADA'
      GROUP BY p.id, p.nombre, p.codigo_barras, p.categoria, p.stock
      ORDER BY total_comprado DESC
    `);

    res.json(result.rows.map(r => ({
      id: r.id,
      nombre: r.nombre,
      codigo_barras: r.codigo_barras,
      categoria: r.categoria,
      stock_actual: parseInt(r.stock_actual, 10),
      total_comprado: parseInt(r.total_comprado, 10),
      total_invertido: parseFloat(r.total_invertido),
      veces_comprado: parseInt(r.veces_comprado, 10)
    })));
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/reportes/resumen-compras
 * Resumen general de compras para el dashboard de compras.
 */
const resumenCompras = async (req, res, next) => {
  try {
    const [totalRes, hoyRes, mesRes, provRes] = await Promise.all([
      pool.query("SELECT COUNT(*) AS total, COALESCE(SUM(total), 0) AS monto FROM compras WHERE estado = 'COMPLETADA'"),
      pool.query("SELECT COUNT(*) AS total, COALESCE(SUM(total), 0) AS monto FROM compras WHERE estado = 'COMPLETADA' AND DATE(fecha_compra) = CURRENT_DATE"),
      pool.query("SELECT COUNT(*) AS total, COALESCE(SUM(total), 0) AS monto FROM compras WHERE estado = 'COMPLETADA' AND fecha_compra >= DATE_TRUNC('month', CURRENT_DATE)"),
      pool.query("SELECT COUNT(DISTINCT proveedor_id) AS total FROM compras WHERE estado = 'COMPLETADA'")
    ]);

    res.json({
      total_compras: parseInt(totalRes.rows[0].total, 10),
      monto_total: parseFloat(totalRes.rows[0].monto),
      compras_hoy: parseInt(hoyRes.rows[0].total, 10),
      monto_hoy: parseFloat(hoyRes.rows[0].monto),
      compras_mes: parseInt(mesRes.rows[0].total, 10),
      monto_mes: parseFloat(mesRes.rows[0].monto),
      proveedores_activos: parseInt(provRes.rows[0].total, 10)
    });
  } catch (error) {
    next(error);
  }
};

/* ============================================================
 * NUEVOS ENDPOINTS — DCSA-30 Dashboard Ventas
 * ============================================================ */

/**
 * GET /api/reportes/dashboard-ventas
 * Datos completos para dashboard dedicado de ventas.
 */
const dashboardVentas = async (req, res, next) => {
  try {
    const [totalRes, hoyRes, mesRes, ticketRes, tipoRes, ultimasRes] = await Promise.all([
      pool.query("SELECT COUNT(*) AS total, COALESCE(SUM(total), 0) AS monto FROM ventas WHERE estado = 'COMPLETADA'"),
      pool.query("SELECT COUNT(*) AS total, COALESCE(SUM(total), 0) AS monto FROM ventas WHERE estado = 'COMPLETADA' AND DATE(fecha_venta) = CURRENT_DATE"),
      pool.query("SELECT COUNT(*) AS total, COALESCE(SUM(total), 0) AS monto FROM ventas WHERE estado = 'COMPLETADA' AND fecha_venta >= DATE_TRUNC('month', CURRENT_DATE)"),
      pool.query("SELECT COALESCE(AVG(total), 0) AS ticket_promedio FROM ventas WHERE estado = 'COMPLETADA'"),
      pool.query(`
        SELECT tipo_comprobante, COUNT(*) AS cantidad, COALESCE(SUM(total), 0) AS monto
        FROM ventas WHERE estado = 'COMPLETADA'
        GROUP BY tipo_comprobante ORDER BY monto DESC
      `),
      pool.query(`
        SELECT v.id, v.numero_comprobante, v.tipo_comprobante, v.total, v.fecha_venta,
               v.payment_status, u.nombre AS vendedor
        FROM ventas v JOIN usuarios u ON u.id = v.usuario_id
        WHERE v.estado = 'COMPLETADA'
        ORDER BY v.fecha_venta DESC LIMIT 10
      `)
    ]);

    // Top vendedores
    const vendedoresRes = await pool.query(`
      SELECT u.nombre, COUNT(v.id) AS num_ventas, COALESCE(SUM(v.total), 0) AS monto_total
      FROM ventas v JOIN usuarios u ON u.id = v.usuario_id
      WHERE v.estado = 'COMPLETADA'
      GROUP BY u.id, u.nombre
      ORDER BY monto_total DESC LIMIT 5
    `);

    res.json({
      total_ventas: parseInt(totalRes.rows[0].total, 10),
      monto_total: parseFloat(totalRes.rows[0].monto),
      ventas_hoy: parseInt(hoyRes.rows[0].total, 10),
      monto_hoy: parseFloat(hoyRes.rows[0].monto),
      ventas_mes: parseInt(mesRes.rows[0].total, 10),
      monto_mes: parseFloat(mesRes.rows[0].monto),
      ticket_promedio: parseFloat(parseFloat(ticketRes.rows[0].ticket_promedio).toFixed(2)),
      por_tipo_comprobante: tipoRes.rows.map(r => ({
        tipo: r.tipo_comprobante,
        cantidad: parseInt(r.cantidad, 10),
        monto: parseFloat(r.monto)
      })),
      top_vendedores: vendedoresRes.rows.map(r => ({
        nombre: r.nombre,
        num_ventas: parseInt(r.num_ventas, 10),
        monto_total: parseFloat(r.monto_total)
      })),
      ultimas_ventas: ultimasRes.rows
    });
  } catch (error) {
    next(error);
  }
};

/* ============================================================
 * NUEVOS ENDPOINTS — DCSA-32 Dashboard Almacén
 * ============================================================ */

/**
 * GET /api/reportes/dashboard-almacen
 * Datos completos para dashboard dedicado de almacén.
 */
const dashboardAlmacen = async (req, res, next) => {
  try {
    const [productosRes, stockBajoRes, sinStockRes, movimientosRes, rotacionRes] = await Promise.all([
      pool.query("SELECT COUNT(*) AS total, SUM(stock) AS unidades, SUM(stock * precio) AS valor FROM productos WHERE estado = 'ACTIVO'"),
      pool.query("SELECT COUNT(*) AS total FROM productos WHERE stock <= stock_minimo AND stock > 0 AND estado = 'ACTIVO'"),
      pool.query("SELECT COUNT(*) AS total FROM productos WHERE stock = 0 AND estado = 'ACTIVO'"),
      pool.query(`
        SELECT tipo_movimiento, COUNT(*) AS total, SUM(cantidad) AS unidades
        FROM kardex
        WHERE fecha_movimiento >= CURRENT_DATE - INTERVAL '30 days'
        GROUP BY tipo_movimiento
      `),
      pool.query(`
        SELECT p.id, p.nombre, p.codigo_barras, p.stock, p.stock_minimo, p.precio,
               COALESCE(k.movimientos_30d, 0) AS movimientos_30d,
               COALESCE(k.salidas_30d, 0) AS salidas_30d
        FROM productos p
        LEFT JOIN (
          SELECT producto_id,
                 COUNT(*) AS movimientos_30d,
                 SUM(CASE WHEN tipo_movimiento = 'SALIDA' THEN cantidad ELSE 0 END) AS salidas_30d
          FROM kardex
          WHERE fecha_movimiento >= CURRENT_DATE - INTERVAL '30 days'
          GROUP BY producto_id
        ) k ON k.producto_id = p.id
        WHERE p.estado = 'ACTIVO'
        ORDER BY salidas_30d DESC
        LIMIT 15
      `)
    ]);

    // Alertas de stock
    const alertasRes = await pool.query(`
      SELECT id, nombre, codigo_barras, stock, stock_minimo, categoria
      FROM productos
      WHERE stock <= stock_minimo AND estado = 'ACTIVO'
      ORDER BY stock ASC LIMIT 20
    `);

    // Productos sin movimiento en 30 días
    const sinMovRes = await pool.query(`
      SELECT p.id, p.nombre, p.codigo_barras, p.stock, p.categoria, p.precio
      FROM productos p
      LEFT JOIN kardex k ON k.producto_id = p.id AND k.fecha_movimiento >= CURRENT_DATE - INTERVAL '30 days'
      WHERE p.estado = 'ACTIVO' AND k.id IS NULL
      ORDER BY p.stock DESC
      LIMIT 15
    `);

    const movimientos30d = {};
    movimientosRes.rows.forEach(r => {
      movimientos30d[r.tipo_movimiento] = { total: parseInt(r.total, 10), unidades: parseInt(r.unidades, 10) };
    });

    res.json({
      total_productos: parseInt(productosRes.rows[0].total, 10),
      unidades_totales: parseInt(productosRes.rows[0].unidades, 10),
      valor_inventario: parseFloat(productosRes.rows[0].valor),
      productos_stock_bajo: parseInt(stockBajoRes.rows[0].total, 10),
      productos_sin_stock: parseInt(sinStockRes.rows[0].total, 10),
      movimientos_30d: movimientos30d,
      top_rotacion: rotacionRes.rows,
      alertas_stock: alertasRes.rows,
      sin_movimiento_30d: sinMovRes.rows
    });
  } catch (error) {
    next(error);
  }
};

/* ============================================================
 * NUEVOS ENDPOINTS — DCSA-25 Inventario por Período
 * ============================================================ */

/**
 * GET /api/reportes/inventario-periodo?periodo=diario|semanal|quincenal|mensual|anual&fecha=YYYY-MM-DD
 * Inventario agrupado por periodo usando movimientos de Kardex.
 */
const inventarioPeriodo = async (req, res, next) => {
  try {
    const { periodo = 'mensual', fecha } = req.query;
    const periodosValidos = ['diario', 'semanal', 'quincenal', 'mensual', 'anual'];
    if (!periodosValidos.includes(periodo)) {
      return res.status(400).json({ error: 'Periodo inválido.' });
    }
    if (fecha && !/^\d{4}-\d{2}-\d{2}$/.test(fecha)) {
      return res.status(400).json({ error: 'La fecha debe tener formato YYYY-MM-DD.' });
    }

    const fechaRef = fecha ? new Date(`${fecha}T12:00:00`) : new Date();
    if (Number.isNaN(fechaRef.getTime())) {
      return res.status(400).json({ error: 'Fecha inválida.' });
    }

    let fechaInicio, fechaFin, label;

    switch (periodo) {
      case 'diario':
        fechaInicio = new Date(fechaRef);
        fechaInicio.setHours(0, 0, 0, 0);
        fechaFin = new Date(fechaRef);
        fechaFin.setHours(23, 59, 59, 999);
        label = fechaRef.toLocaleDateString('es-PE');
        break;
      case 'semanal':
        fechaInicio = new Date(fechaRef);
        fechaInicio.setDate(fechaRef.getDate() - ((fechaRef.getDay() + 6) % 7));
        fechaInicio.setHours(0, 0, 0, 0);
        fechaFin = new Date(fechaInicio);
        fechaFin.setDate(fechaInicio.getDate() + 6);
        fechaFin.setHours(23, 59, 59, 999);
        label = `Semana del ${fechaInicio.toLocaleDateString('es-PE')} al ${fechaFin.toLocaleDateString('es-PE')}`;
        break;
      case 'quincenal':
        fechaInicio = new Date(fechaRef.getFullYear(), fechaRef.getMonth(), fechaRef.getDate() <= 15 ? 1 : 16);
        fechaFin = new Date(fechaRef.getFullYear(), fechaRef.getMonth(), fechaRef.getDate() <= 15 ? 15 : new Date(fechaRef.getFullYear(), fechaRef.getMonth() + 1, 0).getDate());
        fechaFin.setHours(23, 59, 59, 999);
        label = `${fechaInicio.toLocaleDateString('es-PE')} - ${fechaFin.toLocaleDateString('es-PE')}`;
        break;
      case 'anual':
        fechaInicio = new Date(fechaRef.getFullYear(), 0, 1);
        fechaFin = new Date(fechaRef.getFullYear(), 11, 31, 23, 59, 59, 999);
        label = `Año ${fechaRef.getFullYear()}`;
        break;
      case 'mensual':
        fechaInicio = new Date(fechaRef.getFullYear(), fechaRef.getMonth(), 1);
        fechaFin = new Date(fechaRef.getFullYear(), fechaRef.getMonth() + 1, 0, 23, 59, 59, 999);
        label = fechaRef.toLocaleDateString('es-PE', { month: 'long', year: 'numeric' });
        break;
    }

    const fechaInicioIso = fechaInicio.toISOString();
    const fechaFinIso = fechaFin.toISOString();

    // Reconstruye el cierre histórico restando del stock actual los movimientos
    // posteriores al periodo. Luego deriva el stock inicial con el neto del periodo.
    const movimientosRes = await pool.query(`
      WITH movimientos AS (
        SELECT
          producto_id,
          SUM(CASE
            WHEN fecha_movimiento BETWEEN $1 AND $2 AND tipo_movimiento = 'INGRESO'
            THEN cantidad ELSE 0
          END) AS ingresos,
          SUM(CASE
            WHEN fecha_movimiento BETWEEN $1 AND $2 AND tipo_movimiento = 'SALIDA'
            THEN cantidad ELSE 0
          END) AS salidas,
          COUNT(*) FILTER (WHERE fecha_movimiento BETWEEN $1 AND $2) AS total_movimientos,
          SUM(CASE
            WHEN fecha_movimiento > $2 AND tipo_movimiento = 'INGRESO' THEN cantidad
            WHEN fecha_movimiento > $2 AND tipo_movimiento = 'SALIDA' THEN -cantidad
            ELSE 0
          END) AS neto_posterior
        FROM kardex
        GROUP BY producto_id
      )
      SELECT
        p.id,
        p.nombre,
        p.codigo_barras,
        p.categoria,
        p.precio,
        p.stock AS stock_actual,
        COALESCE(m.ingresos, 0) AS ingresos,
        COALESCE(m.salidas, 0) AS salidas,
        COALESCE(m.total_movimientos, 0) AS total_movimientos,
        p.stock - COALESCE(m.neto_posterior, 0) AS stock_final,
        p.stock - COALESCE(m.neto_posterior, 0)
          - COALESCE(m.ingresos, 0) + COALESCE(m.salidas, 0) AS stock_inicial
      FROM productos p
      LEFT JOIN movimientos m ON m.producto_id = p.id
      WHERE p.estado = 'ACTIVO'
      ORDER BY total_movimientos DESC, p.nombre
    `, [fechaInicioIso, fechaFinIso]);

    const productos = movimientosRes.rows.map(r => ({
      id: r.id,
      nombre: r.nombre,
      codigo_barras: r.codigo_barras,
      categoria: r.categoria,
      precio: parseFloat(r.precio),
      stock_actual: parseInt(r.stock_actual, 10),
      stock_inicial: parseInt(r.stock_inicial, 10),
      ingresos: parseInt(r.ingresos, 10),
      salidas: parseInt(r.salidas, 10),
      stock_final: parseInt(r.stock_final, 10),
      total_movimientos: parseInt(r.total_movimientos, 10)
    }));

    res.json({
      periodo,
      label,
      fecha_inicio: fechaInicioIso,
      fecha_fin: fechaFinIso,
      resumen: {
        stock_inicial: productos.reduce((total, p) => total + p.stock_inicial, 0),
        total_ingresos: productos.reduce((total, p) => total + p.ingresos, 0),
        total_salidas: productos.reduce((total, p) => total + p.salidas, 0),
        stock_final: productos.reduce((total, p) => total + p.stock_final, 0),
        total_movimientos: productos.reduce((total, p) => total + p.total_movimientos, 0),
        valor_cierre: parseFloat(productos.reduce(
          (total, p) => total + (p.stock_final * p.precio),
          0
        ).toFixed(2))
      },
      productos
    });
  } catch (error) {
    next(error);
  }
};

/* ============================================================
 * NUEVOS ENDPOINTS — DCSA-26 Reportes Almacén
 * ============================================================ */

/**
 * GET /api/reportes/rotacion-inventario
 * Análisis de rotación de inventario por producto.
 */
const rotacionInventario = async (req, res, next) => {
  try {
    const result = await pool.query(`
      SELECT
        p.id, p.nombre, p.codigo_barras, p.categoria, p.stock, p.stock_minimo, p.precio,
        COALESCE(ventas.total_vendido, 0) AS total_vendido_30d,
        COALESCE(compras.total_comprado, 0) AS total_comprado_30d,
        CASE
          WHEN p.stock > 0 AND COALESCE(ventas.total_vendido, 0) > 0
          THEN ROUND(p.stock::numeric / (ventas.total_vendido::numeric / 30), 1)
          ELSE NULL
        END AS dias_inventario
      FROM productos p
      LEFT JOIN (
        SELECT dv.producto_id, SUM(dv.cantidad) AS total_vendido
        FROM detalle_ventas dv
        JOIN ventas v ON v.id = dv.venta_id
        WHERE v.estado = 'COMPLETADA' AND v.fecha_venta >= CURRENT_DATE - INTERVAL '30 days'
        GROUP BY dv.producto_id
      ) ventas ON ventas.producto_id = p.id
      LEFT JOIN (
        SELECT dc.producto_id, SUM(dc.cantidad) AS total_comprado
        FROM detalle_compras dc
        JOIN compras c ON c.id = dc.compra_id
        WHERE c.estado = 'COMPLETADA' AND c.fecha_compra >= CURRENT_DATE - INTERVAL '30 days'
        GROUP BY dc.producto_id
      ) compras ON compras.producto_id = p.id
      WHERE p.estado = 'ACTIVO'
      ORDER BY total_vendido_30d DESC
    `);

    res.json(result.rows.map(r => ({
      ...r,
      stock: parseInt(r.stock, 10),
      stock_minimo: parseInt(r.stock_minimo, 10),
      precio: parseFloat(r.precio),
      total_vendido_30d: parseInt(r.total_vendido_30d, 10),
      total_comprado_30d: parseInt(r.total_comprado_30d, 10),
      dias_inventario: r.dias_inventario ? parseFloat(r.dias_inventario) : null
    })));
  } catch (error) {
    next(error);
  }
};

module.exports = {
  productosMasVendidos,
  resumenDashboard,
  ventasPorDia,
  ventasPorCategoria,
  inventarioValorizado,
  // DCSA-21 Reportes Compras
  comprasPorDia,
  comprasPorProveedor,
  topProductosComprados,
  resumenCompras,
  // DCSA-30 Dashboard Ventas
  dashboardVentas,
  // DCSA-32 Dashboard Almacén
  dashboardAlmacen,
  // DCSA-25 Inventario por Periodo
  inventarioPeriodo,
  // DCSA-26 Reportes Almacén
  rotacionInventario
};
