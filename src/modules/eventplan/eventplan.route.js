import express from 'express';
import { eventPlanController } from './eventplan.controller.js';
import { authenticateJWT, authorizeAdmin } from '../../../middlewares/auth.js';

const router = express.Router();

router.get('/', authenticateJWT, eventPlanController.getAll);
router.get('/paginated', authenticateJWT, eventPlanController.getAllPaginated);
router.get('/:id', authenticateJWT, eventPlanController.getById);
router.post('/', authenticateJWT, authorizeAdmin, eventPlanController.create);
router.put('/:id', authenticateJWT, authorizeAdmin, eventPlanController.update);
router.delete('/:id', authenticateJWT, authorizeAdmin, eventPlanController.delete);

export default router;
