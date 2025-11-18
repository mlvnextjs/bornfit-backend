import { membershipPlanRepository } from './membershipPlan.repository.js';

export const membershipPlanController = {
  getAll: async (req, res) => {
    try {
      const { page = 1, limit = 10 } = req.query;
      const plans = await membershipPlanRepository.findAll();
      // Pagination manual
      const startIdx = (page - 1) * limit;
      const endIdx = startIdx + parseInt(limit);
      const paginated = plans.slice(startIdx, endIdx);
      res.json({
        page: parseInt(page),
        limit: parseInt(limit),
        total: plans.length,
        membershipPlans: paginated
      });
    } catch (err) {
      res.status(500).json({ message: err.message });
    }
  },
  getById: async (req, res) => {
    const plan = await membershipPlanRepository.findById(req.params.id);
    if (!plan) return res.status(404).json({ message: 'Membership plan not found' });
    res.json(plan);
  },
  create: async (req, res) => {
    try {
      const data = req.body;
      data.created_by = req.user?.name || null;
      data.updated_by = req.user?.name || null;
      const newPlan = await membershipPlanRepository.create(data);
      res.status(201).json(newPlan);
    } catch (err) {
      res.status(500).json({ message: err.message });
    }
  },
  update: async (req, res) => {
    try {
      const data = { ...req.body, updated_by: req.user?.name || null };
      const updated = await membershipPlanRepository.update(req.params.id, data);
      res.json(updated);
    } catch (err) {
      res.status(500).json({ message: err.message });
    }
  },
  delete: async (req, res) => {
    try {
      const existing = await membershipPlanRepository.findById(req.params.id);
      if (!existing) {
        return res.status(404).json({ message: 'MembershipPlan not found' });
      }
      // Soft delete: set is_deleted = true
      await membershipPlanRepository.update(req.params.id, { is_deleted: true });
      res.json({ message: 'MembershipPlan deleted (soft delete)' });
    } catch (err) {
      res.status(500).json({ message: err.message });
    }
  }
};
