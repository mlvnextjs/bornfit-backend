import express from 'express';
import { membershipCheckinLogController } from './membershipCheckinLog.controller.js';

const router = express.Router();

router.get('/', membershipCheckinLogController.getAll);
router.get('/:id', membershipCheckinLogController.getById);
router.post('/', membershipCheckinLogController.create);
router.put('/:id', membershipCheckinLogController.update);
router.delete('/:id', membershipCheckinLogController.delete);

export default router;
