const express = require('express');
const router = express.Router();
const {
  login, getPerfil, registerProveedor, getUsuarios, deleteUsuario,
  registerStaff, updateUsuario, reactivarUsuario, cambiarPassword, resetPassword
} = require('../controllers/auth.controller');
const authMiddleware = require('../middlewares/auth.middleware');
const roleMiddleware = require('../middlewares/role.middleware');
const { loginRateLimit } = require('../middlewares/rateLimit.middleware');

// POST /api/auth/login (con rate limit anti fuerza bruta)
router.post('/login', loginRateLimit, login);

// GET /api/auth/perfil (protegido)
router.get('/perfil', authMiddleware, getPerfil);

// POST /api/auth/register-proveedor (solo admin)
router.post('/register-proveedor', authMiddleware, roleMiddleware('admin'), registerProveedor);

// POST /api/auth/register-staff (solo admin) - DCSA-10
router.post('/register-staff', authMiddleware, roleMiddleware('admin'), registerStaff);

// GET /api/auth/usuarios (solo admin)
router.get('/usuarios', authMiddleware, roleMiddleware('admin'), getUsuarios);

// PUT /api/auth/usuarios/:id (solo admin) - DCSA-10/27
router.put('/usuarios/:id', authMiddleware, roleMiddleware('admin'), updateUsuario);

// DELETE /api/auth/usuarios/:id (solo admin)
router.delete('/usuarios/:id', authMiddleware, roleMiddleware('admin'), deleteUsuario);

// POST /api/auth/usuarios/:id/reactivar (solo admin) - DCSA-27
router.post('/usuarios/:id/reactivar', authMiddleware, roleMiddleware('admin'), reactivarUsuario);

// POST /api/auth/cambiar-password (autenticado) - DCSA-27
router.post('/cambiar-password', authMiddleware, cambiarPassword);

// POST /api/auth/reset-password/:id (solo admin) - DCSA-27
router.post('/reset-password/:id', authMiddleware, roleMiddleware('admin'), resetPassword);

module.exports = router;
