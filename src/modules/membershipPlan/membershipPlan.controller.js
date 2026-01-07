import { membershipPlanRepository } from './membershipPlan.repository.js';
import { success, error, cleanPrismaError } from '../../utils/apiResponse.js';
import { logAudit, getClientIp, getUserAgent, logSuccess, logError } from '../../utils/auditLogger.js';
import { logAndRespond } from '../../utils/logAndRespond.js';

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

      return await logAndRespond({
        res,
        success: true,
        message: 'Membership plans fetched successfully',
        data: {
          page: parseInt(page),
          limit: parseInt(limit),
          total: filtered.length,
          membershipPlans: paginated
        },
        logParams: {
          action: 'fetch',
          entity: 'membership_plan',
          flag_name: 'fetch membership plans successfully',
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id || null,
          request_body: req.query,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: 'Fetched membership plans successfully',
          response_data: { page: parseInt(page), limit: parseInt(limit), total: filtered.length, membershipPlans: paginated }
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
          entity: 'membership_plan',
          flag_name: 'fetch membership plans failed - exception occurred',
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id || null,
          request_body: req.query,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `Failed to fetch membership plans: ${err}`,
          error_code: '500',
          error_stack: err.stack,
        },
        statusCode: 500
      });
    }
  },
  getById: async (req, res) => {
    const plan = await membershipPlanRepository.findById(req.params.id);
    if (!plan) {
      return await logAndRespond({
        res,
        success: false,
        message: 'Membership plan not found',
        data: null,
        logParams: {
          action: 'fetch',
          entity: 'membership_plan',
          entity_id: req.params.id,
          flag_name: 'fetch membership plan failed - not found',
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id || null,
          request_body: { id: req.params.id },
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `Membership plan ID ${req.params.id} not found`,
          error_code: '404',
        },
        statusCode: 404
      });
    }

    return await logAndRespond({
      res,
      success: true,
      message: 'Membership plan fetched successfully',
      data: plan,
      logParams: {
        action: 'fetch',
        entity: 'membership_plan',
        entity_id: req.params.id,
        flag_name: 'fetch membership plan successfully',
        user_name: req.user?.name || 'system',
        user_email: req.user?.email || null,
        user_id: req.user?.id || null,
        request_body: { id: req.params.id },
        ip_address: getClientIp(req),
        user_agent: getUserAgent(req),
        message: `Membership plan ID ${req.params.id} fetched successfully`,
        response_data: plan
      },
      statusCode: 200
    });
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
      
      return await logAndRespond({
        res,
        success: true,
        message: 'Membership plan created successfully',
        data: newPlan,
        logParams: {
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
          message: `Membership plan ${newPlan.name} created successfully`,
          response_data: newPlan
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
          entity: 'membership_plan',
          flag_name: 'insert data membership plan failed - exception occurred',
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id || null,
          request_body: req.body,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `Failed to create membership plan: ${err}`,
          error_code: '500',
          error_stack: err.stack,
        },
        statusCode: 500
      });
    }
  },
  update: async (req, res) => {
    try {
      const existing = await membershipPlanRepository.findById(req.params.id);
      if (!existing) {
        return await logAndRespond({
          res,
          success: false,
          message: 'Membership plan not found',
          data: null,
          logParams: {
            action: 'update',
            entity: 'membership_plan',
            entity_id: req.params.id,
            flag_name: 'update membership plan failed - not found',
            user_name: req.user?.name || 'system',
            user_email: req.user?.email || null,
            user_id: req.user?.id || null,
            request_body: req.body,
            ip_address: getClientIp(req),
            user_agent: getUserAgent(req),
            message: `Membership plan ID ${req.params.id} not found`,
            error_code: '404',
          },
          statusCode: 404
        });
      }
      
      const auth_user_id = req.user?.id ? String(req.user?.id) : null;
      const nowUtc = new Date();
      const nowWib = new Date(nowUtc.getTime() + 7 * 60 * 60 * 1000);
      const data = { ...req.body, updated_by: auth_user_id, updated_at: nowWib };
      const updated = await membershipPlanRepository.update(req.params.id, data);
      
      const changes = {
        before: existing,
        after: updated,
      };

      return await logAndRespond({
        res,
        success: true,
        message: 'Membership plan updated successfully',
        data: updated,
        logParams: {
          action: 'update',
          entity: 'membership_plan',
          entity_id: updated.id,
          flag_name: `update membership plan: ${updated.name}`,
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: auth_user_id,
          request_body: req.body,
          changes,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `Membership plan ${updated.name} updated successfully`,
          response_data: updated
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
          entity: 'membership_plan',
          flag_name: 'update data membership plan failed - exception occurred',
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id || null,
          request_body: req.body,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `Failed to update membership plan ID ${req.params.id}: ${err}`,
          error_code: '500',
          error_stack: err.stack,
        },
        statusCode: 500
      });
    }
  },
  delete: async (req, res) => {
    try {
      const existing = await membershipPlanRepository.findById(req.params.id);
      if (!existing) {
        return await logAndRespond({
          res,
          success: false,
          message: 'MembershipPlan not found',
          data: null,
          logParams: {
            action: 'delete',
            entity: 'membership_plan',
            flag_name: 'delete data membership plan failed - not found',
            user_name: req.user?.name || 'system',
            user_email: req.user?.email || null,
            user_id: req.user?.id || null,
            request_body: { id: req.params.id },
            ip_address: getClientIp(req),
            user_agent: getUserAgent(req),
            message: `Failed to delete membership plan ID ${req.params.id}: not found`,
            error_code: '404',
          },
          statusCode: 404
        });
      }
      
      await membershipPlanRepository.softDelete(req.params.id, req.user?.id || 'system');
      
      return await logAndRespond({
        res,
        success: true,
        message: 'MembershipPlan deleted (soft delete)',
        data: null,
        logParams: {
          action: 'delete',
          entity: 'membership_plan',
          entity_id: req.params.id,
          flag_name: `delete membership plan: ${existing.name}`,
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id || null,
          request_body: { id: req.params.id, deleted_at: new Date(), deleted_by: req.user?.id ? String(req.user?.id) : 'system' },
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `Membership plan ${existing.name} soft deleted successfully`,
          response_data: { id: req.params.id, deleted_at: new Date() }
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
          entity: 'membership_plan',
          flag_name: 'delete data membership plan failed - exception occurred',
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id || null,
          request_body: { id: req.params.id },
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `Failed to delete membership plan ID ${req.params.id}: ${err}`,
          error_code: '500',
          error_stack: err.stack,
        },
        statusCode: 500
      });
    }
  }
};
