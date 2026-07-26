const express = require('express');
const {
  getClientes,
  getClienteById,
  createCliente,
  updateCliente,
  deleteCliente
} = require('../controllers/clientes.controller');
const authMiddleware = require('../middlewares/auth.middleware');
const roleMiddleware = require('../middlewares/role.middleware');

const router = express.Router();

router.get('/', authMiddleware, roleMiddleware('admin', 'vendedor'), getClientes);
router.get('/:id', authMiddleware, roleMiddleware('admin', 'vendedor'), getClienteById);
router.post('/', authMiddleware, roleMiddleware('admin', 'vendedor'), createCliente);
router.put('/:id', authMiddleware, roleMiddleware('admin', 'vendedor'), updateCliente);
router.delete('/:id', authMiddleware, roleMiddleware('admin'), deleteCliente);

module.exports = router;
