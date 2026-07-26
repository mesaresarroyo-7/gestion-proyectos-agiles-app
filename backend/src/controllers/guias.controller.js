const pool = require('../config/db');

const getGuiasEntrada = async (req, res, next) => {
  try {
    const result = await pool.query(`
      SELECT ge.*, c.total AS compra_total, c.fecha_compra,
             p.razon_social AS proveedor_nombre, p.ruc AS proveedor_ruc,
             u.nombre AS usuario_nombre
      FROM guias_entrada ge
      JOIN compras c ON c.id = ge.compra_id
      JOIN proveedores p ON p.id = c.proveedor_id
      JOIN usuarios u ON u.id = ge.usuario_id
      ORDER BY ge.fecha_emision DESC
    `);
    res.json(result.rows);
  } catch (error) {
    next(error);
  }
};

const getGuiaEntradaById = async (req, res, next) => {
  try {
    const guiaResult = await pool.query(
      `SELECT ge.*, c.total AS compra_total, c.fecha_compra,
              p.razon_social AS proveedor_nombre, p.ruc AS proveedor_ruc,
              u.nombre AS usuario_nombre
       FROM guias_entrada ge
       JOIN compras c ON c.id = ge.compra_id
       JOIN proveedores p ON p.id = c.proveedor_id
       JOIN usuarios u ON u.id = ge.usuario_id
       WHERE ge.id = $1`,
      [req.params.id]
    );
    if (guiaResult.rows.length === 0) {
      return res.status(404).json({ error: 'Guía de entrada no encontrada.' });
    }
    const detalles = await pool.query(
      `SELECT dc.cantidad, dc.precio_unitario, dc.subtotal,
              p.nombre AS producto_nombre, p.codigo_barras
       FROM detalle_compras dc
       JOIN productos p ON p.id = dc.producto_id
       WHERE dc.compra_id = $1
       ORDER BY p.nombre`,
      [guiaResult.rows[0].compra_id]
    );
    res.json({ ...guiaResult.rows[0], detalles: detalles.rows });
  } catch (error) {
    next(error);
  }
};

