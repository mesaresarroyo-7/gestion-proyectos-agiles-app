-- ============================================================
-- SCHEMA: Sistema de Gestión DollarCity - Sede Santa Anita
-- Base de datos: dollarcity_santa_anita
-- ============================================================

-- Eliminar tablas en orden correcto (dependencias)
DROP TABLE IF EXISTS detalle_facturas_compra CASCADE;
DROP TABLE IF EXISTS facturas_compra CASCADE;
DROP TABLE IF EXISTS comprobantes CASCADE;
DROP TABLE IF EXISTS guias_salida CASCADE;
DROP TABLE IF EXISTS guias_entrada CASCADE;
DROP TABLE IF EXISTS kardex CASCADE;
DROP TABLE IF EXISTS detalle_ventas CASCADE;
DROP TABLE IF EXISTS ventas CASCADE;
DROP TABLE IF EXISTS detalle_compras CASCADE;
DROP TABLE IF EXISTS compras CASCADE;
DROP TABLE IF EXISTS detalle_ordenes_compra CASCADE;
DROP TABLE IF EXISTS ordenes_compra CASCADE;
DROP TABLE IF EXISTS detalle_pedidos_compra CASCADE;
DROP TABLE IF EXISTS pedidos_compra CASCADE;
DROP TABLE IF EXISTS detalle_cotizaciones CASCADE;
DROP TABLE IF EXISTS cotizaciones CASCADE;
DROP TABLE IF EXISTS productos CASCADE;
DROP TABLE IF EXISTS clientes CASCADE;
DROP TABLE IF EXISTS proveedores CASCADE;
DROP TABLE IF EXISTS usuarios CASCADE;

