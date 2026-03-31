import { ptSessionPlanRepository } from './ptsessionplan.repository.js';
import { success, error, cleanPrismaError } from '../../utils/apiResponse.js';
import { logAudit, getClientIp, getUserAgent } from '../../utils/auditLogger.js';
import { logAndRespond } from '../../utils/logAndRespond.js';
import prisma from '../../config/database.js';
import { calculateEndDate } from '../../utils/ptSessionHelper.js';

export const ptSessionPlanController = {
  getAll: async (req, res) => {
      try {
        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 10;
        const search = req.query.search;
        const includeDeleted = ['true', '1', 'yes'].includes(String(req.query.includeDeleted || '').toLowerCase());
        let result;
        if (search) {
          result = await ptSessionPlanRepository.findBySearchPaginated(search, { page, limit, includeDeleted });
        } else {
          result = await ptSessionPlanRepository.findAllPaginated({ page, limit, includeDeleted });
        }
        return await logAndRespond({
          res,
          success: true,
          message: 'PT session plans paginated fetched',
          data: result,
          logParams: {
            action: 'fetch',
            entity: 'pt_session_plan',
            entity_id: null,
            flag_name: `fetch PT session plans${search ? ` - search: ${search}` : ''}`,
            user_name: req.user?.name || 'system',
            user_email: req.user?.email || null,
            user_id: req.user?.id ? String(req.user?.id) : null,
            request_body: { page, limit, search, includeDeleted },
            ip_address: getClientIp(req),
            user_agent: getUserAgent(req),
            message: `PT session plans fetched successfully${search ? ` with search term: ${search}` : ''}`,
          },
          statusCode: 200
        });
      } catch (err) {
        return await logAndRespond({
          res,
          success: false,
          message: cleanPrismaError(err),
          data: null,
          logParams: {
            action: 'fetch',
            entity: 'pt_session_plan',
            entity_id: null,
            flag_name: 'fetch PT session plans failed',
            user_name: req.user?.name || 'system',
            user_email: req.user?.email || null,
            user_id: req.user?.id ? String(req.user?.id) : null,
            request_body: { page: req.query.page, limit: req.query.limit, search: req.query.search, includeDeleted: req.query.includeDeleted },
            ip_address: getClientIp(req),
            user_agent: getUserAgent(req),
            message: `Failed to fetch PT session plans: ${err.message}`,
          },
          statusCode: 500
        });
      }
  },
  getAllPaginated: async (req, res) => {
    try {
      const page = parseInt(req.query.page) || 1;
      const limit = parseInt(req.query.limit) || 10;
      const includeDeleted = ['true', '1', 'yes'].includes(String(req.query.includeDeleted || '').toLowerCase());
      const result = await ptSessionPlanRepository.findAllPaginated({ page, limit, includeDeleted });
      return await logAndRespond({
        res,
        success: true,
        message: 'PT session plans paginated fetched',
        data: result,
        logParams: {
          action: 'fetch',
          entity: 'pt_session_plan',
          entity_id: null,
          flag_name: 'fetch PT session plans paginated',
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id ? String(req.user?.id) : null,
          request_body: { page, limit, includeDeleted },
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: 'PT session plans fetched successfully with pagination',
        },
        statusCode: 200
      });
    } catch (err) {
      return await logAndRespond({
        res,
        success: false,
        message: cleanPrismaError(err),
        data: null,
        logParams: {
          action: 'fetch',
          entity: 'pt_session_plan',
          entity_id: null,
          flag_name: 'fetch PT session plans paginated failed',
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id ? String(req.user?.id) : null,
          request_body: { page: req.query.page, limit: req.query.limit, includeDeleted: req.query.includeDeleted },
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `Failed to fetch paginated PT session plans: ${err.message}`,
        },
        statusCode: 500
      });
    }
  },
  getById: async (req, res) => {
    try {
      const plan = await ptSessionPlanRepository.findById(req.params.id);
      if (!plan) {
        return await logAndRespond({
          res,
          success: false,
          message: 'Plan not found',
          data: null,
          logParams: {
            action: 'fetch',
            entity: 'pt_session_plan',
            entity_id: req.params.id,
            flag_name: 'fetch PT session plan by ID failed - not found',
            user_name: req.user?.name || 'system',
            user_email: req.user?.email || null,
            user_id: req.user?.id ? String(req.user?.id) : null,
            request_body: req.params,
            ip_address: getClientIp(req),
            user_agent: getUserAgent(req),
            message: `PT session plan not found with ID: ${req.params.id}`,
          },
          statusCode: 404
        });
      }
      return await logAndRespond({
        res,
        success: true,
        message: 'PT session plan fetched',
        data: plan,
        logParams: {
          action: 'fetch',
          entity: 'pt_session_plan',
          entity_id: req.params.id,
          flag_name: `fetch PT session plan by ID: ${plan.name}`,
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id ? String(req.user?.id) : null,
          request_body: req.params,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `PT session plan fetched successfully: ${plan.name}`,
          response_data: plan,
        },
        statusCode: 200
      });
    } catch (err) {
      return await logAndRespond({
        res,
        success: false,
        message: cleanPrismaError(err),
        data: null,
        logParams: {
          action: 'fetch',
          entity: 'pt_session_plan',
          entity_id: req.params.id,
          flag_name: 'fetch PT session plan by ID failed',
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id ? String(req.user?.id) : null,
          request_body: req.params,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `Failed to fetch PT session plan by ID: ${err.message}`,
        },
        statusCode: 500
      });
    }
  },
  create: async (req, res) => {
    try {
      const data = req.body;
      if (!data.minutes_per_session) data.minutes_per_session = 60;
      const user = req.user;
      const auth_user_id = req.user?.id ? String(req.user?.id) : null;
      data.created_by = auth_user_id;
      data.updated_by = auth_user_id;

      const nowUtc = new Date();
      const nowWib = new Date(nowUtc.getTime() + 7 * 60 * 60 * 1000);
      data.created_at = nowWib;
      data.updated_at = nowWib;
      
      const newPlan = await ptSessionPlanRepository.create(data);
      
      return await logAndRespond({
        res,
        success: true,
        message: 'PT session plan created successfully',
        data: newPlan,
        logParams: {
          action: 'insert',
          entity: 'pt_session_plan',
          entity_id: String(newPlan.id),
          flag_name: `insert PT session plan: ${newPlan.name}`,
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: auth_user_id,
          request_body: req.body,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `PT session plan created successfully: ${newPlan.name}`,
          response_data: newPlan,
        },
        statusCode: 201
      });
    } catch (err) {
      return await logAndRespond({
        res,
        success: false,
        message: cleanPrismaError(err),
        data: null,
        logParams: {
          action: 'insert',
          entity: 'pt_session_plan',
          entity_id: null,
          flag_name: 'insert PT session plan failed',
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id ? String(req.user?.id) : null,
          request_body: req.body,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `Failed to create PT session plan: ${err.message}`,
        },
        statusCode: 500
      });
    }
  },
  update: async (req, res) => {
    try {
      const existing = await ptSessionPlanRepository.findById(req.params.id);
      if (!existing) {
        return await logAndRespond({
          res,
          success: false,
          message: 'PT session plan not found',
          data: null,
          logParams: {
            action: 'update',
            entity: 'pt_session_plan',
            entity_id: req.params.id,
            flag_name: 'update PT session plan failed - not found',
            user_name: req.user?.name || 'system',
            user_email: req.user?.email || null,
            user_id: req.user?.id ? String(req.user?.id) : null,
            request_body: req.body,
            ip_address: getClientIp(req),
            user_agent: getUserAgent(req),
            message: `PT session plan not found for update with ID: ${req.params.id}`,
          },
          statusCode: 404
        });
      }
      
      const user = req.user;
      const auth_user_id = req.user?.id ? String(req.user?.id) : null;
      const nowUtc = new Date();
      const nowWib = new Date(nowUtc.getTime() + 7 * 60 * 60 * 1000);
      const data = { ...req.body, updated_by: auth_user_id, updated_at: nowWib };
      const updated = await ptSessionPlanRepository.update(req.params.id, data);
      
      // Update status PersonalTrainerSession yang berelasi dengan plan ini
      // jika duration_value atau duration_unit berubah
      const durationChanged = (
        existing.duration_value !== updated.duration_value ||
        existing.duration_unit !== updated.duration_unit
      );
      
      if (durationChanged) {
        // console.log(`PT Plan duration changed: ${existing.duration_value} ${existing.duration_unit} → ${updated.duration_value} ${updated.duration_unit}`);
        
        // Ambil semua PersonalTrainerSession yang menggunakan plan ini
        // HANYA yang statusnya bukan 'expired' untuk menghindari reactivation otomatis
        const relatedSessions = await prisma.personalTrainerSession.findMany({
          where: {
            pt_session_plan_id: updated.id,
            is_deleted: false,
            status: {
              not: 'expired' // Skip yang sudah expired agar tidak ter-reactivate
            }
            
            // Uncomment jika ingin lebih strict (hanya update yang expired kurang dari 1 bulan)
            // AND: [
            //   {
            //     OR: [
            //       { status: { not: 'expired' } }, // Allow active/pending
            //       { 
            //         AND: [
            //           { status: 'expired' },
            //           { 
            //             end_date: { 
            //               gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) // Expired kurang dari 1 bulan
            //             }
            //           }
            //         ]
            //       }
            //     ]
            //   }
            // ]
          }
        });
        
        // console.log(`Found ${relatedSessions.length} related active/pending PT sessions to update`);
        
        // Update status dan end_date setiap session berdasarkan perhitungan baru
        for (const session of relatedSessions) {
          const calculatedEndDate = calculateEndDate(session.start_date, updated);
          const now = new Date();
          const startDate = new Date(session.start_date);
          
          // Tentukan status baru berdasarkan perhitungan start_date dan end_date
          let newStatus = session.status;
          
          if (startDate > now) {
            // Start date di masa depan
            newStatus = 'pending';
          } else if (now > calculatedEndDate) {
            // Sudah expired
            newStatus = 'expired';
          } else {
            // Masih aktif (start_date <= now <= end_date)
            newStatus = 'active';
          }
          
          // Update status dan end_date snapshot
          const needsUpdate = (
            newStatus !== session.status || 
            session.end_date.getTime() !== calculatedEndDate.getTime()
          );
          
          if (needsUpdate) {
            const sessionBefore = { ...session };
            const updatedSession = await prisma.personalTrainerSession.update({
              where: { id: session.id },
              data: {
                status: newStatus,
                end_date: calculatedEndDate,
                updated_at: nowWib,
                updated_by: auth_user_id || 'system'
              }
            });
            
            // Log the session update
            await logAudit({
              action: 'update',
              entity: 'personal_trainer_session',
              entity_id: String(session.id),
              flag_name: `auto-update PT session due to plan change: ${updated.name}`,
              user_name: req.user?.name || 'system',
              user_email: req.user?.email || null,
              user_id: auth_user_id,
              request_body: {
                trigger: 'pt_session_plan_update',
                plan_id: updated.id,
                plan_name: updated.name
              },
              changes: {
                before: {
                  status: sessionBefore.status,
                  end_date: sessionBefore.end_date
                },
                after: {
                  status: newStatus,
                  end_date: calculatedEndDate
                }
              },
              ip_address: getClientIp(req),
              user_agent: getUserAgent(req),
              message: `PT session ID ${session.id}: status updated from ${sessionBefore.status} to ${newStatus}, end_date updated to ${calculatedEndDate.toISOString()}`,
              response_data: updatedSession
            });
            
            // console.log(`  Session ID ${session.id}: end_date updated to ${calculatedEndDate.toISOString()}`);
          }
        }
      }
      
      // Track changes for audit
      const changes = {
        before: existing,
        after: updated,
      };
      
      return await logAndRespond({
        res,
        success: true,
        message: 'PT session plan updated successfully',
        data: updated,
        logParams: {
          action: 'update',
          entity: 'pt_session_plan',
          entity_id: String(updated.id),
          flag_name: `update PT session plan: ${updated.name}`,
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: auth_user_id,
          request_body: req.body,
          changes,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `PT session plan updated successfully: ${updated.name}`,
          response_data: updated,
        },
        statusCode: 200
      });
    } catch (err) {
      return await logAndRespond({
        res,
        success: false,
        message: cleanPrismaError(err),
        data: null,
        logParams: {
          action: 'update',
          entity: 'pt_session_plan',
          entity_id: req.params.id,
          flag_name: 'update PT session plan failed',
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id ? String(req.user?.id) : null,
          request_body: req.body,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `Failed to update PT session plan: ${err.message}`,
        },
        statusCode: 500
      });
    }
  },
  delete: async (req, res) => {
    try {
      const existing = await ptSessionPlanRepository.findById(req.params.id);
      if (!existing) {
        return await logAndRespond({
          res,
          success: false,
          message: 'PT session plan not found',
          data: null,
          logParams: {
            action: 'delete',
            entity: 'pt_session_plan',
            entity_id: req.params.id,
            flag_name: 'delete PT session plan failed - not found',
            user_name: req.user?.name || 'system',
            user_email: req.user?.email || null,
            user_id: req.user?.id ? String(req.user?.id) : null,
            request_body: { id: req.params.id },
            ip_address: getClientIp(req),
            user_agent: getUserAgent(req),
            message: `PT session plan not found for deletion with ID: ${req.params.id}`,
          },
          statusCode: 404
        });
      }
      
      await ptSessionPlanRepository.softDelete(req.params.id, req.user?.id || 'system');
      
      return await logAndRespond({
        res,
        success: true,
        message: 'PT session plan deleted',
        data: null,
        logParams: {
          action: 'delete',
          entity: 'pt_session_plan',
          entity_id: req.params.id,
          flag_name: `delete PT session plan: ${existing.name}`,
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id ? String(req.user?.id) : null,
          request_body: { id: req.params.id, deleted_at: new Date(), deleted_by: req.user?.id ? String(req.user?.id) : 'system' },
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `PT session plan soft deleted successfully: ${existing.name}`,
        },
        statusCode: 200
      });
    } catch (err) {
      return await logAndRespond({
        res,
        success: false,
        message: cleanPrismaError(err),
        data: null,
        logParams: {
          action: 'delete',
          entity: 'pt_session_plan',
          entity_id: req.params.id,
          flag_name: 'delete PT session plan failed',
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id ? String(req.user?.id) : null,
          request_body: { id: req.params.id },
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `Failed to delete PT session plan: ${err.message}`,
        },
        statusCode: 500
      });
    }
  },
};
