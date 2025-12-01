import express from 'express';
import { membershipTransferController } from './membershipTransfer.controller.js';

const router = express.Router();

router.get('/', membershipTransferController.getAll);
router.get('/:id', membershipTransferController.getById);
router.post('/', membershipTransferController.create);
router.put('/:id', membershipTransferController.update);
router.delete('/:id', membershipTransferController.delete);

router.post('/:id/approve', membershipTransferController.approve);
router.post('/:id/reject', membershipTransferController.reject);

export default router;
