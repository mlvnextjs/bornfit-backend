import express from 'express';
import { qrCodeController } from './qrcode.controller.js';
import { authenticateJWT } from '../../middlewares/auth.js';

const router = express.Router();

// Protect all routes
router.use(authenticateJWT);

// Verify email before sending
router.post('/verify-email', qrCodeController.verifyEmail);

// Send QR code to specific email (manual send)
router.post('/send/:userId', qrCodeController.sendQRCodeToEmail);

// Resend QR code to registered email
router.post('/resend/:userId', qrCodeController.resendQRCode);

export default router;
