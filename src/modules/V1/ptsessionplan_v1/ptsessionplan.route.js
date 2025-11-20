import express from 'express';
import { ptSessionPlanController } from './ptsessionplan.controller.js';
import { authenticateJWT, authorizeAdmin } from './../../../../middlewares/auth.js';

const router = express.Router();

router.get('/', authenticateJWT, ptSessionPlanController.getAll);
router.get('/paginated', authenticateJWT, ptSessionPlanController.getAllPaginated);
router.get('/:id', authenticateJWT, ptSessionPlanController.getById);
router.post('/', authenticateJWT, authorizeAdmin, ptSessionPlanController.create);
router.put('/:id', authenticateJWT, authorizeAdmin, ptSessionPlanController.update);
router.delete('/:id', authenticateJWT, authorizeAdmin, ptSessionPlanController.delete);

export default router;
