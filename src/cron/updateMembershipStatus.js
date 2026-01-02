import { fileURLToPath } from 'url';
import prisma from '../config/database.js';

export async function updateMembershipStatusCron() {
  try {
    const now = new Date();
    
    // Fetch hanya membership yang tidak deleted, tidak frozen, dan tidak transferred
    const memberships = await prisma.membership.findMany({
      where: {
        // is_deleted: false,
        status: {
          not: 'frozen' // Jangan update membership yang sedang frozen
        },
        is_transferred: false // Membership yang sudah transfer tidak diupdate statusnya
      },
      select: {
        id: true,
        status: true,
        is_active: true,
        start_date: true,
        end_date: true
      }
    });

    let updatedCount = 0;
    const updatePromises = [];

    for (const membership of memberships) {
      let status = 'active';
      let is_active = true;

      // Check expired first (priority tinggi)
      if (membership.end_date && new Date(membership.end_date) < now) {
        status = 'expired';
        is_active = false;
      } 
      // Check pending (belum mulai)
      else if (membership.start_date && new Date(membership.start_date) > now) {
        status = 'pending';
        is_active = false;
      }
      // Else: active (di antara start_date dan end_date)

      // Update hanya jika ada perubahan
      if (membership.status !== status || membership.is_active !== is_active) {
        updatePromises.push(
          prisma.membership.update({
            where: { id: membership.id },
            data: { 
              status, 
              is_active,
              updated_at: new Date() 
            },
          }).then(() => {
            updatedCount++;
            return true;
          }).catch(err => {
            console.error(`Failed to update membership ${membership.id}:`, err.message);
            return false;
          })
        );
      }
    }

    // Execute all updates in parallel
    await Promise.all(updatePromises);

    console.log(`[CRON] Membership status update completed. Total checked: ${memberships.length}, Updated: ${updatedCount}`);
    
    return { 
      updated: true, 
      totalChecked: memberships.length, 
      totalUpdated: updatedCount 
    };
  } catch (error) {
    console.error('[CRON] Error updating membership status:', error);
    throw error;
  }
}

// Untuk manual testing
// const __filename = fileURLToPath(import.meta.url);
// if (process.argv[1] === __filename) {
//   updateMembershipStatusCron().then(res => {
//     console.log('Membership status updated:', res);
//     process.exit(0);
//   });
// }