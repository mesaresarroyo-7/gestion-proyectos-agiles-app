const pool = require('../config/db');

const TIPOS_DOCUMENTO = ['DNI', 'RUC', 'CE', 'PASAPORTE'];

const getClientes = async (req, res, next) => {
  try {
    const { buscar, incluir_inactivos } = req.query;
    const params = [];
    const conditions = [];

    if (incluir_inactivos !== 'true') {
      conditions.push('activo = true');
    }
    if (buscar) {
      params.push(`%${buscar}%`);
      conditions.push(`(
        LOWER(nombre) LIKE LOWER($${params.length})
        OR numero_documento LIKE $${params.length}
        OR LOWER(COALESCE(email, '')) LIKE LOWER($${params.length})
      )`);
    }

    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const result = await pool.query(
      `SELECT *
       FROM clientes
       ${where}
       ORDER BY activo DESC, nombre`,
      params
    );
    res.json(result.rows);
  } catch (error) {
    next(error);
  }
};

const getClienteById = async (req, res, next) => {
  try {
    const result = await pool.query('SELECT * FROM clientes WHERE id = $1', [req.params.id]);
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Cliente no encontrado.' });
    }
    res.json(result.rows[0]);
  } catch (error) {
    next(error);
  }
};

const createCliente = async (req, res, next) => {
  try {
    const { tipo_documento, numero_documento, nombre, email, telefono, direccion } = req.body;
    if (!TIPOS_DOCUMENTO.includes(tipo_documento)) {
      return res.status(400).json({ error: 'Tipo de documento inválido.' });
    }
    if (!numero_documento?.trim() || !nombre?.trim()) {
      return res.status(400).json({ error: 'Número de documento y nombre son requeridos.' });
    }

    const result = await pool.query(
      `INSERT INTO clientes
        (tipo_documento, numero_documento, nombre, email, telefono, direccion)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *`,
      [
        tipo_documento,
        numero_documento.trim(),
        nombre.trim(),
        email?.trim() || null,
        telefono?.trim() || null,
        direccion?.trim() || null
      ]
    );
    res.status(201).json({ message: 'Cliente registrado exitosamente.', cliente: result.rows[0] });
  } catch (error) {
    next(error);
  }
};

const updateCliente = async (req, res, next) => {
  try {
    const { tipo_documento, numero_documento, nombre, email, telefono, direccion, activo } = req.body;
    if (tipo_documento && !TIPOS_DOCUMENTO.includes(tipo_documento)) {
      return res.status(400).json({ error: 'Tipo de documento inválido.' });
    }

    const fields = [];
    const values = [];
    const addField = (field, value) => {
      values.push(value);
      fields.push(`${field} = $${values.length}`);
    };

    if (tipo_documento !== undefined) addField('tipo_documento', tipo_documento);
    if (numero_documento !== undefined) addField('numero_documento', numero_documento.trim());
    if (nombre !== undefined) addField('nombre', nombre.trim());
    if (email !== undefined) addField('email', email?.trim() || null);
    if (telefono !== undefined) addField('telefono', telefono?.trim() || null);
    if (direccion !== undefined) addField('direccion', direccion?.trim() || null);
    if (typeof activo === 'boolean') addField('activo', activo);

    if (fields.length === 0) {
      return res.status(400).json({ error: 'Debe enviar al menos un campo para actualizar.' });
    }

    fields.push('updated_at = CURRENT_TIMESTAMP');
    values.push(req.params.id);
    const result = await pool.query(
      `UPDATE clientes
       SET ${fields.join(', ')}
       WHERE id = $${values.length}
       RETURNING *`,
      values
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Cliente no encontrado.' });
    }
    res.json({ message: 'Cliente actualizado exitosamente.', cliente: result.rows[0] });
  } catch (error) {
    next(error);
  }
};

const deleteCliente = async (req, res, next) => {
  try {
    const result = await pool.query(
      `UPDATE clientes
       SET activo = false, updated_at = CURRENT_TIMESTAMP
       WHERE id = $1
       RETURNING *`,
      [req.params.id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Cliente no encontrado.' });
    }
    res.json({ message: 'Cliente desactivado exitosamente.', cliente: result.rows[0] });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getClientes,
  getClienteById,
  createCliente,
  updateCliente,
  deleteCliente
};
