import { membershipPlanRepository } from './membershipPlan.repository.js';
import { success, error, cleanPrismaError } from '../../utils/apiResponse.js';
import { logAudit, getClientIp, getUserAgent } from '../../utils/auditLogger.js';

export const membershipPlanController = {
  getAll: async (req, res) => {
    try {
      const { page = 1, limit = 10, search } = req.query;
      const plans = await membershipPlanRepository.findAll();
      
      // Filter by search (name, description)
      let filtered = plans;
      if (search && search.trim() !== '') {
        const searchLower = search.toLowerCase();
        filtered = plans.filter(p => 
          (p.name || '').toLowerCase().includes(searchLower) ||
          (p.description || '').toLowerCase().includes(searchLower) ||
          (p.duration_unit || '').toLowerCase().includes(searchLower)
        );
      }
      
      // Pagination manual
      const startIdx = (page - 1) * limit;
      const endIdx = startIdx + parseInt(limit);
      const paginated = filtered.slice(startIdx, endIdx);
      return success(res, 'Membership plans fetched successfully', {
        page: parseInt(page),
        limit: parseInt(limit),
        total: filtered.length,
        membershipPlans: paginated
      });
    } catch (err) {
      return error(res, cleanPrismaError(err), null, 500);
    }
  },
  getById: async (req, res) => {
    const plan = await membershipPlanRepository.findById(req.params.id);
    if (!plan) return error(res, 'Membership plan not found', null, 404);
    return success(res, 'Membership plan fetched successfully', plan);
  },
  create: async (req, res) => {
    try {
      const data = req.body;
      const auth_user_id = req.user?.id ? String(req.user?.id) : null;
      const nowUtc = new Date();
      const nowWib = new Date(nowUtc.getTime() + 7 * 60 * 60 * 1000);

      data.created_by = auth_user_id;
      data.updated_by = auth_user_id;
      data.created_at = nowWib;
      data.updated_at = nowWib;
      const newPlan = await membershipPlanRepository.create(data);
      
      // Log audit trail
      await logAudit({
        action: 'insert',
        entity: 'membership_plan',
        entity_id: newPlan.id,
        flag_name: `insert membership plan: ${newPlan.name}`,
        user_name: req.user?.name || 'system',
        user_email: req.user?.email || null,
        user_id: auth_user_id,
        request_body: req.body,
        ip_address: getClientIp(req),
        user_agent: getUserAgent(req),
      });
      
      return success(res, 'Membership plan created successfully', newPlan, 201);
    } catch (err) {
      return error(res, cleanPrismaError(err), null, 500);
    }
  },
  update: async (req, res) => {
    try {
      const existing = await membershipPlanRepository.findById(req.params.id);
      if (!existing) {
        return error(res, 'Membership plan not found', null, 404);
      }
      
      const auth_user_id = req.user?.id ? String(req.user?.id) : null;
      const nowUtc = new Date();
      const nowWib = new Date(nowUtc.getTime() + 7 * 60 * 60 * 1000);
      const data = { ...req.body, updated_by: auth_user_id, updated_at: nowWib };
      const updated = await membershipPlanRepository.update(req.params.id, data);
      
      // Log audit trail
      const changes = {
        before: existing,
        after: updated,
      };
      await logAudit({
        action: 'update',
        entity: 'membership_plan',
        entity_id: updated.id,
        flag_name: `update price/info membership plan: ${updated.name}`,
        user_name: req.user?.name || 'system',
        user_email: req.user?.email || null,
        user_id: auth_user_id,
        request_body: req.body,
        changes,
        ip_address: getClientIp(req),
        user_agent: getUserAgent(req),
      });
      
      return success(res, 'Membership plan updated successfully', updated);
    } catch (err) {
      return error(res, cleanPrismaError(err), null, 500);
    }
  },
  delete: async (req, res) => {
    try {
      const existing = await membershipPlanRepository.findById(req.params.id);
      if (!existing) {
        return error(res, 'MembershipPlan not found', null, 404);
      }
      
      // Soft delete: set is_deleted = true
      await membershipPlanRepository.update(req.params.id, { is_deleted: true });
      
      // Log audit trail
      await logAudit({
        action: 'delete',
        entity: 'membership_plan',
        entity_id: req.params.id,
        flag_name: `delete membership plan: ${existing.name}`,
        user_name: req.user?.name || 'system',
        user_email: req.user?.email || null,
        user_id: req.user?.id || null,
        request_body: { id: req.params.id, is_deleted: true },
        ip_address: getClientIp(req),
        user_agent: getUserAgent(req),
      });
      
      return success(res, 'MembershipPlan deleted (soft delete)', null);
    } catch (err) {
      return error(res, cleanPrismaError(err), null, 500);
    }
  }
};
