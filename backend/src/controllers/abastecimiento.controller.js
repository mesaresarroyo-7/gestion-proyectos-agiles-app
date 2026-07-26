const pool = require('../config/db');

const generateNumber = async (client, table, prefix) => {
  await client.query('SELECT pg_advisory_xact_lock(hashtext($1))', [`numero-${table}`]);
  const result = await client.query(`SELECT COALESCE(MAX(id), 0) + 1 AS siguiente FROM ${table}`);
  return `${prefix}-${new Date().getFullYear()}-${String(result.rows[0].siguiente).padStart(5, '0')}`;
};

const normalizeItems = (items, requirePrice = false) => {
  if (!Array.isArray(items) || items.length === 0 || items.length > 100) {
    return { error: 'Debe incluir entre 1 y 100 productos.' };
  }

  const normalized = new Map();
  for (const item of items) {
    const productoId = parseInt(item.producto_id, 10);
    const cantidad = parseInt(item.cantidad, 10);
    const precio = item.precio_unitario ?? item.precio_estimado;
    if (!Number.isInteger(productoId) || !Number.isInteger(cantidad) || cantidad <= 0) {
      return { error: 'Cada producto debe tener ID y cantidad entera positiva.' };
    }
    if (requirePrice && (!Number.isFinite(Number(precio)) || Number(precio) < 0)) {
      return { error: 'Cada producto debe tener un precio válido.' };
    }
    if (normalized.has(productoId)) {
      return { error: 'No se puede repetir un producto en el mismo documento.' };
    }
    normalized.set(productoId, {
      producto_id: productoId,
      cantidad,
      precio: requirePrice ? Number(precio) : (precio === undefined ? null : Number(precio))
    });
  }
  return { items: [...normalized.values()] };
};

const validateProvider = async (client, proveedorId) => {
  const result = await client.query(
    'SELECT id, razon_social FROM proveedores WHERE id = $1 AND activo = true',
    [proveedorId]
  );
  return result.rows[0] || null;
};

const getProducts = async (client, items) => {
  const ids = items.map(item => item.producto_id);
  const result = await client.query(
    `SELECT id, nombre, precio, stock, stock_minimo
     FROM productos
     WHERE id = ANY($1::int[]) AND estado = 'ACTIVO'`,
    [ids]
  );
  if (result.rows.length !== ids.length) {
    throw new Error('Uno o más productos no existen o están inactivos.');
  }
  return new Map(result.rows.map(product => [product.id, product]));
};

const calculateTotals = items => {
  const subtotal = Number(items.reduce(
    (sum, item) => sum + (item.cantidad * item.precio),
    0
  ).toFixed(2));
  const igv = Number((subtotal * 0.18).toFixed(2));
  return { subtotal, igv, total: Number((subtotal + igv).toFixed(2)) };
};

const getCotizaciones = async (req, res, next) => {
  try {
    const result = await pool.query(`
      SELECT c.*, p.razon_social AS proveedor_nombre, p.ruc AS proveedor_ruc,
             u.nombre AS usuario_nombre, COUNT(dc.id)::int AS productos
      FROM cotizaciones c
      JOIN proveedores p ON p.id = c.proveedor_id
      JOIN usuarios u ON u.id = c.usuario_id
      LEFT JOIN detalle_cotizaciones dc ON dc.cotizacion_id = c.id
      GROUP BY c.id, p.id, u.id
      ORDER BY c.fecha_emision DESC
    `);
    res.json(result.rows);
  } catch (error) {
    next(error);
  }
};

const getCotizacionById = async (req, res, next) => {
  try {
    const header = await pool.query(
      `SELECT c.*, p.razon_social AS proveedor_nombre, p.ruc AS proveedor_ruc,
              u.nombre AS usuario_nombre
       FROM cotizaciones c
       JOIN proveedores p ON p.id = c.proveedor_id
       JOIN usuarios u ON u.id = c.usuario_id
       WHERE c.id = $1`,
      [req.params.id]
    );
    if (header.rows.length === 0) {
      return res.status(404).json({ error: 'Cotización no encontrada.' });
    }
    const detail = await pool.query(
      `SELECT dc.*, p.nombre AS producto_nombre, p.codigo_barras
       FROM detalle_cotizaciones dc
       JOIN productos p ON p.id = dc.producto_id
       WHERE dc.cotizacion_id = $1 ORDER BY p.nombre`,
      [req.params.id]
    );
    res.json({ ...header.rows[0], detalles: detail.rows });
  } catch (error) {
    next(error);
  }
};

