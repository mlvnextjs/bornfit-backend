import express from 'express';
import { classController } from './class.controller.js';
import { authenticateJWT, authorizeAdmin } from '../../../middlewares/auth.js';

const router = express.Router();

router.get('/', authenticateJWT, classController.getAll);
router.get('/exclude-recurring-parent', authenticateJWT, classController.getAllExcludeRecurringParent);
router.get('/paginated', authenticateJWT, classController.getAllPaginated);
router.get('/date-range', authenticateJWT, classController.getByDateRange);
router.get('/:id', authenticateJWT, classController.getById);
router.get('/:id/details', authenticateJWT, classController.getByIdWithDetails);
router.post('/', authenticateJWT, authorizeAdmin, classController.create);
router.put('/:id', authenticateJWT, authorizeAdmin, classController.update);
router.delete('/:id', authenticateJWT, authorizeAdmin, classController.delete);

export default router;
