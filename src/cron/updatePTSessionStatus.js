import { fileURLToPath } from 'url';
import prisma from '../config/database.js';

export async function updatePTSessionStatusCron() {
  try {
    const now = new Date();
    
    // Fetch hanya PT session yang tidak deleted
    const ptSessions = await prisma.personalTrainerSession.findMany({
      where: {
        is_deleted: false
      },
      select: {
        id: true,
        status: true,
        start_date: true,
        end_date: true
      }
    });

    let updatedCount = 0;
    const updatePromises = [];

    for (const session of ptSessions) {
      let status = 'active';

      // Check expired first (priority tinggi)
      if (session.end_date && new Date(session.end_date) < now) {
        status = 'expired';
      } 
      // Check pending (belum mulai)
      else if (session.start_date && new Date(session.start_date) > now) {
        status = 'pending';
      }
      // Else: active (di antara start_date dan end_date)

      // Update hanya jika ada perubahan
      if (session.status !== status) {
        updatePromises.push(
          prisma.personalTrainerSession.update({
            where: { id: session.id },
            data: { 
              status,
              updated_at: new Date() 
            },
          }).then(() => {
            updatedCount++;
            return true;
          }).catch(err => {
            console.error(`Failed to update PT session ${session.id}:`, err.message);
            return false;
          })
        );
      }
    }

    // Execute all updates in parallel
    await Promise.all(updatePromises);

    console.log(`[CRON] PT Session status update completed. Total checked: ${ptSessions.length}, Updated: ${updatedCount}`);
    
    return { 
      updated: true, 
      totalChecked: ptSessions.length, 
      totalUpdated: updatedCount 
    };
  } catch (error) {
    console.error('[CRON] Error updating PT session status:', error);
    throw error;
  }
}