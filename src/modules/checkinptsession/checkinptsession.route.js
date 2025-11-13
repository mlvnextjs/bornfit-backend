import express from 'express';
import { checkinPTSessionController } from './checkinptsession.controller.js';

const router = express.Router();

router.post('/checkin', checkinPTSessionController.checkin);

export default router;
