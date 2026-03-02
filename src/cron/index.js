import cron from 'node-cron';
import { updateMembershipStatusCron } from './updateMembershipStatus.js';
import { updateFreezeStatusCron } from './updateFreezeStatus.js';
import { updatePTSessionStatusCron } from './updatePTSessionStatus.js';
import { logCronToAudit } from '../utils/cronLogger.js';
// import { sendMembershipRenewalReminderCron } from './sendMembershipRenewalReminder.js';

// Helper function untuk logging ke console
const logCronToConsole = (jobName, startTime, error = null) => {
  const duration = Date.now() - startTime;
  const timestamp = new Date().toISOString();
  
  if (error) {
    console.error(`[CRON ERROR] ${timestamp} | ${jobName} | Duration: ${duration}ms | Error:`, error);
  } else {
    console.log(`[CRON SUCCESS] ${timestamp} | ${jobName} | Duration: ${duration}ms`);
  }
};

// Setiap hari jam 00:01 dan 12:01 WIB - Update membership, freeze, & PT session status
cron.schedule('1 0,12 * * *', async () => {
  const startTime = Date.now();
  const hour = new Date().getHours();
  const timeLabel = hour === 0 ? '00:01' : '12:01';
  const jobName = `Membership, Freeze & PT Session Update (${timeLabel})`;
  
  console.log(`[CRON START] Running membership, freeze & PT session status update cron at ${timeLabel}`);
  
  try {
    const membershipResult = await updateMembershipStatusCron();
    const freezeResult = await updateFreezeStatusCron();
    const ptSessionResult = await updatePTSessionStatusCron();
    const duration = Date.now() - startTime;
    
    logCronToConsole(jobName, startTime);
    
    // Log cron summary
    await logCronToAudit({
      jobName,
      action: 'cron_job',
      entity: 'membership_freeze_ptsession',
      success: true,
      message: `Cron job completed successfully at ${timeLabel}. Membership updated: ${membershipResult.totalUpdated}, Freezes processed: ${freezeResult.totalUpdated}, PT Sessions updated: ${ptSessionResult.totalUpdated}`,
      responseData: {
        membership: {
          totalChecked: membershipResult.totalChecked,
          totalUpdated: membershipResult.totalUpdated
        },
        freeze: {
          totalChecked: freezeResult.totalChecked,
          totalUpdated: freezeResult.totalUpdated,
          totalFailed: freezeResult.totalFailed
        },
        ptSession: {
          totalChecked: ptSessionResult.totalChecked,
          totalUpdated: ptSessionResult.totalUpdated
        }
      },
      duration
    });
  } catch (error) {
    const duration = Date.now() - startTime;
    
    logCronToConsole(jobName, startTime, error);
    
    await logCronToAudit({
      jobName,
      action: 'cron_job',
      entity: 'membership',
      success: false,
      message: `Cron job failed at ${timeLabel}: ${error.message}`,
      errorDetails: error,
      duration
    });
  }
}, {
  timezone: 'Asia/Jakarta'
});

// Setiap 6 jam - Update freeze status untuk auto-unfreeze
// cron.schedule('0 */6 * * *', async () => {
/*  const startTime = Date.now();
  const jobName = 'Freeze Status Update (Every 6 Hours)';
  
  console.log('[CRON START] Running freeze status update cron (every 6 hours)');
  
  try {
    const result = await updateFreezeStatusCron();
    const duration = Date.now() - startTime;
    
    logCronToConsole(jobName, startTime);
    
    // Log cron summary
    await logCronToAudit({
      jobName,
      action: 'cron_job',
      entity: 'freeze',
      success: true,
      message: `Freeze status update completed successfully. Processed: ${result.totalUpdated} freezes`,
      responseData: {
        totalChecked: result.totalChecked,
        totalUpdated: result.totalUpdated,
        totalFailed: result.totalFailed
      },
      duration
    });
  } catch (error) {
    const duration = Date.now() - startTime;
    
    logCronToConsole(jobName, startTime, error);
    
    await logCronToAudit({
      jobName,
      action: 'cron_job',
      entity: 'freeze',
      success: false,
      message: `Freeze status update failed: ${error.message}`,
      errorDetails: error,
      duration
    });
  }
}, {
  timezone: 'Asia/Jakarta'
});*/

// Setiap hari jam 09:00 WIB - Send membership renewal reminders
/*cron.schedule('0 9 * * *', async () => {
  const startTime = Date.now();
  const jobName = 'Membership Renewal Reminder (09:00)';
  
  console.log('[CRON START] Running membership renewal reminder cron at 09:00');
  
  try {
    const result = await sendMembershipRenewalReminderCron();
    const duration = Date.now() - startTime;
    
    logCronToConsole(jobName, startTime);
    
    await logCronToAudit({
      jobName,
      action: 'cron_job',
      entity: 'membership_reminder',
      success: true,
      message: 'Membership renewal reminder sent successfully',
      responseData: result,
      duration
    });
  } catch (error) {
    const duration = Date.now() - startTime;
    
    logCronToConsole(jobName, startTime, error);
    
    await logCronToAudit({
      jobName,
      action: 'cron_job',
      entity: 'membership_reminder',
      success: false,
      message: `Membership renewal reminder failed: ${error.message}`,
      errorDetails: error,
      duration
    });
  }
}, {
  timezone: 'Asia/Jakarta'
});*/

console.log('✅ Cron jobs scheduled successfully:');
console.log('   📅 Membership & Freeze status update: 00:01 and 12:01 WIB daily');
// console.log('   ❄️  Freeze status update: Every 6 hours');
// console.log('   📧 Membership renewal reminders: 09:00 WIB daily');
