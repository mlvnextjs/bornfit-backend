import express from 'express';
import { membershipReportController } from './membershipReport.controller.js';
import { authenticateJWT } from '../../../../middlewares/auth.js';

const router = express.Router();

// Protect all routes with authentication
router.use(authenticateJWT);

// Get membership data for table display
router.get('/data', membershipReportController.getData);

// Get membership summary
router.get('/summary', membershipReportController.getSummary);

// Export membership report
router.get('/export/csv', membershipReportController.exportCSV);
router.get('/export/excel', membershipReportController.exportExcel);

// Export expiring memberships
router.get('/expiring/csv', membershipReportController.exportExpiringCSV);
router.get('/expiring/excel', membershipReportController.exportExpiringExcel);

// Export new members report
router.get('/new-members/csv', membershipReportController.exportNewMembersCSV);
router.get('/new-members/excel', membershipReportController.exportNewMembersExcel);

export default router;
