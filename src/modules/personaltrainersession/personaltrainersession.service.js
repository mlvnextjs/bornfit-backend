import { personalTrainerSessionRepository } from './personaltrainersession.repository.js';
import { logCronToAudit } from '../../utils/cronLogger.js';
import prisma from '../../config/database.js';

export const personalTrainerSessionService = {
  updatePTSessionStatusBatch: async () => {
    const startTime = Date.now();
    const nowUtc = new Date();
    const nowWib = new Date(nowUtc.getTime() + 7 * 60 * 60 * 1000);
    const changes = [];
    let totalUpdated = 0;

    try {
      const ptSessions = await prisma.personalTrainerSession.findMany({
        where: {
          deleted_at: null,
        },
        select: {
          id: true,
          status: true,
          start_date: true,
          end_date: true,
          user_member_id: true,
          user_pt_id: true
        }
      });

      const totalChecked = ptSessions.length;
      for (const session of ptSessions) {
        let newStatus = 'active';

        // Check expired first (priority tinggi)
        if (session.end_date && new Date(session.end_date) < nowWib) {
          newStatus = 'expired';
        } 
        // Check pending (belum mulai)
        else if (session.start_date && new Date(session.start_date) > nowWib) {
          newStatus = 'pending';
        }
        // Else: active (di antara start_date dan end_date)

        // Update hanya jika ada perubahan
        if (session.status !== newStatus) {
          const beforeState = {
            id: session.id,
            status: session.status,
            start_date: session.start_date,
            end_date: session.end_date
          };

          try {
            await prisma.personalTrainerSession.update({
              where: { id: session.id },
              data: { 
                status: newStatus,
                updated_at: nowWib
              }
            });

            const afterState = {
              id: session.id,
              status: newStatus,
              start_date: session.start_date,
              end_date: session.end_date
            };

            // Track changes untuk return
            const changeRecord = {
              ptsession_id: session.id,
              user_member_id: session.user_member_id,
              user_pt_id: session.user_pt_id,
              before: beforeState,
              after: afterState,
              changed_fields: {
                status: beforeState.status !== newStatus
              }
            };
            
            changes.push(changeRecord);
            
            // Log setiap perubahan ke audit
            await logCronToAudit({
              jobName: 'auto update PT session status',
              action: 'update',
              entity: 'personal_trainer_session',
              entity_id: session.id,
              success: true,
              message: `PT Session ${session.id} status updated from ${beforeState.status} to ${newStatus}`,
              responseData: changeRecord,
              changes: {
                before: beforeState,
                after: afterState
              }
            });

            totalUpdated++;
          } catch (updateError) {
            console.error(`[SERVICE] Failed to update PT session ${session.id}:`, updateError.message);
            
            // Log error ke audit
            await logCronToAudit({
              jobName: 'auto update PT session status',
              action: 'update',
              entity: 'personal_trainer_session',
              entity_id: session.id,
              success: false,
              message: `Failed to update PT Session ${session.id}: ${updateError.message}`,
              errorDetails: updateError
            });
          }
        }
      }
      
      console.log(`[SERVICE] PT Session status update completed. Total checked: ${totalChecked}, Updated: ${totalUpdated}`);

      const duration = Date.now() - startTime;

      return {
        success: true,
        totalChecked,
        totalUpdated,
        changes,
        timestamp: new Date().toISOString(),
        duration
      };
    } catch (error) {
      const duration = Date.now() - startTime;
      console.error('[SERVICE] Error in updatePTSessionStatusBatch:', error);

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

  updatePTSessionStatus: async (ptSessionId) => {
    try {
      const ptSession = await prisma.personalTrainerSession.findUnique({
        where: { id: Number(ptSessionId) },
        select: {
          id: true,
          status: true,
          start_date: true,
          end_date: true,
          user_member_id: true,
          user_pt_id: true,
          is_deleted: true
        }
      });

      if (!ptSession) {
        return {
          success: false,
          error: `PT Session ${ptSessionId} not found`
        };
      }

      if (ptSession.is_deleted) {
        return {
          success: false,
          error: `PT Session ${ptSessionId} is deleted`
        };
      }

      const beforeState = {
        id: ptSession.id,
        status: ptSession.status,
        start_date: ptSession.start_date,
        end_date: ptSession.end_date
      };

      const nowWib = new Date(new Date().getTime() + 7 * 60 * 60 * 1000);
      let newStatus = 'active';

      // Check expired first (priority tinggi)
      if (ptSession.end_date && new Date(ptSession.end_date) < nowWib) {
        newStatus = 'expired';
      } 
      // Check pending (belum mulai)
      else if (ptSession.start_date && new Date(ptSession.start_date) > nowWib) {
        newStatus = 'pending';
      }
      // Else: active (di antara start_date dan end_date)

      // Update jika ada perubahan
      if (ptSession.status !== newStatus) {
        const updated = await prisma.personalTrainerSession.update({
          where: { id: Number(ptSessionId) },
          data: { 
            status: newStatus,
            updated_at: nowWib 
          },
          include: {
            pt_session_plan: true,
            user_member: true,
            user_pt: true
          }
        });

        const afterState = {
          id: updated.id,
          status: updated.status,
          start_date: updated.start_date,
          end_date: updated.end_date
        };

        return {
          success: true,
          ptSession: updated,
          changes: {
            before: beforeState,
            after: afterState
          }
        };
      }

      return {
        success: true,
        ptSession: ptSession,
        changes: null,
        message: 'No status change needed'
      };
    } catch (error) {
      console.error('[SERVICE] Error updating PT session status:', error);
      
      return {
        success: false,
        error: error.message
      };
    }
  }
};
