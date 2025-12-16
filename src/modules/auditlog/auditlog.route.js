import express from 'express';
import { auditLogController } from './auditlog.controller.js';
import { authenticateJWT } from '../../../middlewares/auth.js';

const router = express.Router();

router.get('/', authenticateJWT, auditLogController.getAll);
router.get('/:id', authenticateJWT, auditLogController.getById);
router.delete('/:id', authenticateJWT, auditLogController.delete);
router.delete('/cleanup/old', authenticateJWT, auditLogController.cleanup);

export default router;
