import express from 'express';
import { checkinReportController } from './checkinReport.controller.js';
import { authenticateJWT } from '../../../../middlewares/auth.js';

const router = express.Router();

// Protect all routes with authentication
router.use(authenticateJWT);

// Get checkin data for table display
router.get('/data', checkinReportController.getData);

// Get summaries (JSON responses)
router.get('/daily-summary', checkinReportController.getDailySummary);
router.get('/peak-hours', checkinReportController.getPeakHours);
router.get('/member-frequency', checkinReportController.getMemberFrequency);
router.get('/inactive-members', checkinReportController.getInactiveMembers);

// Export all checkins
router.get('/checkins/csv', checkinReportController.exportCheckinCSV);
router.get('/checkins/excel', checkinReportController.exportCheckinExcel);

// Export membership checkin logs
router.get('/membership-checkins/csv', checkinReportController.exportMembershipCheckinCSV);
router.get('/membership-checkins/excel', checkinReportController.exportMembershipCheckinExcel);

// Export daily attendance summary
router.get('/daily-summary/csv', checkinReportController.exportDailySummaryCSV);
router.get('/daily-summary/excel', checkinReportController.exportDailySummaryExcel);

// Export member frequency
router.get('/member-frequency/csv', checkinReportController.exportMemberFrequencyCSV);
router.get('/member-frequency/excel', checkinReportController.exportMemberFrequencyExcel);

// Export inactive members
router.get('/inactive-members/csv', checkinReportController.exportInactiveMembersCSV);
router.get('/inactive-members/excel', checkinReportController.exportInactiveMembersExcel);

export default router;
