BEGIN;

CREATE TABLE IF NOT EXISTS clientes (
  id SERIAL PRIMARY KEY,
  tipo_documento VARCHAR(12) NOT NULL
    CHECK (tipo_documento IN ('DNI', 'RUC', 'CE', 'PASAPORTE')),
  numero_documento VARCHAR(20) NOT NULL UNIQUE,
  nombre VARCHAR(200) NOT NULL,
  email VARCHAR(150),
  telefono VARCHAR(20),
  direccion TEXT,
  activo BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

ALTER TABLE ventas
  ADD COLUMN IF NOT EXISTS cliente_id INTEGER
  REFERENCES clientes(id) ON DELETE SET NULL;

CREATE TABLE IF NOT EXISTS guias_entrada (
  id SERIAL PRIMARY KEY,
  numero_guia VARCHAR(30) NOT NULL UNIQUE,
  compra_id INTEGER NOT NULL REFERENCES compras(id) ON DELETE RESTRICT,
  usuario_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE RESTRICT,
  fecha_emision TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  fecha_recepcion TIMESTAMP,
  observaciones TEXT,
  estado VARCHAR(20) NOT NULL DEFAULT 'REGISTRADA'
    CHECK (estado IN ('REGISTRADA', 'ANULADA')),
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS guias_salida (
  id SERIAL PRIMARY KEY,
  numero_guia VARCHAR(30) NOT NULL UNIQUE,
  venta_id INTEGER NOT NULL REFERENCES ventas(id) ON DELETE RESTRICT,
  usuario_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE RESTRICT,
  fecha_emision TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  destinatario VARCHAR(200),
  direccion_entrega TEXT,
  observaciones TEXT,
  estado VARCHAR(20) NOT NULL DEFAULT 'REGISTRADA'
    CHECK (estado IN ('REGISTRADA', 'ANULADA')),
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_clientes_nombre
  ON clientes(nombre);
CREATE INDEX IF NOT EXISTS idx_clientes_activo
  ON clientes(activo);
CREATE INDEX IF NOT EXISTS idx_ventas_cliente
  ON ventas(cliente_id);
CREATE INDEX IF NOT EXISTS idx_guias_entrada_compra
  ON guias_entrada(compra_id);
CREATE INDEX IF NOT EXISTS idx_guias_entrada_usuario
  ON guias_entrada(usuario_id);
CREATE INDEX IF NOT EXISTS idx_guias_entrada_fecha
  ON guias_entrada(fecha_emision);
CREATE INDEX IF NOT EXISTS idx_guias_salida_venta
  ON guias_salida(venta_id);
CREATE INDEX IF NOT EXISTS idx_guias_salida_usuario
  ON guias_salida(usuario_id);
CREATE INDEX IF NOT EXISTS idx_guias_salida_fecha
  ON guias_salida(fecha_emision);

ALTER TABLE clientes ENABLE ROW LEVEL SECURITY;
ALTER TABLE guias_entrada ENABLE ROW LEVEL SECURITY;
ALTER TABLE guias_salida ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE clientes, guias_entrada, guias_salida FROM anon, authenticated;
REVOKE ALL ON SEQUENCE clientes_id_seq, guias_entrada_id_seq, guias_salida_id_seq
  FROM anon, authenticated;

COMMIT;
