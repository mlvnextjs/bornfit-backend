import express from 'express';
import { membershipPlanController } from './membershipPlan.controller.js';

const router = express.Router();

router.get('/', membershipPlanController.getAll);
router.get('/:id', membershipPlanController.getById);
router.post('/', membershipPlanController.create);
router.put('/:id', membershipPlanController.update);
router.delete('/:id', membershipPlanController.delete);

export default router;
