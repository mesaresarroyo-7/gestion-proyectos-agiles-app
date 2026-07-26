const express = require('express');
const controller = require('../controllers/abastecimiento.controller');
const authMiddleware = require('../middlewares/auth.middleware');
const roleMiddleware = require('../middlewares/role.middleware');

const router = express.Router();
router.use(authMiddleware, roleMiddleware('admin', 'almacenero'));

router.get('/cotizaciones', controller.getCotizaciones);
router.post('/cotizaciones', controller.createCotizacion);
router.get('/cotizaciones/:id', controller.getCotizacionById);
router.post('/cotizaciones/:id/estado', controller.updateCotizacionEstado);
router.post('/cotizaciones/:id/generar-pedido', controller.createPedidoFromQuote);

router.get('/pedidos', controller.getPedidos);
router.post('/pedidos', controller.createPedido);
router.post('/pedidos/automatico', controller.createAutomaticPedido);
router.get('/pedidos/:id', controller.getPedidoById);
router.post('/pedidos/:id/estado', controller.updatePedidoEstado);
router.post('/pedidos/:id/generar-orden', controller.createOrderFromPedido);

router.get('/ordenes', controller.getOrdenes);
router.get('/ordenes/:id', controller.getOrdenById);
router.post('/ordenes/:id/recibir', controller.receiveOrder);
router.post('/ordenes/:id/cancelar', controller.cancelOrder);

router.get('/facturas', controller.getFacturas);
router.post('/facturas', controller.createFactura);
router.get('/facturas/:id', controller.getFacturaById);

module.exports = router;
