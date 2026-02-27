import { membershipService } from '../modules/membership/membership.service.js';

/**
 * Cron job wrapper for updating membership status
 * Now delegates to service layer for better separation of concerns
 */
export async function updateMembershipStatusCron() {
  try {
    const result = await membershipService.updateMembershipStatusBatch();
    
    console.log(`[CRON] Membership status update completed. Total checked: ${result.totalChecked}, Updated: ${result.totalUpdated}`);
    
    return result;
  } catch (error) {
    console.error('[CRON] Error updating membership status:', error);
    throw error;
  }
}