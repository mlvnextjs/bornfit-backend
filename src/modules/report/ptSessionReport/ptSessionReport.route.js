import express from 'express';
import { ptSessionReportController } from './ptSessionReport.controller.js';
import { authenticateJWT } from '../../../../middlewares/auth.js';

const router = express.Router();

// All routes require authentication
router.use(authenticateJWT);

// Get PT session data for table display
router.get('/data', ptSessionReportController.getData);

// Summary endpoint (JSON)
router.get('/summary', ptSessionReportController.getSummary);

// PT Session Bookings
router.get('/bookings/csv', ptSessionReportController.exportBookingsCSV);
router.get('/bookings/excel', ptSessionReportController.exportBookingsExcel);

// PT Session Attendance
router.get('/attendance/csv', ptSessionReportController.exportAttendanceCSV);
router.get('/attendance/excel', ptSessionReportController.exportAttendanceExcel);

// PT Sessions
router.get('/sessions/csv', ptSessionReportController.exportSessionsCSV);
router.get('/sessions/excel', ptSessionReportController.exportSessionsExcel);

// Trainer Performance
router.get('/trainer-performance/csv', ptSessionReportController.exportTrainerPerformanceCSV);
router.get('/trainer-performance/excel', ptSessionReportController.exportTrainerPerformanceExcel);

// PT Session Revenue
router.get('/revenue/csv', ptSessionReportController.exportRevenueCSV);
router.get('/revenue/excel', ptSessionReportController.exportRevenueExcel);

export default router;
