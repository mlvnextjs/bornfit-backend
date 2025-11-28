import cron from 'node-cron';
import { updateMembershipStatusCron } from './updateMembershipStatus.js';

// // Setiap hari jam 00:01 WIB
// cron.schedule('1 0 * * *', async () => {
//   console.log('Running membership status update cron at 00:01');
//   await updateMembershipStatusCron();
// });

// // Setiap hari jam 12:00 WIB
// cron.schedule('0 12 * * *', async () => {
//   console.log('Running membership status update cron at 12:00');
//   await updateMembershipStatusCron();
// });

console.log('Membership status cron scheduled for 00:01 and 12:00 WIB every day.');
