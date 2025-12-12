import { membershipPlanRepository } from './membershipPlan.repository.js';
import { success, error, cleanPrismaError } from '../../utils/apiResponse.js';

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
      data.created_by = req.user?.name || null;
      data.updated_by = req.user?.name || null;
      const newPlan = await membershipPlanRepository.create(data);
      return success(res, 'Membership plan created successfully', newPlan, 201);
    } catch (err) {
      return error(res, cleanPrismaError(err), null, 500);
    }
  },
  update: async (req, res) => {
    try {
      const data = { ...req.body, updated_by: req.user?.name || null };
      const updated = await membershipPlanRepository.update(req.params.id, data);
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
      return success(res, 'MembershipPlan deleted (soft delete)', null);
    } catch (err) {
      return error(res, cleanPrismaError(err), null, 500);
    }
  }
};
