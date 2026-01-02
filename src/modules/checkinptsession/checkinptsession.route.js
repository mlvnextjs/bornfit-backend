import express from 'express';
import { checkinPTSessionController } from './checkinptsession.controller.js';
import { authenticateJWT, authorizeAdmin } from '../../../middlewares/auth.js';

const router = express.Router();

router.get('/', authenticateJWT, authorizeAdmin, checkinPTSessionController.getAllCheckinPTSessionsV2);
router.get('/user/:userId', authenticateJWT, checkinPTSessionController.getCheckinPTSessionsByUserIdV2);
router.get('/latest-time/:userId', authenticateJWT, checkinPTSessionController.getLatestCheckinTimeByUserId);
router.post('/checkin', authenticateJWT, checkinPTSessionController.checkinV2);

export default router;
