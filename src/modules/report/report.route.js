import express from 'express';
import { reportController } from './report.controller.js';
import { authenticateJWT, authorizeAdmin } from '../../../middlewares/auth.js';

const router = express.Router();

router.get('/class', authenticateJWT, authorizeAdmin, reportController.classReport);
router.get('/member/:memberId', authenticateJWT, authorizeAdmin, reportController.memberActivityReport);
router.get('/instructor/:instructorId', authenticateJWT, authorizeAdmin, reportController.instructorReport);
router.get('/revenue', authenticateJWT, authorizeAdmin, reportController.revenueReport);

export default router;
