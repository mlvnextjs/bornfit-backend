import express from 'express';
import { membershipController } from './membership.controller.js';

const router = express.Router();

router.get('/', membershipController.getAll);
router.get('/:id', membershipController.getById);
router.post('/', membershipController.create);
router.put('/:id', membershipController.update);
router.delete('/:id', membershipController.delete);

router.post('/update-status-cron', membershipController.updateStatusCron);
router.get('/available-plans/:userId', membershipController.getAvailablePlans);
router.post('/renew', membershipController.renewMembership);
router.get('/period/:userId', membershipController.getMembershipPeriod);
router.get('/member/:userId', membershipController.getMembershipByMemberId);

export default router;
