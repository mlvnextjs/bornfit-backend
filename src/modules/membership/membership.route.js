import express from 'express';
import { membershipController } from './membership.controller.js';
import { authenticateJWT, authorizeAdmin } from '../../../middlewares/auth.js';

const router = express.Router();

router.get('/', authenticateJWT, membershipController.getAll);
router.get('/:id',  authenticateJWT, membershipController.getById);
router.post('/', authenticateJWT, authorizeAdmin, membershipController.create);
router.put('/:id', authenticateJWT, authorizeAdmin, membershipController.update);
router.delete('/:id', authenticateJWT, authorizeAdmin, membershipController.delete);

router.post('/update-status-cron', authenticateJWT, membershipController.updateStatusCron);
router.get('/available-plans/:userId', authenticateJWT, authorizeAdmin, membershipController.getAvailablePlans);
router.post('/renew', authenticateJWT, authorizeAdmin, membershipController.renewMembership);
router.get('/period/:userId', authenticateJWT, membershipController.getMembershipPeriod);
router.get('/member/:userId', authenticateJWT, membershipController.getMembershipByMemberId);

// Email renewal endpoints
router.post("/user/:userId/send-renew-email", authenticateJWT, authorizeAdmin, membershipController.sendRenewEmail);
router.post("/bulk-send-renewal-email", authenticateJWT, authorizeAdmin, membershipController.bulkSendRenewalEmail);
router.get("/bulk-send-job/:jobId", authenticateJWT, authorizeAdmin, membershipController.getBulkSendJobStatus);
router.post("/send-renewal-follow-up", authenticateJWT, authorizeAdmin, membershipController.sendRenewalFollowUp);
router.post("/trigger-renewal-reminder-cron", authenticateJWT, authorizeAdmin, membershipController.triggerRenewalReminderCron);

export default router;