const createGuiaEntrada = async (req, res, next) => {
  try {
    const { numero_guia, compra_id, fecha_recepcion, observaciones } = req.body;
    if (!numero_guia?.trim() || !compra_id) {
      return res.status(400).json({ error: 'Número de guía y compra son requeridos.' });
    }
    const compra = await pool.query(
      "SELECT id FROM compras WHERE id = $1 AND estado = 'COMPLETADA'",
      [compra_id]
    );
    if (compra.rows.length === 0) {
      return res.status(404).json({ error: 'Compra no encontrada o anulada.' });
    }

    const result = await pool.query(
      `INSERT INTO guias_entrada
        (numero_guia, compra_id, usuario_id, fecha_recepcion, observaciones)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [
        numero_guia.trim(),
        compra_id,
        req.user.id,
        fecha_recepcion || null,
        observaciones?.trim() || null
      ]
    );
    res.status(201).json({ message: 'Guía de entrada registrada.', guia: result.rows[0] });
  } catch (error) {
    next(error);
  }
};

const anularGuiaEntrada = async (req, res, next) => {
  try {
    const result = await pool.query(
      `UPDATE guias_entrada
       SET estado = 'ANULADA', updated_at = CURRENT_TIMESTAMP
       WHERE id = $1 AND estado = 'REGISTRADA'
       RETURNING *`,
      [req.params.id]
    );
    if (result.rows.length === 0) {
      return res.status(409).json({ error: 'Guía no encontrada o ya anulada.' });
    }
    res.json({ message: 'Guía de entrada anulada.', guia: result.rows[0] });
  } catch (error) {
    next(error);
  }
};

const getGuiasSalida = async (req, res, next) => {
  try {
    const result = await pool.query(`
      SELECT gs.*, v.numero_comprobante, v.tipo_comprobante, v.total AS venta_total,
             v.fecha_venta, c.nombre AS cliente_nombre,
             u.nombre AS usuario_nombre
      FROM guias_salida gs
      JOIN ventas v ON v.id = gs.venta_id
      LEFT JOIN clientes c ON c.id = v.cliente_id
      JOIN usuarios u ON u.id = gs.usuario_id
      ORDER BY gs.fecha_emision DESC
    `);
    res.json(result.rows);
  } catch (error) {
    next(error);
  }
};

const getGuiaSalidaById = async (req, res, next) => {
  try {
    const guiaResult = await pool.query(
      `SELECT gs.*, v.numero_comprobante, v.tipo_comprobante, v.total AS venta_total,
              v.fecha_venta, c.nombre AS cliente_nombre,
              c.numero_documento AS cliente_documento,
              u.nombre AS usuario_nombre
       FROM guias_salida gs
       JOIN ventas v ON v.id = gs.venta_id
       LEFT JOIN clientes c ON c.id = v.cliente_id
       JOIN usuarios u ON u.id = gs.usuario_id
       WHERE gs.id = $1`,
      [req.params.id]
    );
    if (guiaResult.rows.length === 0) {
      return res.status(404).json({ error: 'Guía de salida no encontrada.' });
    }
    const detalles = await pool.query(
      `SELECT dv.cantidad, dv.precio_unitario, dv.subtotal,
              p.nombre AS producto_nombre, p.codigo_barras
       FROM detalle_ventas dv
       JOIN productos p ON p.id = dv.producto_id
       WHERE dv.venta_id = $1
       ORDER BY p.nombre`,
      [guiaResult.rows[0].venta_id]
    );
    res.json({ ...guiaResult.rows[0], detalles: detalles.rows });
  } catch (error) {
    next(error);
  }
};

const createGuiaSalida = async (req, res, next) => {
  try {
    const { numero_guia, venta_id, destinatario, direccion_entrega, observaciones } = req.body;
    if (!numero_guia?.trim() || !venta_id) {
      return res.status(400).json({ error: 'Número de guía y venta son requeridos.' });
    }
    const venta = await pool.query(
      `SELECT v.id, c.nombre AS cliente_nombre, c.direccion AS cliente_direccion
       FROM ventas v
       LEFT JOIN clientes c ON c.id = v.cliente_id
       WHERE v.id = $1 AND v.estado = 'COMPLETADA'`,
      [venta_id]
    );
    if (venta.rows.length === 0) {
      return res.status(404).json({ error: 'Venta no encontrada o anulada.' });
    }

    const result = await pool.query(
      `INSERT INTO guias_salida
        (numero_guia, venta_id, usuario_id, destinatario, direccion_entrega, observaciones)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *`,
      [
        numero_guia.trim(),
        venta_id,
        req.user.id,
        destinatario?.trim() || venta.rows[0].cliente_nombre || null,
        direccion_entrega?.trim() || venta.rows[0].cliente_direccion || null,
        observaciones?.trim() || null
      ]
    );
    res.status(201).json({ message: 'Guía de salida registrada.', guia: result.rows[0] });
  } catch (error) {
    next(error);
  }
};

const anularGuiaSalida = async (req, res, next) => {
  try {
    const result = await pool.query(
      `UPDATE guias_salida
       SET estado = 'ANULADA', updated_at = CURRENT_TIMESTAMP
       WHERE id = $1 AND estado = 'REGISTRADA'
       RETURNING *`,
      [req.params.id]
    );
    if (result.rows.length === 0) {
      return res.status(409).json({ error: 'Guía no encontrada o ya anulada.' });
    }
    res.json({ message: 'Guía de salida anulada.', guia: result.rows[0] });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getGuiasEntrada,
  getGuiaEntradaById,
  createGuiaEntrada,
  anularGuiaEntrada,
  getGuiasSalida,
  getGuiaSalidaById,
  createGuiaSalida,
  anularGuiaSalida
};
