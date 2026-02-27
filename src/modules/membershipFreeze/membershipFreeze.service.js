import { membershipFreezeRepository } from './membershipFreeze.repository.js';
import { membershipRepository } from '../membership/membership.repository.js';
import { logCronToAudit } from '../../utils/cronLogger.js';
import prisma from '../../config/database.js';

export const membershipFreezeService = {
  updateFreezeStatusBatch: async () => {
    const startTime = Date.now();
    const nowUtc = new Date();
    const nowWib = new Date(nowUtc.getTime() + 7 * 60 * 60 * 1000);
    
    try {
      const expiredFreezes = await prisma.membershipFreeze.findMany({
        where: {
          status: 'active',
          unfreeze_at: {
            lte: nowWib
          },
          deleted_at: null
        },
        include: {
          membership: true
        }
      });
      
      const changes = []; // Track all changes for audit
      let successCount = 0;
      let failedCount = 0;

      // Update each expired freeze
      for (const freeze of expiredFreezes) {
        try {
          // Save before state
          const beforeFreezeState = {
            id: freeze.id,
            status: freeze.status,
            unfreeze_at: freeze.unfreeze_at
          };

          const beforeMembershipState = {
            id: freeze.membership.id,
            status: freeze.membership.status,
            is_active: freeze.membership.is_active,
            end_date: freeze.membership.end_date
          };

          // Update freeze status to completed
          await membershipFreezeRepository.update(freeze.id, {
            status: 'completed',
            updated_at: nowWib
          });
          
          // Hitung durasi freeze dan perpanjang end_date
          const freezeDuration = new Date(freeze.unfreeze_at) - new Date(freeze.freeze_at);
          const freezeDays = Math.ceil(freezeDuration / (1000 * 60 * 60 * 24));
          
          const membership = freeze.membership;
          const newEndDate = new Date(membership.end_date);
          newEndDate.setDate(newEndDate.getDate() + freezeDays);
          
          let newMembershipStatus;
          let newIsActive;

          // Check if membership is still valid after extending
          if (newEndDate > nowWib) {
            newMembershipStatus = 'active';
            newIsActive = true;
            
            await membershipRepository.update(membership.id, {
              status: newMembershipStatus,
              is_active: newIsActive,
              end_date: newEndDate,
              updated_at: nowWib
            });
            
            console.log(`[SERVICE] Unfroze membership ${membership.id} - set to active, end_date extended by ${freezeDays} days`);
          } else {
            // If membership expired even after extension
            newMembershipStatus = 'expired';
            newIsActive = false;
            
            await membershipRepository.update(membership.id, {
              status: newMembershipStatus,
              is_active: newIsActive,
              end_date: newEndDate,
              updated_at: nowWib
            });
            
            console.log(`[SERVICE] Unfroze membership ${membership.id} - but set to expired`);
          }

          // Track changes untuk return
          const changeRecord = {
            freeze_id: freeze.id,
            membership_id: membership.id,
            user_id: membership.user_id,
            freeze_days: freezeDays,
            before: {
              freeze: beforeFreezeState,
              membership: beforeMembershipState
            },
            after: {
              freeze: {
                id: freeze.id,
                status: 'completed',
                unfreeze_at: freeze.unfreeze_at
              },
              membership: {
                id: membership.id,
                status: newMembershipStatus,
                is_active: newIsActive,
                end_date: newEndDate
              }
            },
            changed_fields: {
              freeze_status: true,
              membership_status: beforeMembershipState.status !== newMembershipStatus,
              membership_is_active: beforeMembershipState.is_active !== newIsActive,
              membership_end_date: true
            }
          };

          changes.push(changeRecord);

          // Log setiap perubahan ke audit
          await logCronToAudit({
            jobName: 'auto update unfreeze membership status',
            action: 'update',
            entity: 'membership_freeze',
            entity_id: freeze.id,
            success: true,
            message: `Freeze ${freeze.id} completed. Membership ${membership.id} unfrozen and extended by ${freezeDays} days. Status: ${newMembershipStatus}`,
            responseData: changeRecord,
            changes: {
              before: changeRecord.before,
              after: changeRecord.after
            }
          });

          successCount++;
        } catch (err) {
          failedCount++;
          console.error(`[SERVICE] Failed to update freeze ${freeze.id}:`, err.message);
          
          // Log error ke audit
          await logCronToAudit({
            jobName: 'auto update unfreeze membership status',
            action: 'update',
            entity: 'membership_freeze',
            entity_id: freeze.id,
            success: false,
            message: `Failed to unfreeze freeze ${freeze.id}: ${err.message}`,
            errorDetails: err
          });
        }
      }
      
      console.log(`[SERVICE] Freeze status update completed. Success: ${successCount}, Failed: ${failedCount}`);
      
      const duration = Date.now() - startTime;
      
      return {
        success: true,
        totalChecked: expiredFreezes.length,
        totalUpdated: successCount,
        totalFailed: failedCount,
        changes: changes,
        timestamp: new Date().toISOString(),
        duration
      };
    } catch (error) {
      const duration = Date.now() - startTime;
      console.error('[SERVICE] Error updating freeze status:', error);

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

  unfreezeManual: async (freezeId) => {
    try {
      const freeze = await membershipFreezeRepository.findById(freezeId);
      if (!freeze) {
        return {
          success: false,
          error: `Freeze ${freezeId} not found`
        };
      }

      if (freeze.status !== 'active') {
        return {
          success: false,
          error: `Freeze ${freezeId} is not active (current status: ${freeze.status})`
        };
      }

      const beforeFreezeState = {
        status: freeze.status
      };

      const beforeMembershipState = {
        status: freeze.membership.status,
        is_active: freeze.membership.is_active,
        end_date: freeze.membership.end_date
      };

      const nowWib = new Date(new Date().getTime() + 7 * 60 * 60 * 1000);

      // Update freeze to completed
      await membershipFreezeRepository.update(freezeId, {
        status: 'completed',
        updated_at: nowWib
      });

      // Calculate extension
      const freezeDuration = new Date(freeze.unfreeze_at) - new Date(freeze.freeze_at);
      const freezeDays = Math.ceil(freezeDuration / (1000 * 60 * 60 * 24));
      
      const newEndDate = new Date(freeze.membership.end_date);
      newEndDate.setDate(newEndDate.getDate() + freezeDays);

      // Update membership
      await membershipRepository.update(freeze.membership.id, {
        status: 'active',
        is_active: true,
        end_date: newEndDate,
        updated_at: nowWib
      });

      return {
        success: true,
        freeze_id: freezeId,
        membership_id: freeze.membership.id,
        changes: {
          before: {
            freeze: beforeFreezeState,
            membership: beforeMembershipState
          },
          after: {
            freeze: {
              status: 'completed'
            },
            membership: {
              status: 'active',
              is_active: true,
              end_date: newEndDate
            }
          }
        }
      };
    } catch (error) {
      console.error('[SERVICE] Error unfreezing:', error);
      
      return {
        success: false,
        error: error.message
      };
    }
  }
};