-- ============================================================
-- TABLA: usuarios
-- ============================================================
CREATE TABLE usuarios (
    id SERIAL PRIMARY KEY,
    nombre VARCHAR(100) NOT NULL,
    email VARCHAR(150) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    rol VARCHAR(20) NOT NULL CHECK (rol IN ('admin', 'vendedor', 'almacenero', 'proveedor')),
    activo BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_usuarios_email ON usuarios(email);
CREATE INDEX idx_usuarios_rol ON usuarios(rol);

-- ============================================================
-- TABLA: productos
-- ============================================================
CREATE TABLE productos (
    id SERIAL PRIMARY KEY,
    codigo_barras VARCHAR(50) UNIQUE NOT NULL,
    nombre VARCHAR(200) NOT NULL,
    descripcion TEXT,
    categoria VARCHAR(100),
    precio NUMERIC(10,2) NOT NULL CHECK (precio >= 0),
    stock INTEGER NOT NULL DEFAULT 0 CHECK (stock >= 0),
    stock_minimo INTEGER NOT NULL DEFAULT 5,
    estado VARCHAR(20) NOT NULL DEFAULT 'ACTIVO' CHECK (estado IN ('ACTIVO', 'INACTIVO')),
    imagen_url VARCHAR(500),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_productos_codigo ON productos(codigo_barras);
CREATE INDEX idx_productos_nombre ON productos(nombre);
CREATE INDEX idx_productos_estado ON productos(estado);
CREATE INDEX idx_productos_categoria ON productos(categoria);

-- ============================================================
-- TABLA: proveedores
-- ============================================================
CREATE TABLE proveedores (
    id SERIAL PRIMARY KEY,
    ruc VARCHAR(20) UNIQUE NOT NULL,
    razon_social VARCHAR(200) NOT NULL,
    telefono VARCHAR(20),
    email VARCHAR(150),
    direccion TEXT,
    activo BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_proveedores_ruc ON proveedores(ruc);

ALTER TABLE usuarios
    ADD COLUMN proveedor_id INTEGER REFERENCES proveedores(id) ON DELETE SET NULL;
CREATE INDEX idx_usuarios_proveedor ON usuarios(proveedor_id);

-- ============================================================
-- TABLA: clientes
-- ============================================================
CREATE TABLE clientes (
    id SERIAL PRIMARY KEY,
    tipo_documento VARCHAR(12) NOT NULL CHECK (tipo_documento IN ('DNI', 'RUC', 'CE', 'PASAPORTE')),
    numero_documento VARCHAR(20) UNIQUE NOT NULL,
    nombre VARCHAR(200) NOT NULL,
    email VARCHAR(150),
    telefono VARCHAR(20),
    direccion TEXT,
    activo BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_clientes_nombre ON clientes(nombre);
CREATE INDEX idx_clientes_activo ON clientes(activo);

-- ============================================================
-- TABLA: compras
-- ============================================================
CREATE TABLE compras (
    id SERIAL PRIMARY KEY,
    proveedor_id INTEGER NOT NULL REFERENCES proveedores(id),
    usuario_id INTEGER NOT NULL REFERENCES usuarios(id),
    subtotal NUMERIC(12,2) NOT NULL,
    igv NUMERIC(12,2) NOT NULL,
    total NUMERIC(12,2) NOT NULL,
    fecha_compra TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    estado VARCHAR(20) NOT NULL DEFAULT 'COMPLETADA' CHECK (estado IN ('COMPLETADA', 'ANULADA'))
);

CREATE INDEX idx_compras_proveedor ON compras(proveedor_id);
CREATE INDEX idx_compras_usuario ON compras(usuario_id);
CREATE INDEX idx_compras_fecha ON compras(fecha_compra);

-- ============================================================
-- TABLA: detalle_compras
-- ============================================================
CREATE TABLE detalle_compras (
    id SERIAL PRIMARY KEY,
    compra_id INTEGER NOT NULL REFERENCES compras(id) ON DELETE CASCADE,
    producto_id INTEGER NOT NULL REFERENCES productos(id),
    cantidad INTEGER NOT NULL CHECK (cantidad > 0),
    precio_unitario NUMERIC(10,2) NOT NULL CHECK (precio_unitario >= 0),
    subtotal NUMERIC(12,2) NOT NULL
);

CREATE INDEX idx_detalle_compras_compra ON detalle_compras(compra_id);
CREATE INDEX idx_detalle_compras_producto ON detalle_compras(producto_id);

-- ============================================================
-- TABLA: ventas
-- ============================================================
CREATE TABLE ventas (
    id SERIAL PRIMARY KEY,
    usuario_id INTEGER NOT NULL REFERENCES usuarios(id),
    cliente_id INTEGER REFERENCES clientes(id) ON DELETE SET NULL,
    tipo_comprobante VARCHAR(10) NOT NULL CHECK (tipo_comprobante IN ('BOLETA', 'FACTURA')),
    numero_comprobante VARCHAR(20) NOT NULL,
    subtotal NUMERIC(12,2) NOT NULL,
    igv NUMERIC(12,2) NOT NULL,
    total NUMERIC(12,2) NOT NULL,
    payment_token VARCHAR(100),
    payment_status VARCHAR(20) DEFAULT 'PENDING' CHECK (payment_status IN ('PENDING', 'APPROVED', 'REJECTED')),
    payment_reference VARCHAR(100),
    fecha_venta TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    estado VARCHAR(20) NOT NULL DEFAULT 'COMPLETADA' CHECK (estado IN ('COMPLETADA', 'ANULADA'))
);

CREATE INDEX idx_ventas_usuario ON ventas(usuario_id);
CREATE INDEX idx_ventas_cliente ON ventas(cliente_id);
CREATE INDEX idx_ventas_fecha ON ventas(fecha_venta);
CREATE INDEX idx_ventas_comprobante ON ventas(numero_comprobante);
CREATE INDEX idx_ventas_estado ON ventas(estado);

-- ============================================================
-- TABLA: detalle_ventas
-- ============================================================
CREATE TABLE detalle_ventas (
    id SERIAL PRIMARY KEY,
    venta_id INTEGER NOT NULL REFERENCES ventas(id) ON DELETE CASCADE,
    producto_id INTEGER NOT NULL REFERENCES productos(id),
    cantidad INTEGER NOT NULL CHECK (cantidad > 0),
    precio_unitario NUMERIC(10,2) NOT NULL CHECK (precio_unitario >= 0),
    subtotal NUMERIC(12,2) NOT NULL
);

CREATE INDEX idx_detalle_ventas_venta ON detalle_ventas(venta_id);
CREATE INDEX idx_detalle_ventas_producto ON detalle_ventas(producto_id);

-- ============================================================
-- TABLA: kardex
-- ============================================================
CREATE TABLE kardex (
    id SERIAL PRIMARY KEY,
    producto_id INTEGER NOT NULL REFERENCES productos(id),
    tipo_movimiento VARCHAR(10) NOT NULL CHECK (tipo_movimiento IN ('INGRESO', 'SALIDA')),
    origen VARCHAR(10) NOT NULL CHECK (origen IN ('COMPRA', 'VENTA')),
    referencia_id INTEGER NOT NULL,
    cantidad INTEGER NOT NULL CHECK (cantidad > 0),
    stock_anterior INTEGER NOT NULL,
    stock_nuevo INTEGER NOT NULL,
    descripcion TEXT,
    fecha_movimiento TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    usuario_id INTEGER NOT NULL REFERENCES usuarios(id)
);

CREATE INDEX idx_kardex_producto ON kardex(producto_id);
CREATE INDEX idx_kardex_tipo ON kardex(tipo_movimiento);
CREATE INDEX idx_kardex_fecha ON kardex(fecha_movimiento);
CREATE INDEX idx_kardex_origen ON kardex(origen);
CREATE INDEX idx_kardex_usuario ON kardex(usuario_id);

-- ============================================================
-- TABLA: comprobantes
-- ============================================================
CREATE TABLE comprobantes (
    id SERIAL PRIMARY KEY,
    venta_id INTEGER NOT NULL REFERENCES ventas(id) ON DELETE CASCADE,
    tipo_comprobante VARCHAR(10) NOT NULL CHECK (tipo_comprobante IN ('BOLETA', 'FACTURA')),
    numero_comprobante VARCHAR(20) NOT NULL,
    subtotal NUMERIC(12,2) NOT NULL,
    igv NUMERIC(12,2) NOT NULL,
    total NUMERIC(12,2) NOT NULL,
    fecha_emision TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_comprobantes_venta ON comprobantes(venta_id);
CREATE INDEX idx_comprobantes_numero ON comprobantes(numero_comprobante);

-- ============================================================
-- TABLAS: guias de entrada y salida
-- ============================================================
CREATE TABLE guias_entrada (
    id SERIAL PRIMARY KEY,
    numero_guia VARCHAR(30) UNIQUE NOT NULL,
    compra_id INTEGER NOT NULL REFERENCES compras(id) ON DELETE RESTRICT,
    usuario_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE RESTRICT,
    fecha_emision TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    fecha_recepcion TIMESTAMP,
    observaciones TEXT,
    estado VARCHAR(20) NOT NULL DEFAULT 'REGISTRADA' CHECK (estado IN ('REGISTRADA', 'ANULADA')),
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_guias_entrada_compra ON guias_entrada(compra_id);
CREATE INDEX idx_guias_entrada_usuario ON guias_entrada(usuario_id);
CREATE INDEX idx_guias_entrada_fecha ON guias_entrada(fecha_emision);

CREATE TABLE guias_salida (
    id SERIAL PRIMARY KEY,
    numero_guia VARCHAR(30) UNIQUE NOT NULL,
    venta_id INTEGER NOT NULL REFERENCES ventas(id) ON DELETE RESTRICT,
    usuario_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE RESTRICT,
    fecha_emision TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    destinatario VARCHAR(200),
    direccion_entrega TEXT,
    observaciones TEXT,
    estado VARCHAR(20) NOT NULL DEFAULT 'REGISTRADA' CHECK (estado IN ('REGISTRADA', 'ANULADA')),
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_guias_salida_venta ON guias_salida(venta_id);
CREATE INDEX idx_guias_salida_usuario ON guias_salida(usuario_id);
CREATE INDEX idx_guias_salida_fecha ON guias_salida(fecha_emision);

-- ============================================================
-- TABLAS: flujo de abastecimiento
-- ============================================================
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
    ADD COLUMN orden_compra_id INTEGER UNIQUE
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

ALTER TABLE clientes ENABLE ROW LEVEL SECURITY;
ALTER TABLE guias_entrada ENABLE ROW LEVEL SECURITY;
ALTER TABLE guias_salida ENABLE ROW LEVEL SECURITY;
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
