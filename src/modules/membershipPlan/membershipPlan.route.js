import express from 'express';
import { membershipPlanController } from './membershipPlan.controller.js';
import { authenticateJWT, authorizeAdmin } from '../../../middlewares/auth.js';

const router = express.Router();

router.get('/', authenticateJWT, membershipPlanController.getAll);
router.get('/:id', authenticateJWT, membershipPlanController.getById);
router.post('/', authenticateJWT, authorizeAdmin, membershipPlanController.create);
router.put('/:id', authenticateJWT, authorizeAdmin, membershipPlanController.update);
router.delete('/:id', authenticateJWT, authorizeAdmin, membershipPlanController.delete);
export default router;
