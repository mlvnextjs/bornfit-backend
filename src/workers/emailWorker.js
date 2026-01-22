import { emailQueue } from '../config/queue.js';
import { emailService } from '../utils/emailService.js';
import { updateAuditLog } from '../utils/auditLogger.js';
import prisma from '../config/database.js';

/**
 * Process bulk renewal reminder emails
 * This worker runs in background and processes email jobs from the queue
 */
emailQueue.process('bulk-renewal-reminder', async (job) => {
  const { jobId, triggeredBy, triggeredByUserId, triggeredAt, auditLogId } = job.data;
  const user_id = triggeredByUserId ? String(triggeredByUserId) : null;
  
  console.log(`\n🚀 Starting bulk renewal reminder job ${jobId}`);
  console.log(`Triggered by: ${triggeredBy} at ${triggeredAt}`);
  
  try {
    // Fetch all expired memberships
    const expired_memberships = await prisma.membership.findMany({
      where: {
        deleted_at: null,
        is_active: false,
        end_date: {
          lt: new Date()
        }
      },
      include: {
        user: { select: { name: true, email: true } },
        membershipPlan: { select: { name: true } }
      }
    });

    console.log(`📧 Found ${expired_memberships.length} expired memberships to process`);

    let success_count = 0;
    let failed_count = 0;
    let skipped_count = 0;
    const failed_emails = [];
    const skipped_emails = [];

    // Process each membership
    for (let i = 0; i < expired_memberships.length; i++) {
      const membership = expired_memberships[i];
      const progress = Math.round(((i + 1) / expired_memberships.length) * 100);
      
      // Update job progress
      await job.progress(progress);

      // Skip if no email
      if (!membership.user.email) {
        skipped_count++;
        skipped_emails.push({
          user_name: membership.user.name,
          reason: 'No email address'
        });
        console.log(`⏭️  [${i + 1}/${expired_memberships.length}] Skipped ${membership.user.name} - No email`);
        continue;
      }

      try {
        // Send renewal reminder email
        const result = await emailService.sendRenewalReminder({
          email: membership.user.email,
          userName: membership.user.name,
          membershipPlanName: membership.membershipPlan?.name,
          expiredDate: membership.end_date,
          reminderType: 'bulk_send'
        });

        if (result.success) {
          success_count++;
          console.log(`✅ [${i + 1}/${expired_memberships.length}] Sent to ${membership.user.email}`);
        } else if (result.skipped) {
          skipped_count++;
          skipped_emails.push({
            email: membership.user.email,
            user_name: membership.user.name,
            reason: result.message
          });
          console.log(`⏭️  [${i + 1}/${expired_memberships.length}] Skipped ${membership.user.email} - ${result.message}`);
        } else {
          failed_count++;
          failed_emails.push({
            email: membership.user.email,
            user_name: membership.user.name,
            error: result.message
          });
          console.log(`❌ [${i + 1}/${expired_memberships.length}] Failed ${membership.user.email} - ${result.message}`);
        }
      } catch (error) {
        failed_count++;
        failed_emails.push({
          email: membership.user.email,
          user_name: membership.user.name,
          error: error.message
        });
        console.error(`❌ [${i + 1}/${expired_memberships.length}] Error sending to ${membership.user.email}:`, error.message);
      }

      // Small delay to avoid overwhelming SMTP server
      await new Promise(resolve => setTimeout(resolve, 500));
    }

    const summary = {
      total: expired_memberships.length,
      success: success_count,
      failed: failed_count,
      skipped: skipped_count,
      failed_emails,
      skipped_emails,
      completedAt: new Date().toISOString()
    };

    console.log('\n✅ Bulk renewal reminder job completed!');
    console.log(`📊 Summary: ${success_count} sent, ${failed_count} failed, ${skipped_count} skipped`);

    // Update audit log based on results (if auditLogId exists)
    if (auditLogId) {
      const totalProcessed = success_count + failed_count;
      console.log("📄 Updating audit log with ID:", auditLogId);
      
      if (totalProcessed === 0) {
        console.log("⚠️  No emails were processed, updating audit log accordingly.");
        // No emails processed at all
        try {
          await updateAuditLog(auditLogId, {
            status: 'warning',
            message: `Bulk renewal email completed: No emails sent (${skipped_count} skipped)`,
            response_data: summary
          }, user_id);
        } catch (updateError) {
          console.error('❌ Failed to update audit log:', updateError);
        }
      } else if (failed_count === 0) {
        console.log("🎉 All emails sent successfully, updating audit log accordingly.");
        // All successful
        try {
          await updateAuditLog(auditLogId, {
            status: 'success',
            message: `Bulk renewal email completed successfully: ${success_count} sent, ${skipped_count} skipped`,
            response_data: summary
          }, user_id);
        } catch (updateError) {
          console.error('❌ Failed to update audit log:', updateError);
        }
      } else if (success_count === 0 && failed_count > 0) {
        console.log("❌ All emails failed to send, updating audit log accordingly.");
        // All failed
        try {
          await updateAuditLog(auditLogId, {
            status: 'error',
            message: `Bulk renewal email failed: All ${failed_count} emails failed to send`,
            response_data: summary
          }, user_id);
        } catch (updateError) {
          console.error('❌ Failed to update audit log:', updateError);
        }
      } else {
        console.log("⚠️  Partial success in sending emails, updating audit log accordingly.");
        // Partial failure - some succeeded, some failed
        try {
          await updateAuditLog(auditLogId, {
            status: 'warning',
            message: `Bulk renewal email completed with partial failure: ${success_count} sent, ${failed_count} failed, ${skipped_count} skipped`,
            response_data: summary
          }, user_id);
        } catch (updateError) {
          console.error('❌ Failed to update audit log:', updateError);
        }
      }
    }

    return summary;
  } catch (error) {
    console.error('❌ Fatal error in bulk renewal job:', error);
    
    // Update audit log with error (if auditLogId exists)
    if (auditLogId) {
      console.log("❌ Fatal error occurred, updating audit log accordingly.");
      try {
        await updateAuditLog(auditLogId, {
          status: 'error',
          message: `Bulk renewal email job failed: ${error.message}`,
          error_stack: error.stack,
          response_data: { error: error.message }
        }, user_id);
      } catch (updateError) {
        console.error('❌ Failed to update audit log:', updateError);
      }
    }
    
    throw error;
  }
});

console.log('📬 Email queue worker started and listening for jobs...');

export default emailQueue;