const createCotizacion = async (req, res, next) => {
  const client = await pool.connect();
  try {
    const proveedorId = parseInt(req.body.proveedor_id, 10);
    const normalized = normalizeItems(req.body.items, true);
    if (normalized.error) return res.status(400).json({ error: normalized.error });

    await client.query('BEGIN');
    const provider = await validateProvider(client, proveedorId);
    if (!provider) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Proveedor no encontrado o inactivo.' });
    }
    await getProducts(client, normalized.items);
    const totals = calculateTotals(normalized.items);
    const number = await generateNumber(client, 'cotizaciones', 'COT');
    const header = await client.query(
      `INSERT INTO cotizaciones
        (numero_cotizacion, proveedor_id, usuario_id, fecha_vencimiento,
         subtotal, igv, total, observaciones)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING *`,
      [
        number, proveedorId, req.user.id, req.body.fecha_vencimiento || null,
        totals.subtotal, totals.igv, totals.total, req.body.observaciones?.trim() || null
      ]
    );
    for (const item of normalized.items) {
      await client.query(
        `INSERT INTO detalle_cotizaciones
          (cotizacion_id, producto_id, cantidad, precio_unitario, subtotal)
         VALUES ($1, $2, $3, $4, $5)`,
        [header.rows[0].id, item.producto_id, item.cantidad, item.precio, item.cantidad * item.precio]
      );
    }
    await client.query('COMMIT');
    res.status(201).json({ message: 'Cotización registrada.', cotizacion: header.rows[0] });
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    next(error);
  } finally {
    client.release();
  }
};

const updateCotizacionEstado = async (req, res, next) => {
  try {
    const { estado } = req.body;
    if (!['APROBADA', 'RECHAZADA'].includes(estado)) {
      return res.status(400).json({ error: 'Estado inválido.' });
    }
    const result = await pool.query(
      `UPDATE cotizaciones SET estado = $1, updated_at = CURRENT_TIMESTAMP
       WHERE id = $2 AND estado = 'PENDIENTE' RETURNING *`,
      [estado, req.params.id]
    );
    if (result.rows.length === 0) {
      return res.status(409).json({ error: 'La cotización no existe o ya fue evaluada.' });
    }
    res.json({ message: `Cotización ${estado.toLowerCase()}.`, cotizacion: result.rows[0] });
  } catch (error) {
    next(error);
  }
};

const createPedidoFromQuote = async (req, res, next) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const quote = await client.query(
      "SELECT * FROM cotizaciones WHERE id = $1 AND estado = 'APROBADA' FOR UPDATE",
      [req.params.id]
    );
    if (quote.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(409).json({ error: 'La cotización debe estar aprobada.' });
    }
    const details = await client.query(
      'SELECT * FROM detalle_cotizaciones WHERE cotizacion_id = $1',
      [req.params.id]
    );
    const number = await generateNumber(client, 'pedidos_compra', 'PED');
    const order = await client.query(
      `INSERT INTO pedidos_compra
        (numero_pedido, proveedor_id, cotizacion_id, usuario_id, origen, observaciones)
       VALUES ($1, $2, $3, $4, 'COTIZACION', $5)
       RETURNING *`,
      [number, quote.rows[0].proveedor_id, quote.rows[0].id, req.user.id, req.body.observaciones || null]
    );
    for (const item of details.rows) {
      const product = await client.query('SELECT stock FROM productos WHERE id = $1', [item.producto_id]);
      await client.query(
        `INSERT INTO detalle_pedidos_compra
          (pedido_id, producto_id, cantidad, precio_estimado, stock_al_generar)
         VALUES ($1, $2, $3, $4, $5)`,
        [order.rows[0].id, item.producto_id, item.cantidad, item.precio_unitario, product.rows[0].stock]
      );
    }
    await client.query('COMMIT');
    res.status(201).json({ message: 'Pedido generado desde cotización.', pedido: order.rows[0] });
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    next(error);
  } finally {
    client.release();
  }
};

