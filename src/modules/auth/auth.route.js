import express from 'express';
import { authController } from './auth.controller.js';
import { loginLimiter, loginSpeedLimiter } from '../../../middlewares/rateLimiter.js';

const router = express.Router();

// Terapkan rate limiting dan speed limiting untuk login
router.post('/', loginSpeedLimiter, loginLimiter, authController.login);

export default router;
