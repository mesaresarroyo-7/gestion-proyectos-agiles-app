const express = require('express');
const router = express.Router();
const {
  productosMasVendidos,
  resumenDashboard,
  ventasPorDia,
  ventasPorCategoria,
  inventarioValorizado,
  comprasPorDia,
  comprasPorProveedor,
  topProductosComprados,
  resumenCompras,
  dashboardVentas,
  dashboardAlmacen,
  inventarioPeriodo,
  rotacionInventario
} = require('../controllers/reportes.controller');
const authMiddleware = require('../middlewares/auth.middleware');
const roleMiddleware = require('../middlewares/role.middleware');

// ===== Reportes existentes =====
router.get('/productos-mas-vendidos', authMiddleware, roleMiddleware('admin'), productosMasVendidos);
router.get('/dashboard', authMiddleware, resumenDashboard);
router.get('/ventas-por-dia', authMiddleware, roleMiddleware('admin'), ventasPorDia);
router.get('/ventas-por-categoria', authMiddleware, roleMiddleware('admin'), ventasPorCategoria);
router.get('/inventario-valorizado', authMiddleware, roleMiddleware('admin'), inventarioValorizado);

// ===== DCSA-21 Reportes de Compras =====
router.get('/compras-por-dia', authMiddleware, roleMiddleware('admin'), comprasPorDia);
router.get('/compras-por-proveedor', authMiddleware, roleMiddleware('admin'), comprasPorProveedor);
router.get('/top-productos-comprados', authMiddleware, roleMiddleware('admin'), topProductosComprados);
router.get('/resumen-compras', authMiddleware, roleMiddleware('admin'), resumenCompras);

// ===== DCSA-30 Dashboard Ventas =====
router.get('/dashboard-ventas', authMiddleware, roleMiddleware('admin'), dashboardVentas);

// ===== DCSA-32 Dashboard Almacén =====
router.get('/dashboard-almacen', authMiddleware, roleMiddleware('admin', 'almacenero'), dashboardAlmacen);

// ===== DCSA-25 Inventario por Periodo =====
router.get('/inventario-periodo', authMiddleware, roleMiddleware('admin', 'almacenero'), inventarioPeriodo);

// ===== DCSA-26 Reportes Almacén =====
router.get('/rotacion-inventario', authMiddleware, roleMiddleware('admin', 'almacenero'), rotacionInventario);

module.exports = router;
