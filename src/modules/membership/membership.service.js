import { membershipRepository } from './membership.repository.js';
import { logCronToAudit } from '../../utils/cronLogger.js';
import prisma from '../../config/database.js';

export const membershipService = {
  updateMembershipStatusBatch: async () => {
    const startTime = Date.now();
    const nowUtc = new Date();
    const nowWib = new Date(nowUtc.getTime() + 7 * 60 * 60 * 1000);

    try {
      const memberships = await prisma.membership.findMany({
        where: {
          deleted_at: null,
          status: {
            not: 'frozen' // Jangan update membership yang sedang frozen
          },
          is_transferred: false // Membership yang sudah transfer tidak diupdate statusnya
        },
        select: {
          id: true,
          user_id: true,
          status: true,
          is_active: true,
          start_date: true,
          end_date: true
        }
      });

      let updatedCount = 0;
      const changes = []; // Track all changes for audit

      for (const membership of memberships) {
        // Save before state
        const beforeState = {
          id: membership.id,
          status: membership.status,
          is_active: membership.is_active
        };

        let newStatus = 'active';
        let newIsActive = true;

        // Check expired first (priority tinggi)
        if (membership.end_date && new Date(membership.end_date) < nowWib) {
          newStatus = 'expired';
          newIsActive = false;
        } 
        // Check pending (belum mulai)
        else if (membership.start_date && new Date(membership.start_date) > nowWib) {
          newStatus = 'pending';
          newIsActive = false;
        }
        // Else: active (di antara start_date dan end_date)

        // Update hanya jika ada perubahan
        if (membership.status !== newStatus || membership.is_active !== newIsActive) {
          try {
            await membershipRepository.update(membership.id, {
              status: newStatus,
              is_active: newIsActive,
              updated_at: nowWib
            });

            updatedCount++;

            // Track changes untuk return
            const changeRecord = {
              membership_id: membership.id,
              user_id: membership.user_id,
              before: beforeState,
              after: {
                id: membership.id,
                status: newStatus,
                is_active: newIsActive
              },
              changed_fields: {
                status: beforeState.status !== newStatus,
                is_active: beforeState.is_active !== newIsActive
              }
            };

            changes.push(changeRecord);

            // Log setiap perubahan ke audit
            await logCronToAudit({
              jobName: 'auto update membership status',
              action: 'update',
              entity: 'membership',
              entity_id: membership.id,
              success: true,
              message: `Membership ${membership.id} status updated from ${beforeState.status} to ${newStatus}`,
              responseData: changeRecord,
              changes: {
                before: beforeState,
                after: {
                  status: newStatus,
                  is_active: newIsActive
                }
              }
            });

          } catch (err) {
            console.error(`[SERVICE] Failed to update membership ${membership.id}:`, err.message);
            
            // Log error ke audit
            await logCronToAudit({
              jobName: 'auto update membership status',
              action: 'update',
              entity: 'membership',
              entity_id: membership.id,
              success: false,
              message: `Failed to update membership ${membership.id}: ${err.message}`,
              errorDetails: err
            });
          }
        }
      }

      console.log(`[SERVICE] Membership status update completed. Total checked: ${memberships.length}, Updated: ${updatedCount}`);
      
      const duration = Date.now() - startTime;
      
      return {
        success: true,
        totalChecked: memberships.length,
        totalUpdated: updatedCount,
        changes: changes,
        timestamp: new Date().toISOString(),
        duration
      };
    } catch (error) {
      const duration = Date.now() - startTime;
      console.error('[SERVICE] Error updating membership status:', error);
      
      return {
        success: false,
        totalChecked: 0,
        totalUpdated: 0,
        changes: [],
        timestamp: new Date().toISOString(),
        duration,
        error: error.message
      };
    }
  },

  updateMembershipStatus: async (membershipId) => {
    try {
      const membership = await membershipRepository.findById(membershipId);
      if (!membership) {
        return {
          success: false,
          error: `Membership ${membershipId} not found`
        };
      }

      const beforeState = {
        status: membership.status,
        is_active: membership.is_active
      };

      const nowWib = new Date(new Date().getTime() + 7 * 60 * 60 * 1000);
      let newStatus = 'active';
      let newIsActive = true;

      if (membership.end_date && new Date(membership.end_date) < nowWib) {
        newStatus = 'expired';
        newIsActive = false;
      } else if (membership.start_date && new Date(membership.start_date) > nowWib) {
        newStatus = 'pending';
        newIsActive = false;
      }

      // Update jika ada perubahan
      if (membership.status !== newStatus || membership.is_active !== newIsActive) {
        const updated = await membershipRepository.update(membershipId, {
          status: newStatus,
          is_active: newIsActive,
          updated_at: nowWib
        });

        return {
          success: true,
          membership: updated,
          changes: {
            before: beforeState,
            after: {
              status: newStatus,
              is_active: newIsActive
            }
          }
        };
      }

      return {
        success: true,
        membership: membership,
        changes: null,
        message: 'No status change needed'
      };
    } catch (error) {
      console.error('[SERVICE] Error updating membership status:', error);
      
      return {
        success: false,
        error: error.message
      };
    }
  }
};
