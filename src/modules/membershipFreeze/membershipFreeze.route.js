import express from 'express';
import { membershipFreezeController } from './membershipFreeze.controller.js';

const router = express.Router();

router.get('/', membershipFreezeController.getAll);
router.get('/:id', membershipFreezeController.getById);
router.post('/', membershipFreezeController.create);
router.put('/:id', membershipFreezeController.update);
router.delete('/:id', membershipFreezeController.delete);

router.post('/:id/unfreeze', membershipFreezeController.unfreeze);

export default router;
