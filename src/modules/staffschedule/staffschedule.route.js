import express from 'express';
import * as staffScheduleController from './staffschedule.controller.js';
import { authenticateJWT } from '../../../middlewares/auth.js';

const router = express.Router();

// Get all staff schedules with filters
router.get('/', authenticateJWT, staffScheduleController.getAllStaffSchedules);

// Get combined schedule (manual + PT + classes) - NEW MAIN ENDPOINT
router.get('/combined', authenticateJWT, staffScheduleController.getCombinedSchedule);

// Get schedules by date range (for calendar view)
router.get('/date-range', authenticateJWT, staffScheduleController.getSchedulesByDateRange);

// Get all staff members
router.get('/staff-members', authenticateJWT, staffScheduleController.getAllStaffMembers);

// Get schedules by staff ID
router.get('/staff/:staffId', authenticateJWT, staffScheduleController.getSchedulesByStaffId);

// Get schedule by ID
router.get('/:id', authenticateJWT, staffScheduleController.getStaffScheduleById);

// Create new schedule
router.post('/', authenticateJWT, staffScheduleController.createStaffSchedule);

// Update schedule
router.put('/:id', authenticateJWT, staffScheduleController.updateStaffSchedule);

// Delete schedule
router.delete('/:id', authenticateJWT, staffScheduleController.deleteStaffSchedule);

export default router;
