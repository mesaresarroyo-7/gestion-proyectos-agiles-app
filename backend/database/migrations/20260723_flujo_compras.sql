BEGIN;

CREATE TABLE cotizaciones (
  id SERIAL PRIMARY KEY,
  numero_cotizacion VARCHAR(30) NOT NULL UNIQUE,
  proveedor_id INTEGER NOT NULL REFERENCES proveedores(id) ON DELETE RESTRICT,
  usuario_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE RESTRICT,
  fecha_emision TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  fecha_vencimiento DATE,
  subtotal NUMERIC(12,2) NOT NULL CHECK (subtotal >= 0),
  igv NUMERIC(12,2) NOT NULL CHECK (igv >= 0),
  total NUMERIC(12,2) NOT NULL CHECK (total >= 0),
  observaciones TEXT,
  estado VARCHAR(20) NOT NULL DEFAULT 'PENDIENTE'
    CHECK (estado IN ('PENDIENTE', 'APROBADA', 'RECHAZADA')),
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE detalle_cotizaciones (
  id SERIAL PRIMARY KEY,
  cotizacion_id INTEGER NOT NULL REFERENCES cotizaciones(id) ON DELETE CASCADE,
  producto_id INTEGER NOT NULL REFERENCES productos(id) ON DELETE RESTRICT,
  cantidad INTEGER NOT NULL CHECK (cantidad > 0),
  precio_unitario NUMERIC(10,2) NOT NULL CHECK (precio_unitario >= 0),
  subtotal NUMERIC(12,2) NOT NULL CHECK (subtotal >= 0),
  UNIQUE (cotizacion_id, producto_id)
);

CREATE TABLE pedidos_compra (
  id SERIAL PRIMARY KEY,
  numero_pedido VARCHAR(30) NOT NULL UNIQUE,
  proveedor_id INTEGER NOT NULL REFERENCES proveedores(id) ON DELETE RESTRICT,
  cotizacion_id INTEGER UNIQUE REFERENCES cotizaciones(id) ON DELETE SET NULL,
  usuario_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE RESTRICT,
  origen VARCHAR(20) NOT NULL DEFAULT 'MANUAL'
    CHECK (origen IN ('MANUAL', 'STOCK_BAJO', 'COTIZACION')),
  fecha_pedido TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  observaciones TEXT,
  estado VARCHAR(20) NOT NULL DEFAULT 'PENDIENTE'
    CHECK (estado IN ('PENDIENTE', 'APROBADO', 'CONVERTIDO', 'CANCELADO')),
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE detalle_pedidos_compra (
  id SERIAL PRIMARY KEY,
  pedido_id INTEGER NOT NULL REFERENCES pedidos_compra(id) ON DELETE CASCADE,
  producto_id INTEGER NOT NULL REFERENCES productos(id) ON DELETE RESTRICT,
  cantidad INTEGER NOT NULL CHECK (cantidad > 0),
  precio_estimado NUMERIC(10,2) NOT NULL DEFAULT 0 CHECK (precio_estimado >= 0),
  stock_al_generar INTEGER,
  UNIQUE (pedido_id, producto_id)
);

CREATE TABLE ordenes_compra (
  id SERIAL PRIMARY KEY,
  numero_orden VARCHAR(30) NOT NULL UNIQUE,
  pedido_id INTEGER NOT NULL UNIQUE REFERENCES pedidos_compra(id) ON DELETE RESTRICT,
  proveedor_id INTEGER NOT NULL REFERENCES proveedores(id) ON DELETE RESTRICT,
  usuario_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE RESTRICT,
  fecha_emision TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  fecha_entrega_estimada DATE,
  subtotal NUMERIC(12,2) NOT NULL CHECK (subtotal >= 0),
  igv NUMERIC(12,2) NOT NULL CHECK (igv >= 0),
  total NUMERIC(12,2) NOT NULL CHECK (total >= 0),
  observaciones TEXT,
  estado VARCHAR(20) NOT NULL DEFAULT 'EMITIDA'
    CHECK (estado IN ('EMITIDA', 'RECEPCIONADA', 'CANCELADA')),
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE detalle_ordenes_compra (
  id SERIAL PRIMARY KEY,
  orden_id INTEGER NOT NULL REFERENCES ordenes_compra(id) ON DELETE CASCADE,
  producto_id INTEGER NOT NULL REFERENCES productos(id) ON DELETE RESTRICT,
  cantidad INTEGER NOT NULL CHECK (cantidad > 0),
  precio_unitario NUMERIC(10,2) NOT NULL CHECK (precio_unitario >= 0),
  subtotal NUMERIC(12,2) NOT NULL CHECK (subtotal >= 0),
  UNIQUE (orden_id, producto_id)
);

ALTER TABLE compras
  ADD COLUMN IF NOT EXISTS orden_compra_id INTEGER UNIQUE
  REFERENCES ordenes_compra(id) ON DELETE SET NULL;

CREATE TABLE facturas_compra (
  id SERIAL PRIMARY KEY,
  orden_id INTEGER NOT NULL UNIQUE REFERENCES ordenes_compra(id) ON DELETE RESTRICT,
  compra_id INTEGER UNIQUE REFERENCES compras(id) ON DELETE SET NULL,
  proveedor_id INTEGER NOT NULL REFERENCES proveedores(id) ON DELETE RESTRICT,
  usuario_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE RESTRICT,
  serie VARCHAR(10) NOT NULL,
  numero VARCHAR(20) NOT NULL,
  fecha_emision DATE NOT NULL,
  fecha_vencimiento DATE,
  subtotal NUMERIC(12,2) NOT NULL CHECK (subtotal >= 0),
  igv NUMERIC(12,2) NOT NULL CHECK (igv >= 0),
  total NUMERIC(12,2) NOT NULL CHECK (total >= 0),
  observaciones TEXT,
  estado VARCHAR(20) NOT NULL DEFAULT 'REGISTRADA'
    CHECK (estado IN ('REGISTRADA', 'ANULADA')),
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (proveedor_id, serie, numero)
);

CREATE TABLE detalle_facturas_compra (
  id SERIAL PRIMARY KEY,
  factura_id INTEGER NOT NULL REFERENCES facturas_compra(id) ON DELETE CASCADE,
  producto_id INTEGER NOT NULL REFERENCES productos(id) ON DELETE RESTRICT,
  cantidad INTEGER NOT NULL CHECK (cantidad > 0),
  precio_unitario NUMERIC(10,2) NOT NULL CHECK (precio_unitario >= 0),
  subtotal NUMERIC(12,2) NOT NULL CHECK (subtotal >= 0),
  UNIQUE (factura_id, producto_id)
);

CREATE INDEX idx_cotizaciones_proveedor ON cotizaciones(proveedor_id);
CREATE INDEX idx_cotizaciones_usuario ON cotizaciones(usuario_id);
CREATE INDEX idx_cotizaciones_fecha ON cotizaciones(fecha_emision);
CREATE INDEX idx_detalle_cotizaciones_producto ON detalle_cotizaciones(producto_id);
CREATE INDEX idx_pedidos_proveedor ON pedidos_compra(proveedor_id);
CREATE INDEX idx_pedidos_usuario ON pedidos_compra(usuario_id);
CREATE INDEX idx_pedidos_fecha ON pedidos_compra(fecha_pedido);
CREATE INDEX idx_detalle_pedidos_producto ON detalle_pedidos_compra(producto_id);
CREATE INDEX idx_ordenes_proveedor ON ordenes_compra(proveedor_id);
CREATE INDEX idx_ordenes_usuario ON ordenes_compra(usuario_id);
CREATE INDEX idx_ordenes_fecha ON ordenes_compra(fecha_emision);
CREATE INDEX idx_detalle_ordenes_producto ON detalle_ordenes_compra(producto_id);
CREATE INDEX idx_compras_orden ON compras(orden_compra_id);
CREATE INDEX idx_facturas_compra ON facturas_compra(compra_id);
CREATE INDEX idx_facturas_proveedor ON facturas_compra(proveedor_id);
CREATE INDEX idx_facturas_usuario ON facturas_compra(usuario_id);
CREATE INDEX idx_facturas_fecha ON facturas_compra(fecha_emision);
CREATE INDEX idx_detalle_facturas_producto ON detalle_facturas_compra(producto_id);

ALTER TABLE cotizaciones ENABLE ROW LEVEL SECURITY;
ALTER TABLE detalle_cotizaciones ENABLE ROW LEVEL SECURITY;
ALTER TABLE pedidos_compra ENABLE ROW LEVEL SECURITY;
ALTER TABLE detalle_pedidos_compra ENABLE ROW LEVEL SECURITY;
ALTER TABLE ordenes_compra ENABLE ROW LEVEL SECURITY;
ALTER TABLE detalle_ordenes_compra ENABLE ROW LEVEL SECURITY;
ALTER TABLE facturas_compra ENABLE ROW LEVEL SECURITY;
ALTER TABLE detalle_facturas_compra ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE
  cotizaciones, detalle_cotizaciones, pedidos_compra, detalle_pedidos_compra,
  ordenes_compra, detalle_ordenes_compra, facturas_compra, detalle_facturas_compra
  FROM anon, authenticated;
REVOKE ALL ON SEQUENCE
  cotizaciones_id_seq, detalle_cotizaciones_id_seq,
  pedidos_compra_id_seq, detalle_pedidos_compra_id_seq,
  ordenes_compra_id_seq, detalle_ordenes_compra_id_seq,
  facturas_compra_id_seq, detalle_facturas_compra_id_seq
  FROM anon, authenticated;

COMMIT;
