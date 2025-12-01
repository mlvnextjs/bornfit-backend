import prisma from '../config/database.js';

export const updateFreezeStatusCron = async () => {
  try {
    console.log('Starting freeze status update cron job...');
    
    // Get current time in WIB (UTC + 7)
    const nowUtc = new Date();
    const nowWib = new Date(nowUtc.getTime() + 7 * 60 * 60 * 1000);
    
    // Find all active freezes that have passed their unfreeze_at date
    const expiredFreezes = await prisma.membershipFreeze.findMany({
      where: {
        status: 'active',
        unfreeze_at: {
          lte: nowWib
        }
      },
      include: {
        membership: true
      }
    });
    
    console.log(`Found ${expiredFreezes.length} expired freezes to update`);
    
    // Update each expired freeze
    for (const freeze of expiredFreezes) {
      // Update freeze status to completed
      await prisma.membershipFreeze.update({
        where: { id: freeze.id },
        data: {
          status: 'completed',
          updated_at: nowWib
        }
      });
      
      // Hitung durasi freeze dan perpanjang end_date
      const freezeDuration = new Date(freeze.unfreeze_at) - new Date(freeze.freeze_at);
      const freezeDays = Math.ceil(freezeDuration / (1000 * 60 * 60 * 24));
      
      const membership = freeze.membership;
      const newEndDate = new Date(membership.end_date);
      newEndDate.setDate(newEndDate.getDate() + freezeDays);
      
      // Check if membership is still valid after extending
      if (newEndDate > nowWib) {
        await prisma.membership.update({
          where: { id: membership.id },
          data: {
            status: 'active',
            end_date: newEndDate,
            updated_at: nowWib
          }
        });
        console.log(`Unfroze membership ${membership.id} - set to active, end_date extended by ${freezeDays} days to ${newEndDate.toISOString()}`);
      } else {
        // If membership expired even after extension
        await prisma.membership.update({
          where: { id: membership.id },
          data: {
            status: 'expired',
            end_date: newEndDate,
            is_active: false,
            updated_at: nowWib
          }
        });
        console.log(`Unfroze membership ${membership.id} - but set to expired (end date: ${newEndDate.toISOString()})`);
      }
    }
    
    console.log(`Freeze status update completed. Updated ${expiredFreezes.length} freezes.`);
    return {
      success: true,
      updated: expiredFreezes.length,
      message: `Successfully updated ${expiredFreezes.length} expired freezes`
    };
  } catch (error) {
    console.error('Error updating freeze status:', error);
    return {
      success: false,
      error: error.message
    };
  }
};
