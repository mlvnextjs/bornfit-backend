import { ptSessionPlanRepository } from './ptsessionplan.repository.js';
import { success, error, cleanPrismaError } from '../../utils/apiResponse.js';
import { logAudit, getClientIp, getUserAgent } from '../../utils/auditLogger.js';

export const ptSessionPlanController = {
  getAll: async (req, res) => {
      try {
        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 10;
        const search = req.query.search;
        let result;
        if (search) {
          result = await ptSessionPlanRepository.findBySearchPaginated(search, { page, limit });
        } else {
          result = await ptSessionPlanRepository.findAllPaginated({ page, limit });
        }
        return success(res, 'PT session plans paginated fetched', result);
      } catch (err) {
        return error(res, cleanPrismaError(err), null, 500);
      }
  },
  getAllPaginated: async (req, res) => {
    try {
      const page = parseInt(req.query.page) || 1;
      const limit = parseInt(req.query.limit) || 10;
      const result = await ptSessionPlanRepository.findAllPaginated({ page, limit });
      return success(res, 'PT session plans paginated fetched', result);
    } catch (err) {
      return error(res, cleanPrismaError(err), null, 500);
    }
  },
  getById: async (req, res) => {
    try {
      const plan = await ptSessionPlanRepository.findById(req.params.id);
      if (!plan) return error(res, 'Plan not found', null, 404);
      return success(res, 'PT session plan fetched', plan);
    } catch (err) {
      return error(res, cleanPrismaError(err), null, 500);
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
      
      // Log audit trail
      await logAudit({
        action: 'insert',
        entity: 'pt_session_plan',
        entity_id: newPlan.id,
        flag_name: `insert PT session plan: ${newPlan.name}`,
        user_name: req.user?.name || 'system',
        user_email: req.user?.email || null,
        user_id: auth_user_id,
        request_body: req.body,
        ip_address: getClientIp(req),
        user_agent: getUserAgent(req),
      });
      
      return success(res, 'PT session plan created successfully', newPlan, 201);
    } catch (err) {
      return error(res, cleanPrismaError(err), null, 500);
    }
  },
  update: async (req, res) => {
    try {
      const existing = await ptSessionPlanRepository.findById(req.params.id);
      if (!existing) {
        return error(res, 'PT session plan not found', null, 404);
      }
      
      const user = req.user;
      const auth_user_id = req.user?.id ? String(req.user?.id) : null;
      const nowUtc = new Date();
      const nowWib = new Date(nowUtc.getTime() + 7 * 60 * 60 * 1000);
      const data = { ...req.body, updated_by: auth_user_id, updated_at: nowWib };
      const updated = await ptSessionPlanRepository.update(req.params.id, data);
      
      // Log audit trail
      const changes = {
        before: existing,
        after: updated,
      };
      await logAudit({
        action: 'update',
        entity: 'pt_session_plan',
        entity_id: updated.id,
        flag_name: `update PT session plan: ${updated.name}`,
        user_name: req.user?.name || 'system',
        user_email: req.user?.email || null,
        user_id: auth_user_id,
        request_body: req.body,
        changes,
        ip_address: getClientIp(req),
        user_agent: getUserAgent(req),
      });
      
      return success(res, 'PT session plan updated successfully', updated);
    } catch (err) {
      return error(res, cleanPrismaError(err), null, 500);
    }
  },
  delete: async (req, res) => {
    try {
      const existing = await ptSessionPlanRepository.findById(req.params.id);
      if (!existing) {
        return error(res, 'PT session plan not found', null, 404);
      }
      
      await ptSessionPlanRepository.delete(req.params.id);
      
      // Log audit trail
      await logAudit({
        action: 'delete',
        entity: 'pt_session_plan',
        entity_id: req.params.id,
        flag_name: `delete PT session plan: ${existing.name}`,
        user_name: req.user?.name || 'system',
        user_email: req.user?.email || null,
        user_id: req.user?.id || null,
        request_body: { id: req.params.id },
        ip_address: getClientIp(req),
        user_agent: getUserAgent(req),
      });
      
      return success(res, 'PT session plan deleted', null);
    } catch (err) {
      return error(res, cleanPrismaError(err), null, 500);
    }
  },
};
