import express from 'express';
import { reportController } from './report.controller.js';
import { authenticateJWT, authorizeAdminOrFinance } from '../../../middlewares/auth.js';

const router = express.Router();

router.get('/class', authenticateJWT, authorizeAdminOrFinance, reportController.classReport);
router.get('/member/:memberId', authenticateJWT, authorizeAdminOrFinance, reportController.memberActivityReport);
router.get('/instructor/:instructorId', authenticateJWT, authorizeAdminOrFinance, reportController.instructorReport);
router.get('/revenue', authenticateJWT, authorizeAdminOrFinance, reportController.revenueReport);

export default router;
