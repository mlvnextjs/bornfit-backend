import express from 'express';
import { userController } from './user.controller.js';
import { authenticateJWT } from '../../../middlewares/auth.js';
import uploadPhoto from '../../../middlewares/uploadPhoto.js';

const router = express.Router();

router.get('/', authenticateJWT, userController.getAll);
router.get('/:id', authenticateJWT, userController.getById);
router.post('/', authenticateJWT, uploadPhoto.single('photo'), userController.create);
router.put('/:id', authenticateJWT, uploadPhoto.single('photo'), userController.update);
router.delete('/:id', authenticateJWT, userController.delete);

// QR Code Email Routes
router.post('/qrcode/verify-email', authenticateJWT, userController.verifyEmail);
router.post('/qrcode/send/:id', authenticateJWT, userController.sendQRCodeToEmail);
router.post('/qrcode/resend/:id', authenticateJWT, userController.resendQRCode);

router.get("/birthday/this-month", authenticateJWT, userController.getBirthdaysThisMonth);

export default router;
