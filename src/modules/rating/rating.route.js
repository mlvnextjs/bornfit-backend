import express from 'express';
import { ratingController } from './rating.controller.js';
import { authenticateJWT } from '../../../middlewares/auth.js';

const router = express.Router();

router.get('/', authenticateJWT, ratingController.getAll);
router.get('/class/:classId', authenticateJWT, ratingController.getByClass);
router.get('/instructor/:instructorId', authenticateJWT, ratingController.getByInstructor);
router.get('/member/:memberId', authenticateJWT, ratingController.getByMember);
router.post('/', authenticateJWT, ratingController.create);
router.get('/class/:classId/average', authenticateJWT, ratingController.averageByClass);
router.get('/instructor/:instructorId/average', authenticateJWT, ratingController.averageByInstructor);

export default router;