const getPedidos = async (req, res, next) => {
  try {
    const result = await pool.query(`
      SELECT pc.*, p.razon_social AS proveedor_nombre, u.nombre AS usuario_nombre,
             c.numero_cotizacion, COUNT(dp.id)::int AS productos
      FROM pedidos_compra pc
      JOIN proveedores p ON p.id = pc.proveedor_id
      JOIN usuarios u ON u.id = pc.usuario_id
      LEFT JOIN cotizaciones c ON c.id = pc.cotizacion_id
      LEFT JOIN detalle_pedidos_compra dp ON dp.pedido_id = pc.id
      GROUP BY pc.id, p.id, u.id, c.id
      ORDER BY pc.fecha_pedido DESC
    `);
    res.json(result.rows);
  } catch (error) {
    next(error);
  }
};

const getPedidoById = async (req, res, next) => {
  try {
    const header = await pool.query(
      `SELECT pc.*, p.razon_social AS proveedor_nombre, u.nombre AS usuario_nombre,
              c.numero_cotizacion
       FROM pedidos_compra pc
       JOIN proveedores p ON p.id = pc.proveedor_id
       JOIN usuarios u ON u.id = pc.usuario_id
       LEFT JOIN cotizaciones c ON c.id = pc.cotizacion_id
       WHERE pc.id = $1`,
      [req.params.id]
    );
    if (header.rows.length === 0) return res.status(404).json({ error: 'Pedido no encontrado.' });
    const detail = await pool.query(
      `SELECT dp.*, p.nombre AS producto_nombre, p.codigo_barras, p.stock
       FROM detalle_pedidos_compra dp
       JOIN productos p ON p.id = dp.producto_id
       WHERE dp.pedido_id = $1 ORDER BY p.nombre`,
      [req.params.id]
    );
    res.json({ ...header.rows[0], detalles: detail.rows });
  } catch (error) {
    next(error);
  }
};

const createPedido = async (req, res, next) => {
  const client = await pool.connect();
  try {
    const proveedorId = parseInt(req.body.proveedor_id, 10);
    const normalized = normalizeItems(req.body.items, false);
    if (normalized.error) return res.status(400).json({ error: normalized.error });

    await client.query('BEGIN');
    if (!await validateProvider(client, proveedorId)) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Proveedor no encontrado o inactivo.' });
    }
    const products = await getProducts(client, normalized.items);
    const number = await generateNumber(client, 'pedidos_compra', 'PED');
    const header = await client.query(
      `INSERT INTO pedidos_compra
        (numero_pedido, proveedor_id, usuario_id, origen, observaciones)
       VALUES ($1, $2, $3, 'MANUAL', $4) RETURNING *`,
      [number, proveedorId, req.user.id, req.body.observaciones?.trim() || null]
    );
    for (const item of normalized.items) {
      const product = products.get(item.producto_id);
      await client.query(
        `INSERT INTO detalle_pedidos_compra
          (pedido_id, producto_id, cantidad, precio_estimado, stock_al_generar)
         VALUES ($1, $2, $3, $4, $5)`,
        [header.rows[0].id, item.producto_id, item.cantidad, item.precio ?? product.precio, product.stock]
      );
    }
    await client.query('COMMIT');
    res.status(201).json({ message: 'Pedido registrado.', pedido: header.rows[0] });
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    next(error);
  } finally {
    client.release();
  }
};

const createAutomaticPedido = async (req, res, next) => {
  const client = await pool.connect();
  try {
    const proveedorId = parseInt(req.body.proveedor_id, 10);
    await client.query('BEGIN');
    if (!await validateProvider(client, proveedorId)) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Proveedor no encontrado o inactivo.' });
    }
    const lowStock = await client.query(
      `SELECT id, stock, stock_minimo, precio,
              GREATEST((stock_minimo * 2) - stock, 1) AS cantidad_sugerida
       FROM productos
       WHERE estado = 'ACTIVO' AND stock <= stock_minimo
       ORDER BY stock`
    );
    if (lowStock.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(409).json({ error: 'No hay productos con stock bajo.' });
    }
    const number = await generateNumber(client, 'pedidos_compra', 'PED');
    const header = await client.query(
      `INSERT INTO pedidos_compra
        (numero_pedido, proveedor_id, usuario_id, origen, observaciones)
       VALUES ($1, $2, $3, 'STOCK_BAJO', $4) RETURNING *`,
      [number, proveedorId, req.user.id, req.body.observaciones || 'Generado automáticamente por stock bajo']
    );
    for (const product of lowStock.rows) {
      await client.query(
        `INSERT INTO detalle_pedidos_compra
          (pedido_id, producto_id, cantidad, precio_estimado, stock_al_generar)
         VALUES ($1, $2, $3, $4, $5)`,
        [header.rows[0].id, product.id, product.cantidad_sugerida, product.precio, product.stock]
      );
    }
    await client.query('COMMIT');
    res.status(201).json({
      message: 'Pedido automático generado.',
      pedido: header.rows[0],
      productos: lowStock.rows.length
    });
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    next(error);
  } finally {
    client.release();
  }
};

