import express from 'express';
import { membershipPlanScheduleController } from './membershipPlanSchedule.controller.js';

const router = express.Router();

router.get('/', membershipPlanScheduleController.getAll);
router.get('/:id', membershipPlanScheduleController.getById);
router.post('/', membershipPlanScheduleController.create);
router.put('/:id', membershipPlanScheduleController.update);
router.delete('/:id', membershipPlanScheduleController.delete);

export default router;
