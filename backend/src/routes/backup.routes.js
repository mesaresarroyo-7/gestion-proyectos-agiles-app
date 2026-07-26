const express = require('express');
const router = express.Router();
const { generarBackup, infoBackup, restaurarBackup } = require('../controllers/backup.controller');
const authMiddleware = require('../middlewares/auth.middleware');
const roleMiddleware = require('../middlewares/role.middleware');

// GET /api/backup/info - Info de la BD (solo admin)
router.get('/info', authMiddleware, roleMiddleware('admin'), infoBackup);

// GET /api/backup/generar - Descargar backup SQL (solo admin)
router.get('/generar', authMiddleware, roleMiddleware('admin'), generarBackup);

// POST /api/backup/restaurar - Restaurar desde SQL (solo admin)
router.post('/restaurar', authMiddleware, roleMiddleware('admin'), restaurarBackup);

module.exports = router;
