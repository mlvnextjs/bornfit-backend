import { personalTrainerSessionService } from '../modules/personaltrainersession/personaltrainersession.service.js';

/**
 * Cron wrapper untuk update PT Session status
 * Delegasi ke service layer untuk business logic
 */
export async function updatePTSessionStatusCron() {
  try {
    const result = await personalTrainerSessionService.updatePTSessionStatusBatch();

    console.log(`[CRON] PT Seesion status update completed. Total checked: ${result.totalChecked}, Updated: ${result.totalUpdated}`);

    return result;
  } catch (error) {
    console.error('[CRON] Error in updatePTSessionStatusCron:', error);
    throw error;
  }
}