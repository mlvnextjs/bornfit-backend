import express from 'express';
import { ptsessionBookingController } from './ptsessionbooking.controller.js';
import { authenticateJWT, authorizeAdmin } from '../../../middlewares/auth.js';

const router = express.Router();

router.get('/', authenticateJWT, authorizeAdmin, ptsessionBookingController.getAll);
router.get('/paginated', authenticateJWT, authorizeAdmin, ptsessionBookingController.getAllPaginated);
router.get('/member/:user_member_id', authenticateJWT, authorizeAdmin, ptsessionBookingController.getByMemberId);
router.get('/:id', authenticateJWT, authorizeAdmin, ptsessionBookingController.getById);
router.post('/', authenticateJWT, authorizeAdmin, ptsessionBookingController.create);
router.put('/:id', authenticateJWT, authorizeAdmin, ptsessionBookingController.update);
router.delete('/:id', authenticateJWT, authorizeAdmin, ptsessionBookingController.delete);

export default router;
