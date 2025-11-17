import { getMemberSessionLimit, sendClassReminderEmail } from './classattendance.controller.js';
import express from 'express';
import { classAttendanceController } from './classattendance.controller.js';
import { bookClass, cancelBooking, checkinClass } from './classattendance.controller.js';
import { authenticateJWT, authorizeAdmin } from '../../../middlewares/auth.js';

const router = express.Router();

router.get('/', authenticateJWT, classAttendanceController.getAll);
router.post('/book', authenticateJWT, bookClass);
router.post('/cancel', authenticateJWT, cancelBooking);
router.post('/checkin', authenticateJWT, checkinClass);
router.get('/session-limit', authenticateJWT, getMemberSessionLimit);
router.post('/send-reminder', authenticateJWT, sendClassReminderEmail);
router.get('/paginated', authenticateJWT, classAttendanceController.getAllPaginated);
router.get('/:id', authenticateJWT, classAttendanceController.getById);
router.post('/', authenticateJWT, authorizeAdmin, classAttendanceController.create);
router.put('/:id', authenticateJWT, authorizeAdmin, classAttendanceController.update);
router.delete('/:id', authenticateJWT, authorizeAdmin, classAttendanceController.delete);

export default router;
