const pool = require('../config/db');

const BACKUP_FORMAT = 'dollarcity-backup';
const BACKUP_VERSION = 1;
const TABLES = [
  'proveedores',
  'usuarios',
  'productos',
  'clientes',
  'cotizaciones',
  'detalle_cotizaciones',
  'pedidos_compra',
  'detalle_pedidos_compra',
  'ordenes_compra',
  'detalle_ordenes_compra',
  'compras',
  'ventas',
  'detalle_compras',
  'detalle_ventas',
  'kardex',
  'comprobantes',
  'guias_entrada',
  'guias_salida',
  'facturas_compra',
  'detalle_facturas_compra'
];

const getTableColumns = async (client, table) => {
  const result = await client.query(
    `SELECT column_name
     FROM information_schema.columns
     WHERE table_schema = 'public' AND table_name = $1
     ORDER BY ordinal_position`,
    [table]
  );
  return result.rows.map(row => row.column_name);
};

const generarBackup = async (req, res, next) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY');

    const tables = {};
    for (const table of TABLES) {
      const result = await client.query(`SELECT * FROM "${table}" ORDER BY id`);
      tables[table] = result.rows;
    }

    await client.query('COMMIT');

    const backup = {
      format: BACKUP_FORMAT,
      version: BACKUP_VERSION,
      generated_at: new Date().toISOString(),
      generated_by: {
        id: req.user.id,
        email: req.user.email
      },
      tables
    };
    const filename = `backup_dollarcity_${new Date().toISOString().slice(0, 10)}.json`;

    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(JSON.stringify(backup, null, 2));
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    next(error);
  } finally {
    client.release();
  }
};

const infoBackup = async (req, res, next) => {
  try {
    const info = [];
    for (const table of TABLES) {
      const result = await pool.query(`SELECT COUNT(*) AS total FROM "${table}"`);
      info.push({
        tabla: table,
        registros: parseInt(result.rows[0].total, 10)
      });
    }

    const dbSize = await pool.query('SELECT pg_database_size(current_database()) AS size');
    res.json({
      tablas: info,
      total_registros: info.reduce((total, table) => total + table.registros, 0),
      tamaño_bd: parseInt(dbSize.rows[0].size, 10),
      formato_backup: `${BACKUP_FORMAT}/v${BACKUP_VERSION}`,
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    next(error);
  }
};

const validateBackup = (backup) => {
  if (!backup || typeof backup !== 'object' || Array.isArray(backup)) {
    return 'El archivo no contiene un backup válido.';
  }
  if (backup.format !== BACKUP_FORMAT || backup.version !== BACKUP_VERSION) {
    return 'El formato o la versión del backup no es compatible.';
  }
  if (!backup.tables || typeof backup.tables !== 'object' || Array.isArray(backup.tables)) {
    return 'El backup no contiene tablas válidas.';
  }

  const unknownTables = Object.keys(backup.tables).filter(table => !TABLES.includes(table));
  if (unknownTables.length > 0) {
    return `El backup contiene tablas no permitidas: ${unknownTables.join(', ')}.`;
  }

  for (const table of TABLES) {
    if (backup.tables[table] !== undefined && !Array.isArray(backup.tables[table])) {
      return `Los datos de la tabla ${table} no son válidos.`;
    }
  }
  return null;
};

const restaurarBackup = async (req, res, next) => {
  const client = await pool.connect();
  try {
    const { backup, confirmation } = req.body;
    if (confirmation !== 'RESTAURAR') {
      return res.status(400).json({ error: 'Se requiere la confirmación RESTAURAR.' });
    }

    const backupError = validateBackup(backup);
    if (backupError) {
      return res.status(400).json({ error: backupError });
    }

    const totalRows = TABLES.reduce(
      (total, table) => total + (backup.tables[table]?.length || 0),
      0
    );
    if (totalRows === 0) {
      return res.status(400).json({ error: 'El backup no contiene registros.' });
    }
    if (totalRows > 100000) {
      return res.status(413).json({ error: 'El backup supera el límite de 100000 registros.' });
    }

    await client.query('BEGIN');
    const restored = {};

    for (const table of TABLES) {
      const rows = backup.tables[table] || [];
      const allowedColumns = await getTableColumns(client, table);
      const allowedSet = new Set(allowedColumns);
      restored[table] = 0;

      for (const row of rows) {
        if (!row || typeof row !== 'object' || Array.isArray(row)) {
          throw new Error(`Registro inválido en la tabla ${table}.`);
        }

        const columns = Object.keys(row);
        const unknownColumns = columns.filter(column => !allowedSet.has(column));
        if (unknownColumns.length > 0) {
          throw new Error(`Columnas no permitidas en ${table}: ${unknownColumns.join(', ')}.`);
        }
        if (!columns.includes('id') || !Number.isInteger(Number(row.id)) || Number(row.id) <= 0) {
          throw new Error(`Registro sin ID válido en la tabla ${table}.`);
        }

        const values = columns.map(column => row[column]);
        const placeholders = columns.map((_, index) => `$${index + 1}`);
        const updateColumns = columns.filter(column => column !== 'id');
        const conflictAction = updateColumns.length > 0
          ? `DO UPDATE SET ${updateColumns.map(column => `"${column}" = EXCLUDED."${column}"`).join(', ')}`
          : 'DO NOTHING';

        await client.query(
          `INSERT INTO "${table}" (${columns.map(column => `"${column}"`).join(', ')})
           VALUES (${placeholders.join(', ')})
           ON CONFLICT (id) ${conflictAction}`,
          values
        );
        restored[table]++;
      }
    }

    for (const table of TABLES) {
      await client.query(
        `SELECT setval(
          pg_get_serial_sequence('public.${table}', 'id'),
          GREATEST(COALESCE((SELECT MAX(id) FROM "${table}"), 1), 1),
          true
        )`
      );
    }

    await client.query('COMMIT');
    res.json({
      message: 'Restauración completada de forma transaccional.',
      registros_procesados: totalRows,
      tablas: restored
    });
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    next(error);
  } finally {
    client.release();
  }
};

module.exports = { generarBackup, infoBackup, restaurarBackup };
