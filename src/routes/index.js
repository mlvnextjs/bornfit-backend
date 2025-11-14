import express from 'express';
import userRoutes from '../modules/user/user.route.js';
import membershipRoutes from '../modules/membership/membership.route.js';
import checkinRoutes from '../modules/checkin/checkin.route.js';
import checkinPTSessionRoutes from '../modules/checkinptsession/checkinptsession.route.js';
import loginRoutes from "../modules/auth/auth.route.js"
import ptSessionPlanRoutes from '../modules/ptsessionplan/ptsessionplan.route.js';
import personalTrainerSessionRoutes from '../modules/personaltrainersession/personaltrainersession.route.js';
import ptSessionBookingRoutes from '../modules/ptsessionbooking/ptsessionbooking.route.js';
import webhookRoutes from './webhook.route.js';

const router = express.Router();

router.use('/users', userRoutes);
router.use('/memberships', membershipRoutes);
router.use('/checkins', checkinRoutes);
router.use('/checkinptsession', checkinPTSessionRoutes);
router.use('/login', loginRoutes);

router.use('/ptsessionplans', ptSessionPlanRoutes);
router.use('/personaltrainersessions', personalTrainerSessionRoutes);
router.use('/ptsessionbookings', ptSessionBookingRoutes);
router.use('/webhook', webhookRoutes);

export default router;
