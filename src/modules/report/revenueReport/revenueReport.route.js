import express from 'express';
import { revenueReportController } from './revenueReport.controller.js';
import { authenticateJWT } from '../../../../middlewares/auth.js';

const router = express.Router();

// Protect all routes with authentication
router.use(authenticateJWT);

// Get revenue data for table display
router.get('/data', revenueReportController.getData);

// Get summaries (JSON responses)
router.get('/summary', revenueReportController.getSummary);
router.get('/daily', revenueReportController.getDailyRevenue);
router.get('/by-plan', revenueReportController.getRevenueByPlan);

// Export membership revenue
router.get('/membership/csv', revenueReportController.exportMembershipRevenueCSV);
router.get('/membership/excel', revenueReportController.exportMembershipRevenueExcel);

// Export freeze fees
router.get('/freeze-fees/csv', revenueReportController.exportFreezeFeesCSV);
router.get('/freeze-fees/excel', revenueReportController.exportFreezeFeesExcel);

// Export transfer fees
router.get('/transfer-fees/csv', revenueReportController.exportTransferFeesCSV);
router.get('/transfer-fees/excel', revenueReportController.exportTransferFeesExcel);

// Export class purchase revenue
router.get('/class-purchase/csv', revenueReportController.exportClassPurchaseCSV);
router.get('/class-purchase/excel', revenueReportController.exportClassPurchaseExcel);

// Export PT session revenue
router.get('/pt-session/csv', revenueReportController.exportPTSessionRevenueCSV);
router.get('/pt-session/excel', revenueReportController.exportPTSessionRevenueExcel);

// Export daily revenue
router.get('/daily/csv', revenueReportController.exportDailyRevenueCSV);
router.get('/daily/excel', revenueReportController.exportDailyRevenueExcel);

// Export revenue by plan
router.get('/by-plan/csv', revenueReportController.exportRevenueByPlanCSV);
router.get('/by-plan/excel', revenueReportController.exportRevenueByPlanExcel);

router.get('/payment-all/csv', revenueReportController.exportPaymentAllCSV);
router.get('/payment-all/excel', revenueReportController.exportPaymentAllExcel);

export default router;
