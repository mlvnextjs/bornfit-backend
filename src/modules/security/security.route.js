import express from 'express';
import { securityController } from './security.controller.js';
import { authenticateJWT, authorizeAdmin } from '../../../middlewares/auth.js';

const router = express.Router();

// Hanya admin yang bisa akses endpoint ini
router.get('/stats', authenticateJWT, authorizeAdmin, securityController.getStats);
router.post('/unblock-ip', authenticateJWT, authorizeAdmin, securityController.unblockIP);
router.post('/unlock-account', authenticateJWT, authorizeAdmin, securityController.unlockAccount);

export default router;
