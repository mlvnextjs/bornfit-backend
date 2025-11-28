import express from 'express';
import { checkinPTSessionController } from './checkinptsession.controller.js';
import { authenticateJWT, authorizeAdmin } from '../../../middlewares/auth.js';

const router = express.Router();

router.get('/', authenticateJWT, authorizeAdmin, checkinPTSessionController.getAllCheckinPTSessions);
router.get('/user/:userId', authenticateJWT, checkinPTSessionController.getCheckinPTSessionsByUserId);
router.post('/checkin', checkinPTSessionController.checkinV2);

export default router;
