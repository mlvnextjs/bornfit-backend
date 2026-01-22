import prisma from '../config/database.js';
import { emailService } from '../utils/emailService.js';

/**
 * Auto send renewal reminder emails based on membership expiry dates
 * Scenarios:
 * 1. ALL memberships expiring within 7 days - Warning reminder
 * 2. ALL expired memberships - with different reminder types based on days expired:
 *    - 1 day ago: 'one_day_after'
 *    - 7 days ago: 'seven_days_after'
 *    - Others: 'expired_general'
 * @param {string} updatedBy - Optional user ID for updated_by field, defaults to 'system'
 */
export async function sendMembershipRenewalReminderCron(updatedBy = 'system') {
  try {
    const now = new Date();
    
    // Calculate dates for reminder triggers
    const sevenDaysFromNow = new Date(now);
    sevenDaysFromNow.setDate(sevenDaysFromNow.getDate() + 7);
    
    let totalSent = 0;
    let totalFailed = 0;
    let totalSkipped = 0;
    const results = {
      beforeExpiry: { sent: 0, failed: 0, skipped: 0 },
      oneDayAfter: { sent: 0, failed: 0, skipped: 0 },
      sevenDaysAfter: { sent: 0, failed: 0, skipped: 0 },
      expiredGeneral: { sent: 0, failed: 0, skipped: 0 }
    };
    const skipReasons = {
      hasActiveMembership: 0,
      isFrozen: 0,
      noEmail: 0,
      notMember: 0
    };
    const logs = []; // Store all logs for response

    // 1. SCENARIO 1: ALL memberships expiring within next 7 days
    const membershipsExpiringIn7Days = await prisma.membership.findMany({
      where: {
        status: 'active',
        is_active: true,
        end_date: {
          gt: now,
          lte: sevenDaysFromNow
        },
        is_transferred: false
      },
      include: {
        user: true,
        membershipPlan: true
      }
    });

    const logMsg1 = `[CRON] Found ${membershipsExpiringIn7Days.length} memberships expiring within 7 days`;
    console.log(logMsg1);
    logs.push(logMsg1);

    for (const membership of membershipsExpiringIn7Days) {
      // Skip validation 1: User must be member with email
      if (!membership.user || membership.user.role !== 'member') {
        totalSkipped++;
        skipReasons.notMember++;
        results.beforeExpiry.skipped++;
        logs.push(`[SKIP] User ID ${membership.user_id} - Not a member role`);
        continue;
      }

      if (!membership.user.email) {
        totalSkipped++;
        skipReasons.noEmail++;
        results.beforeExpiry.skipped++;
        logs.push(`[SKIP] User ${membership.user.name} - No email address`);
        continue;
      }

      try {
        // Skip validation 2: Check if user already has another active membership (renewed)
        const otherActiveMemberships = await prisma.membership.findMany({
          where: {
            user_id: membership.user_id,
            status: 'active',
            is_active: true,
            is_transferred: false,
            id: { not: membership.id } // Exclude current membership
          }
        });

        if (otherActiveMemberships && otherActiveMemberships.length > 0) {
          totalSkipped++;
          skipReasons.hasActiveMembership++;
          results.beforeExpiry.skipped++;
          logs.push(`[SKIP] User ${membership.user.name} - Already has active membership (renewed)`);
          continue;
        }

        // Skip validation 3: Check if membership is frozen
        const activeFreezes = await prisma.membershipFreeze.findMany({
          where: {
            membership_id: membership.id,
            status: 'active',
          }
        });

        if (activeFreezes && activeFreezes.length > 0) {
          totalSkipped++;
          skipReasons.isFrozen++;
          results.beforeExpiry.skipped++;
          logs.push(`[SKIP] User ${membership.user.name} - Membership is frozen`);
          continue;
        }

        // All validations passed - send email
        // Calculate days until expiry
        const endDate = new Date(membership.end_date);
        const diffTime = endDate - now;
        const daysUntilExpiry = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
        
        const result = await emailService.sendRenewalReminder({
          email: membership.user.email,
          userName: membership.user.name,
          membershipPlanName: membership.membershipPlan?.name,
          expiredDate: membership.end_date,
          reminderType: 'before_expiry'
        });

        if (result.success) {
          results.beforeExpiry.sent++;
          totalSent++;
          const logMsg = `[CRON] Sent before-expiry reminder to ${membership.user.email} (${daysUntilExpiry} days until expiry)`;
          console.log(logMsg);
          logs.push(logMsg);
          
          // Update membership dengan renewal_reminder_sent_at timestamp
          const nowUtc = new Date();
          const nowWib = new Date(nowUtc.getTime() + 7 * 60 * 60 * 1000);
          await prisma.membership.update({
            where: { id: membership.id },
            data: {
              renewal_reminder_sent_at: nowWib,
              updated_by: updatedBy,
              updated_at: nowWib,
            }
          });
        } else {
          results.beforeExpiry.failed++;
          totalFailed++;
          const logMsg = `[CRON] Failed to send to ${membership.user.email}: ${result.message}`;
          console.error(logMsg);
          logs.push(logMsg);
        }
      } catch (error) {
        results.beforeExpiry.failed++;
        totalFailed++;
        const logMsg = `[CRON] Error sending to ${membership.user.email}: ${error.message}`;
        console.error(logMsg);
        logs.push(logMsg);
      }
    }

    // 2. SCENARIO 2: ALL expired memberships (with different reminder types)
    const expiredMemberships = await prisma.membership.findMany({
      where: {
        status: 'expired',
        is_active: false,
        end_date: {
          lt: now
        },
        is_transferred: false
      },
      include: {
        user: true,
        membershipPlan: true
      }
    });

    const logMsg2 = `[CRON] Found ${expiredMemberships.length} expired memberships`;
    console.log(logMsg2);
    logs.push(logMsg2);

    for (const membership of expiredMemberships) {
      // Skip validation 1: User must be member with email
      if (!membership.user || membership.user.role !== 'member') {
        totalSkipped++;
        skipReasons.notMember++;
        logs.push(`[SKIP] User ID ${membership.user_id} - Not a member role`);
        continue;
      }

      if (!membership.user.email) {
        totalSkipped++;
        skipReasons.noEmail++;
        logs.push(`[SKIP] User ${membership.user.name} - No email address`);
        continue;
      }

      // Calculate how many days expired for determining result key
      const endDate = new Date(membership.end_date);
      const diffTime = Math.abs(now - endDate);
      const daysExpired = Math.floor(diffTime / (1000 * 60 * 60 * 24));
      
      // Determine reminder type based on days expired
      let reminderType = 'expired_general';
      let resultKey = 'expiredGeneral';
      
      if (daysExpired === 1) {
        reminderType = 'one_day_after';
        resultKey = 'oneDayAfter';
      } else if (daysExpired === 7) {
        reminderType = 'seven_days_after';
        resultKey = 'sevenDaysAfter';
      }

      try {
        // Skip validation 2: Check if user already has another active membership (renewed)
        const otherActiveMemberships = await prisma.membership.findMany({
          where: {
            user_id: membership.user_id,
            status: 'active',
            is_active: true,
            is_transferred: false,
            id: { not: membership.id } // Exclude current membership
          }
        });

        if (otherActiveMemberships && otherActiveMemberships.length > 0) {
          totalSkipped++;
          skipReasons.hasActiveMembership++;
          results[resultKey].skipped++;
          logs.push(`[SKIP] User ${membership.user.name} - Already has active membership (renewed)`);
          continue;
        }

        // Skip validation 3: Check if membership is frozen
        const activeFreezes = await prisma.membershipFreeze.findMany({
          where: {
            membership_id: membership.id,
            status: 'active',
          }
        });

        if (activeFreezes && activeFreezes.length > 0) {
          totalSkipped++;
          skipReasons.isFrozen++;
          results[resultKey].skipped++;
          logs.push(`[SKIP] User ${membership.user.name} - Membership is frozen`);
          continue;
        }

        // All validations passed - send email
        const result = await emailService.sendRenewalReminder({
          email: membership.user.email,
          userName: membership.user.name,
          membershipPlanName: membership.membershipPlan?.name,
          expiredDate: membership.end_date,
          reminderType: reminderType
        });

        if (result.success) {
          results[resultKey].sent++;
          totalSent++;
          const logMsg = `[CRON] Sent ${reminderType} reminder to ${membership.user.email} (${daysExpired} days expired)`;
          console.log(logMsg);
          logs.push(logMsg);
          
          // Update membership dengan renewal_reminder_sent_at timestamp
          const nowUtc = new Date();
          const nowWib = new Date(nowUtc.getTime() + 7 * 60 * 60 * 1000);
          await prisma.membership.update({
            where: { id: membership.id },
            data: {
              renewal_reminder_sent_at: nowWib,
              updated_by: updatedBy,
              updated_at: nowWib,
            }
          });
        } else {
          results[resultKey].failed++;
          totalFailed++;
          const logMsg = `[CRON] Failed to send to ${membership.user.email}: ${result.message}`;
          console.error(logMsg);
          logs.push(logMsg);
        }
      } catch (error) {
        results[resultKey].failed++;
        totalFailed++;
        const logMsg = `[CRON] Error sending to ${membership.user.email}: ${error.message}`;
        console.error(logMsg);
        logs.push(logMsg);
      }
    }

    const summaryLogs = [
      `[CRON] Membership renewal reminder completed:`,
      `  - Within 7 days of expiry: ${results.beforeExpiry.sent} sent, ${results.beforeExpiry.failed} failed, ${results.beforeExpiry.skipped} skipped`,
      `  - 1 day after expiry: ${results.oneDayAfter.sent} sent, ${results.oneDayAfter.failed} failed, ${results.oneDayAfter.skipped} skipped`,
      `  - 7 days after expiry: ${results.sevenDaysAfter.sent} sent, ${results.sevenDaysAfter.failed} failed, ${results.sevenDaysAfter.skipped} skipped`,
      `  - Other expired: ${results.expiredGeneral.sent} sent, ${results.expiredGeneral.failed} failed, ${results.expiredGeneral.skipped} skipped`,
      `  - Total: ${totalSent} sent, ${totalFailed} failed, ${totalSkipped} skipped`,
      `  - Skip reasons:`,
      `    • Has active membership: ${skipReasons.hasActiveMembership}`,
      `    • Membership frozen: ${skipReasons.isFrozen}`,
      `    • No email: ${skipReasons.noEmail}`,
      `    • Not member role: ${skipReasons.notMember}`
    ];
    
    summaryLogs.forEach(log => {
      console.log(log);
      logs.push(log);
    });

    return {
      success: true,
      totalSent,
      totalFailed,
      totalSkipped,
      skipReasons,
      details: results,
      logs: logs
    };
  } catch (error) {
    console.error('[CRON] Error in membership renewal reminder:', error);
    throw error;
  }
}

