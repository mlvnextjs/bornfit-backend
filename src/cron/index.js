import cron from 'node-cron';
import { updateMembershipStatusCron } from './updateMembershipStatus.js';
import { updateFreezeStatusCron } from './updateFreezeStatus.js';

// Setiap hari jam 00:01 WIB - Update membership & freeze status
cron.schedule('1 0 * * *', async () => {
  console.log('Running membership status update cron at 00:01');
  await updateMembershipStatusCron();
  await updateFreezeStatusCron();
});

// Setiap hari jam 12:00 WIB - Update membership & freeze status
cron.schedule('0 12 * * *', async () => {
  console.log('Running membership status update cron at 12:00');
  await updateMembershipStatusCron();
  await updateFreezeStatusCron();
});

// Setiap 6 jam - Update freeze status untuk auto-unfreeze
cron.schedule('0 */6 * * *', async () => {
  console.log('Running freeze status update cron (every 6 hours)');
  await updateFreezeStatusCron();
});

console.log('Cron jobs scheduled:');
console.log('- Membership & Freeze status update: 00:01 and 12:00 WIB daily');
console.log('- Freeze status update: Every 6 hours');