const updatePedidoEstado = async (req, res, next) => {
  try {
    const { estado } = req.body;
    if (!['APROBADO', 'CANCELADO'].includes(estado)) {
      return res.status(400).json({ error: 'Estado inválido.' });
    }
    const result = await pool.query(
      `UPDATE pedidos_compra SET estado = $1, updated_at = CURRENT_TIMESTAMP
       WHERE id = $2 AND estado = 'PENDIENTE' RETURNING *`,
      [estado, req.params.id]
    );
    if (result.rows.length === 0) {
      return res.status(409).json({ error: 'El pedido no existe o ya fue procesado.' });
    }
    res.json({ message: `Pedido ${estado.toLowerCase()}.`, pedido: result.rows[0] });
  } catch (error) {
    next(error);
  }
};

const createOrderFromPedido = async (req, res, next) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const pedido = await client.query(
      "SELECT * FROM pedidos_compra WHERE id = $1 AND estado = 'APROBADO' FOR UPDATE",
      [req.params.id]
    );
    if (pedido.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(409).json({ error: 'El pedido debe estar aprobado.' });
    }
    const details = await client.query(
      'SELECT * FROM detalle_pedidos_compra WHERE pedido_id = $1',
      [req.params.id]
    );
    const priced = details.rows.map(item => ({
      ...item,
      precio: Number(item.precio_estimado)
    }));
    const totals = calculateTotals(priced);
    const number = await generateNumber(client, 'ordenes_compra', 'OC');
    const header = await client.query(
      `INSERT INTO ordenes_compra
        (numero_orden, pedido_id, proveedor_id, usuario_id, fecha_entrega_estimada,
         subtotal, igv, total, observaciones)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       RETURNING *`,
      [
        number, pedido.rows[0].id, pedido.rows[0].proveedor_id, req.user.id,
        req.body.fecha_entrega_estimada || null, totals.subtotal, totals.igv, totals.total,
        req.body.observaciones?.trim() || null
      ]
    );
    for (const item of priced) {
      await client.query(
        `INSERT INTO detalle_ordenes_compra
          (orden_id, producto_id, cantidad, precio_unitario, subtotal)
         VALUES ($1, $2, $3, $4, $5)`,
        [header.rows[0].id, item.producto_id, item.cantidad, item.precio, item.cantidad * item.precio]
      );
    }
    await client.query(
      "UPDATE pedidos_compra SET estado = 'CONVERTIDO', updated_at = CURRENT_TIMESTAMP WHERE id = $1",
      [pedido.rows[0].id]
    );
    await client.query('COMMIT');
    res.status(201).json({ message: 'Orden de compra generada.', orden: header.rows[0] });
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    next(error);
  } finally {
    client.release();
  }
};

const getOrdenes = async (req, res, next) => {
  try {
    const result = await pool.query(`
      SELECT oc.*, p.razon_social AS proveedor_nombre, u.nombre AS usuario_nombre,
             pc.numero_pedido, c.id AS compra_id, COUNT(doc.id)::int AS productos
      FROM ordenes_compra oc
      JOIN proveedores p ON p.id = oc.proveedor_id
      JOIN usuarios u ON u.id = oc.usuario_id
      JOIN pedidos_compra pc ON pc.id = oc.pedido_id
      LEFT JOIN compras c ON c.orden_compra_id = oc.id
      LEFT JOIN detalle_ordenes_compra doc ON doc.orden_id = oc.id
      GROUP BY oc.id, p.id, u.id, pc.id, c.id
      ORDER BY oc.fecha_emision DESC
    `);
    res.json(result.rows);
  } catch (error) {
    next(error);
  }
};

