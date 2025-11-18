import { membershipPlanScheduleRepository } from './membershipPlanSchedule.repository.js';

export const membershipPlanScheduleController = {
  getAll: async (req, res) => {
    try {
      const { page = 1, limit = 10 } = req.query;
      const schedules = await membershipPlanScheduleRepository.findAll();
      // Pagination manual
      const startIdx = (page - 1) * limit;
      const endIdx = startIdx + parseInt(limit);
      const paginated = schedules.slice(startIdx, endIdx);
      res.json({
        page: parseInt(page),
        limit: parseInt(limit),
        total: schedules.length,
        membershipPlanSchedules: paginated
      });
    } catch (err) {
      res.status(500).json({ message: err.message });
    }
  },
  getById: async (req, res) => {
    const schedule = await membershipPlanScheduleRepository.findById(req.params.id);
    if (!schedule) return res.status(404).json({ message: 'Membership plan schedule not found' });
    res.json(schedule);
  },
  create: async (req, res) => {
    try {
      const data = req.body;
      data.created_by = req.user?.name || null;
      data.updated_by = req.user?.name || null;
      const newSchedule = await membershipPlanScheduleRepository.create(data);
      res.status(201).json(newSchedule);
    } catch (err) {
      res.status(500).json({ message: err.message });
    }
  },
  update: async (req, res) => {
    try {
      const data = { ...req.body, updated_by: req.user?.name || null };
      const updated = await membershipPlanScheduleRepository.update(req.params.id, data);
      res.json(updated);
    } catch (err) {
      res.status(500).json({ message: err.message });
    }
  },
  delete: async (req, res) => {
    try {
      await membershipPlanScheduleRepository.delete(req.params.id);
      res.json({ message: 'Membership plan schedule deleted' });
    } catch (err) {
      res.status(500).json({ message: err.message });
    }
  }
};