/**
 * Bulk send renewal reminders to all expired memberships
 * @param {Object} options - Options for bulk send
 * @param {number} options.daysExpired - Number of days since expiry (optional, for filtering)
 * @param {boolean} options.includeAll - Send to all expired regardless of expiry date
 * @param {string} options.updatedBy - Optional user ID for updated_by field, defaults to 'system'
 * @returns {Promise<Object>} - Result with count of sent/failed emails
 */
export async function bulkSendRenewalReminder(options = {}) {
  try {
    const { daysExpired = null, includeAll = true, updatedBy = 'system' } = options;
    
    let whereClause = {
      status: 'expired',
      is_active: false,
      is_transferred: false
    };

    // If specific days expired is provided
    if (daysExpired !== null && !includeAll) {
      const targetDate = new Date();
      targetDate.setDate(targetDate.getDate() - daysExpired);
      const startOfDay = new Date(targetDate.setHours(0, 0, 0, 0));
      const endOfDay = new Date(targetDate.setHours(23, 59, 59, 999));
      
      whereClause.end_date = {
        gte: startOfDay,
        lte: endOfDay
      };
    } else if (includeAll) {
      // Send to all expired memberships
      const now = new Date();
      whereClause.end_date = {
        lt: now
      };
    }

    const expiredMemberships = await prisma.membership.findMany({
      where: whereClause,
      include: {
        user: true,
        membershipPlan: true
      }
    });

    console.log(`[BULK SEND] Found ${expiredMemberships.length} expired memberships`);

    let totalSent = 0;
    let totalFailed = 0;
    let totalSkipped = 0;
    const failedEmails = [];

    for (const membership of expiredMemberships) {
      // Skip if user doesn't have email or is not a member
      if (!membership.user?.email || membership.user.role !== 'member') {
        totalSkipped++;
        continue;
      }

      try {
        const result = await emailService.sendRenewalReminder({
          email: membership.user.email,
          userName: membership.user.name,
          membershipPlanName: membership.membershipPlan?.name,
          expiredDate: membership.end_date,
          reminderType: 'bulk_send'
        });

        if (result.success) {
          totalSent++;
          console.log(`[BULK SEND] ✓ Sent to ${membership.user.email}`);
          
          // Update membership dengan renewal_reminder_sent_at timestamp
          const nowUtc = new Date();
          const nowWib = new Date(nowUtc.getTime() + 7 * 60 * 60 * 1000);
          await prisma.membership.update({
            where: { id: membership.id },
            data: {
              renewal_reminder_sent_at: nowWib,
              updated_by: updatedBy,
              updated_at: nowWib,
            }
          });
        } else {
          totalFailed++;
          failedEmails.push({
            email: membership.user.email,
            reason: result.message
          });
          console.error(`[BULK SEND] ✗ Failed to send to ${membership.user.email}: ${result.message}`);
        }

        // Add small delay to avoid overwhelming email server (50ms between emails)
        await new Promise(resolve => setTimeout(resolve, 50));
      } catch (error) {
        totalFailed++;
        failedEmails.push({
          email: membership.user.email,
          reason: error.message
        });
        console.error(`[BULK SEND] ✗ Error sending to ${membership.user.email}:`, error.message);
      }
    }

    console.log(`[BULK SEND] Completed:`);
    console.log(`  - Total memberships: ${expiredMemberships.length}`);
    console.log(`  - Emails sent: ${totalSent}`);
    console.log(`  - Failed: ${totalFailed}`);
    console.log(`  - Skipped (no email/not member): ${totalSkipped}`);

    return {
      success: true,
      totalMemberships: expiredMemberships.length,
      totalSent,
      totalFailed,
      totalSkipped,
      failedEmails
    };
  } catch (error) {
    console.error('[BULK SEND] Error in bulk send renewal reminder:', error);
    throw error;
  }
}