const getOrdenById = async (req, res, next) => {
  try {
    const header = await pool.query(
      `SELECT oc.*, p.razon_social AS proveedor_nombre, p.ruc AS proveedor_ruc,
              u.nombre AS usuario_nombre, pc.numero_pedido, c.id AS compra_id
       FROM ordenes_compra oc
       JOIN proveedores p ON p.id = oc.proveedor_id
       JOIN usuarios u ON u.id = oc.usuario_id
       JOIN pedidos_compra pc ON pc.id = oc.pedido_id
       LEFT JOIN compras c ON c.orden_compra_id = oc.id
       WHERE oc.id = $1`,
      [req.params.id]
    );
    if (header.rows.length === 0) return res.status(404).json({ error: 'Orden no encontrada.' });
    const detail = await pool.query(
      `SELECT doc.*, p.nombre AS producto_nombre, p.codigo_barras
       FROM detalle_ordenes_compra doc
       JOIN productos p ON p.id = doc.producto_id
       WHERE doc.orden_id = $1 ORDER BY p.nombre`,
      [req.params.id]
    );
    res.json({ ...header.rows[0], detalles: detail.rows });
  } catch (error) {
    next(error);
  }
};

const receiveOrder = async (req, res, next) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const order = await client.query(
      "SELECT * FROM ordenes_compra WHERE id = $1 AND estado = 'EMITIDA' FOR UPDATE",
      [req.params.id]
    );
    if (order.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(409).json({ error: 'La orden no existe o ya fue procesada.' });
    }
    const details = await client.query(
      'SELECT * FROM detalle_ordenes_compra WHERE orden_id = $1',
      [req.params.id]
    );
    const purchase = await client.query(
      `INSERT INTO compras
        (proveedor_id, usuario_id, orden_compra_id, subtotal, igv, total, estado)
       VALUES ($1, $2, $3, $4, $5, $6, 'COMPLETADA')
       RETURNING *`,
      [
        order.rows[0].proveedor_id, req.user.id, order.rows[0].id,
        order.rows[0].subtotal, order.rows[0].igv, order.rows[0].total
      ]
    );
    for (const item of details.rows) {
      const product = await client.query(
        `UPDATE productos SET stock = stock + $1, updated_at = CURRENT_TIMESTAMP
         WHERE id = $2 RETURNING nombre, stock`,
        [item.cantidad, item.producto_id]
      );
      const stockNew = product.rows[0].stock;
      await client.query(
        `INSERT INTO detalle_compras
          (compra_id, producto_id, cantidad, precio_unitario, subtotal)
         VALUES ($1, $2, $3, $4, $5)`,
        [purchase.rows[0].id, item.producto_id, item.cantidad, item.precio_unitario, item.subtotal]
      );
      await client.query(
        `INSERT INTO kardex
          (producto_id, tipo_movimiento, origen, referencia_id, cantidad,
           stock_anterior, stock_nuevo, descripcion, usuario_id)
         VALUES ($1, 'INGRESO', 'COMPRA', $2, $3, $4, $5, $6, $7)`,
        [
          item.producto_id, purchase.rows[0].id, item.cantidad,
          stockNew - item.cantidad, stockNew,
          `Recepción orden ${order.rows[0].numero_orden} - ${product.rows[0].nombre}`,
          req.user.id
        ]
      );
    }
    await client.query(
      "UPDATE ordenes_compra SET estado = 'RECEPCIONADA', updated_at = CURRENT_TIMESTAMP WHERE id = $1",
      [order.rows[0].id]
    );
    await client.query('COMMIT');
    res.json({ message: 'Orden recibida y stock actualizado.', compra: purchase.rows[0] });
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    next(error);
  } finally {
    client.release();
  }
};

const cancelOrder = async (req, res, next) => {
  try {
    const result = await pool.query(
      `UPDATE ordenes_compra SET estado = 'CANCELADA', updated_at = CURRENT_TIMESTAMP
       WHERE id = $1 AND estado = 'EMITIDA' RETURNING *`,
      [req.params.id]
    );
    if (result.rows.length === 0) {
      return res.status(409).json({ error: 'La orden no existe o no puede cancelarse.' });
    }
    res.json({ message: 'Orden cancelada.', orden: result.rows[0] });
  } catch (error) {
    next(error);
  }
};

