import express from 'express';
import { membershipTransferController } from './membershipTransfer.controller.js';
import { authenticateJWT, authorizeAdmin } from '../../../middlewares/auth.js';

const router = express.Router();

router.get('/', authenticateJWT, membershipTransferController.getAll);
router.get('/:id', authenticateJWT, membershipTransferController.getById);
router.post('/', authenticateJWT, authorizeAdmin, membershipTransferController.create);
router.put('/:id', authenticateJWT, authorizeAdmin, membershipTransferController.update);
router.delete('/:id', authenticateJWT, authorizeAdmin, membershipTransferController.delete);

router.post('/:id/approve', authenticateJWT, authorizeAdmin, membershipTransferController.approve);
router.post('/:id/reject', authenticateJWT, authorizeAdmin, membershipTransferController.reject);

export default router;
