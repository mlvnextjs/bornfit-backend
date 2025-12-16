import express from 'express';
import { membershipFreezeController } from './membershipFreeze.controller.js';
import { authenticateJWT, authorizeAdmin } from '../../../middlewares/auth.js';

const router = express.Router();

router.get('/', authenticateJWT, membershipFreezeController.getAll);
router.get('/:id', authenticateJWT, membershipFreezeController.getById);
router.post('/', authenticateJWT, authorizeAdmin, membershipFreezeController.create);
router.put('/:id', authenticateJWT, authorizeAdmin, membershipFreezeController.update);
router.delete('/:id', authenticateJWT, authorizeAdmin, membershipFreezeController.delete);

router.post('/:id/unfreeze', authenticateJWT, authorizeAdmin, membershipFreezeController.unfreeze);

export default router;
