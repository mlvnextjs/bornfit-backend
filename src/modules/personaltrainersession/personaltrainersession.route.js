import express from 'express';
import { personalTrainerSessionController } from './personaltrainersession.controller.js';
import { authenticateJWT, authorizeAdmin } from '../../../middlewares/auth.js';

const router = express.Router();

router.get('/', authenticateJWT, personalTrainerSessionController.getAll);
router.get('/member/:user_member_id', authenticateJWT, personalTrainerSessionController.getByMemberId);
router.get('/member/:user_member_id/latest-active', authenticateJWT, personalTrainerSessionController.getLatestActiveByMemberId);
router.get('/member/:user_member_id/latest', authenticateJWT, personalTrainerSessionController.getLatestByMemberId);
router.get('/paginated', authenticateJWT, personalTrainerSessionController.getAllPaginated);
router.get('/:id', authenticateJWT, personalTrainerSessionController.getById);
router.post('/', authenticateJWT, authorizeAdmin, personalTrainerSessionController.create);
router.put('/:id', authenticateJWT, authorizeAdmin, personalTrainerSessionController.update);
router.delete('/:id', authenticateJWT, authorizeAdmin, personalTrainerSessionController.delete);

// Endpoint booking PT session (hanya member)
router.post('/book', authenticateJWT, personalTrainerSessionController.book);
router.post('/update-status-cron', authenticateJWT, personalTrainerSessionController.updateStatusCron);
// router.post('/renew', authenticateJWT, authorizeAdmin, personalTrainerSessionController.renewPTSession); // tidak terpakai

export default router;
