import express from 'express';
import { checkinController } from './checkin.controller.js';
import { authenticateJWT, authorizeAdmin } from '../../../middlewares/auth.js';

const router = express.Router();

router.get('/', authenticateJWT, authorizeAdmin, checkinController.getAllCheckins);
router.get('/user/:userId', authenticateJWT, checkinController.getCheckinsByUserId);
router.post('/', checkinController.createCheckin); // for barcode page (frontend)
router.get('/latest-time/:userId', authenticateJWT, checkinController.getLatestCheckinTimeByUserId);
router.post('/checkin', authenticateJWT, checkinController.checkin); // for check-in page (frontend)

export default router;
