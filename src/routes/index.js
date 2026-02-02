import express from 'express';
import userRoutes from '../modules/user/user.route.js';
import membershipPlanRoutes from '../modules/membershipPlan/membershipPlan.route.js';
import membershipPlanScheduleRoutes from '../modules/membershipPlanSchedule/membershipPlanSchedule.route.js';
import membershipRoutes from '../modules/membership/membership.route.js';
import membershipCheckinLogRoutes from '../modules/membershipCheckinLog/membershipCheckinLog.route.js';
import membershipFreezeRoutes from '../modules/membershipFreeze/membershipFreeze.route.js';
import membershipTransferRoutes from '../modules/membershipTransfer/membershipTransfer.route.js';
import membershipReportRoutes from '../modules/report/membershipReport/membershipReport.route.js';
import checkinReportRoutes from '../modules/report/checkinReport/checkinReport.route.js';
import revenueReportRoutes from '../modules/report/revenueReport/revenueReport.route.js';
import ptSessionReportRoutes from '../modules/report/ptSessionReport/ptSessionReport.route.js';
import classReportRoutes from '../modules/report/classReport/classReport.route.js';
import checkinRoutes from '../modules/checkin/checkin.route.js';
import checkinPTSessionRoutes from '../modules/checkinptsession/checkinptsession.route.js';
import loginRoutes from "../modules/auth/auth.route.js"
import ptSessionPlanRoutes from '../modules/ptsessionplan/ptsessionplan.route.js';
import personalTrainerSessionRoutes from '../modules/personaltrainersession/personaltrainersession.route.js';
import ptSessionBookingRoutes from '../modules/ptsessionbooking/ptsessionbooking.route.js';
import classRoutes from '../modules/class/class.route.js';
import classAttendanceRoutes from '../modules/classattendance/classattendance.route.js';
import classPurchaseRoutes from '../modules/classpurchase/classpurchase.route.js';
import eventPlanRoutes from '../modules/eventplan/eventplan.route.js';
import ratingRoutes from '../modules/rating/rating.route.js';
import reportRoutes from '../modules/report/report.route.js';
import transactionRoutes from '../modules/transaction/transaction.route.js';
import staffScheduleRoutes from '../modules/staffschedule/staffschedule.route.js';
import auditLogRoutes from '../modules/auditlog/auditlog.route.js';
import webhookRoutes from './webhook.route.js';
import securityRoutes from '../modules/security/security.route.js';

// import userV1Routes from '../modules/v1/user_v1/user.route.js';
// import membershipV1Routes from '../modules/v1/membership_v1/membership.route.js';
// import ptSessionPlanV1Routes from '../modules/v1/ptsessionplan_v1/ptsessionplan.route.js';
// import personalTrainerSessionV1Routes from '../modules/v1/personaltrainersession_v1/personaltrainersession.route.js';
// import ptSessionBookingV1Routes from '../modules/v1/ptsessionbooking_v1/ptsessionbooking.route.js';

const router = express.Router();

router.get('/ping', (req, res) => {
	res.json({ message: 'pong' });
});

// router.use('/users_v1', userV1Routes);
// router.use('/memberships_v1', membershipV1Routes);
// router.use('/ptsessionplans_v1', ptSessionPlanV1Routes);
// router.use('/personaltrainersessions_v1', personalTrainerSessionV1Routes);
// router.use('/ptsessionbookings_v1', ptSessionBookingV1Routes);

router.use('/users', userRoutes);
router.use('/checkins', checkinRoutes);
router.use('/checkinptsession', checkinPTSessionRoutes);
router.use('/login', loginRoutes);

router.use('/membership-plans', membershipPlanRoutes);
router.use('/membership-plan-schedules', membershipPlanScheduleRoutes);
router.use('/memberships', membershipRoutes);
router.use('/membership-checkin-logs', membershipCheckinLogRoutes);
router.use('/membership-freezes', membershipFreezeRoutes);
router.use('/membership-transfers', membershipTransferRoutes);
router.use('/membership-reports', membershipReportRoutes);
router.use('/checkin-reports', checkinReportRoutes);
router.use('/revenue-reports', revenueReportRoutes);
router.use('/pt-session-reports', ptSessionReportRoutes);
router.use('/class-reports', classReportRoutes);

router.use('/ptsessionplans', ptSessionPlanRoutes);
router.use('/personaltrainersessions', personalTrainerSessionRoutes);
router.use('/ptsessionbookings', ptSessionBookingRoutes);

router.use('/classes', classRoutes);
router.use('/classattendances', classAttendanceRoutes);
router.use('/classpurchases', classPurchaseRoutes);
router.use('/eventplans', eventPlanRoutes);
router.use('/ratings', ratingRoutes);
router.use('/reports', reportRoutes);
router.use('/transactions', transactionRoutes);
router.use('/staff-schedules', staffScheduleRoutes);
router.use('/audit-logs', auditLogRoutes);
router.use('/security', securityRoutes);

router.use('/webhook', webhookRoutes);

export default router;
