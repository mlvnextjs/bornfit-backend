import express from 'express';
import { classReportController } from './classReport.controller.js';
import { authenticateJWT } from '../../../../middlewares/auth.js';

const router = express.Router();

// All routes require authentication
router.use(authenticateJWT);

// Get class data for table display
router.get('/data', classReportController.getData);

// Summary endpoint (JSON)
router.get('/summary', classReportController.getSummary);

// Classes
router.get('/classes/csv', classReportController.exportClassesCSV);
router.get('/classes/excel', classReportController.exportClassesExcel);

// Class Attendance
router.get('/attendance/csv', classReportController.exportAttendanceCSV);
router.get('/attendance/excel', classReportController.exportAttendanceExcel);

// Class Purchases
router.get('/purchases/csv', classReportController.exportPurchasesCSV);
router.get('/purchases/excel', classReportController.exportPurchasesExcel);

// Event Plans
router.get('/event-plans/csv', classReportController.exportEventPlansCSV);
router.get('/event-plans/excel', classReportController.exportEventPlansExcel);

// Instructor Performance
router.get('/instructor-performance/csv', classReportController.exportInstructorPerformanceCSV);
router.get('/instructor-performance/excel', classReportController.exportInstructorPerformanceExcel);

export default router;