const getFacturas = async (req, res, next) => {
  try {
    const result = await pool.query(`
      SELECT fc.*, p.razon_social AS proveedor_nombre, u.nombre AS usuario_nombre,
             oc.numero_orden, COUNT(df.id)::int AS productos
      FROM facturas_compra fc
      JOIN proveedores p ON p.id = fc.proveedor_id
      JOIN usuarios u ON u.id = fc.usuario_id
      JOIN ordenes_compra oc ON oc.id = fc.orden_id
      LEFT JOIN detalle_facturas_compra df ON df.factura_id = fc.id
      GROUP BY fc.id, p.id, u.id, oc.id
      ORDER BY fc.fecha_emision DESC, fc.id DESC
    `);
    res.json(result.rows);
  } catch (error) {
    next(error);
  }
};

const getFacturaById = async (req, res, next) => {
  try {
    const header = await pool.query(
      `SELECT fc.*, p.razon_social AS proveedor_nombre, p.ruc AS proveedor_ruc,
              u.nombre AS usuario_nombre, oc.numero_orden
       FROM facturas_compra fc
       JOIN proveedores p ON p.id = fc.proveedor_id
       JOIN usuarios u ON u.id = fc.usuario_id
       JOIN ordenes_compra oc ON oc.id = fc.orden_id
       WHERE fc.id = $1`,
      [req.params.id]
    );
    if (header.rows.length === 0) return res.status(404).json({ error: 'Factura no encontrada.' });
    const detail = await pool.query(
      `SELECT df.*, p.nombre AS producto_nombre, p.codigo_barras
       FROM detalle_facturas_compra df
       JOIN productos p ON p.id = df.producto_id
       WHERE df.factura_id = $1 ORDER BY p.nombre`,
      [req.params.id]
    );
    res.json({ ...header.rows[0], detalles: detail.rows });
  } catch (error) {
    next(error);
  }
};

const createFactura = async (req, res, next) => {
  const client = await pool.connect();
  try {
    const { orden_id, serie, numero, fecha_emision, fecha_vencimiento, observaciones } = req.body;
    if (!orden_id || !serie?.trim() || !numero?.trim() || !fecha_emision) {
      return res.status(400).json({ error: 'Orden, serie, número y fecha son requeridos.' });
    }
    await client.query('BEGIN');
    const order = await client.query(
      `SELECT oc.*, c.id AS compra_id
       FROM ordenes_compra oc
       LEFT JOIN compras c ON c.orden_compra_id = oc.id
       WHERE oc.id = $1 AND oc.estado = 'RECEPCIONADA'
       FOR UPDATE OF oc`,
      [orden_id]
    );
    if (order.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(409).json({ error: 'La orden debe estar recepcionada antes de registrar su factura.' });
    }
    const header = await client.query(
      `INSERT INTO facturas_compra
        (orden_id, compra_id, proveedor_id, usuario_id, serie, numero,
         fecha_emision, fecha_vencimiento, subtotal, igv, total, observaciones)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
       RETURNING *`,
      [
        order.rows[0].id, order.rows[0].compra_id, order.rows[0].proveedor_id, req.user.id,
        serie.trim().toUpperCase(), numero.trim(), fecha_emision, fecha_vencimiento || null,
        order.rows[0].subtotal, order.rows[0].igv, order.rows[0].total,
        observaciones?.trim() || null
      ]
    );
    await client.query(
      `INSERT INTO detalle_facturas_compra
        (factura_id, producto_id, cantidad, precio_unitario, subtotal)
       SELECT $1, producto_id, cantidad, precio_unitario, subtotal
       FROM detalle_ordenes_compra WHERE orden_id = $2`,
      [header.rows[0].id, order.rows[0].id]
    );
    await client.query('COMMIT');
    res.status(201).json({ message: 'Factura de compra registrada.', factura: header.rows[0] });
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    next(error);
  } finally {
    client.release();
  }
};

module.exports = {
  getCotizaciones,
  getCotizacionById,
  createCotizacion,
  updateCotizacionEstado,
  createPedidoFromQuote,
  getPedidos,
  getPedidoById,
  createPedido,
  createAutomaticPedido,
  updatePedidoEstado,
  createOrderFromPedido,
  getOrdenes,
  getOrdenById,
  receiveOrder,
  cancelOrder,
  getFacturas,
  getFacturaById,
  createFactura
};
