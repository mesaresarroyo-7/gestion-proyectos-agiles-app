const express = require('express');
const {
  getGuiasEntrada,
  getGuiaEntradaById,
  createGuiaEntrada,
  anularGuiaEntrada,
  getGuiasSalida,
  getGuiaSalidaById,
  createGuiaSalida,
  anularGuiaSalida
} = require('../controllers/guias.controller');
const authMiddleware = require('../middlewares/auth.middleware');
const roleMiddleware = require('../middlewares/role.middleware');

const router = express.Router();

router.get('/entrada', authMiddleware, roleMiddleware('admin', 'almacenero'), getGuiasEntrada);
router.get('/entrada/:id', authMiddleware, roleMiddleware('admin', 'almacenero'), getGuiaEntradaById);
router.post('/entrada', authMiddleware, roleMiddleware('admin', 'almacenero'), createGuiaEntrada);
router.post('/entrada/:id/anular', authMiddleware, roleMiddleware('admin'), anularGuiaEntrada);

router.get('/salida', authMiddleware, roleMiddleware('admin', 'almacenero', 'vendedor'), getGuiasSalida);
router.get('/salida/:id', authMiddleware, roleMiddleware('admin', 'almacenero', 'vendedor'), getGuiaSalidaById);
router.post('/salida', authMiddleware, roleMiddleware('admin', 'almacenero', 'vendedor'), createGuiaSalida);
router.post('/salida/:id/anular', authMiddleware, roleMiddleware('admin'), anularGuiaSalida);

module.exports = router;
