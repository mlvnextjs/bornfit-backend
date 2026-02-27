import { membershipFreezeService } from '../modules/membershipFreeze/membershipFreeze.service.js';

/**
 * Cron job wrapper for updating freeze status
 * Now delegates to service layer for better separation of concerns
 */
export const updateFreezeStatusCron = async () => {
  try {
    const result = await membershipFreezeService.updateFreezeStatusBatch();
    
    console.log(`[CRON] Freeze status update completed. Updated ${result.totalUpdated} freezes.`);
    
    return result;
  } catch (error) {
    console.error('[CRON] Error updating freeze status:', error);
    throw error;
  }
};
