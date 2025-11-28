import { Router } from 'express';
import { classPurchaseController } from './classpurchase.controller.js';
import { authenticateJWT } from '../../../middlewares/auth.js';

const router = Router();

// Semua endpoint hanya untuk admin
router.get('/', authenticateJWT, classPurchaseController.getAll);
router.get('/:id', authenticateJWT, classPurchaseController.getById);
router.post('/', authenticateJWT, classPurchaseController.create);
router.put('/:id', authenticateJWT, classPurchaseController.update);
router.delete('/:id', authenticateJWT, classPurchaseController.delete);

export default router;
