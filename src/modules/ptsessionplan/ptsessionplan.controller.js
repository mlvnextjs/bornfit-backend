import { ptSessionPlanRepository } from './ptsessionplan.repository.js';

export const ptSessionPlanController = {
  getAll: async (req, res) => {
      const search = req.query.search;
      let plans;
      if (search) {
        plans = await ptSessionPlanRepository.findBySearch(search);
      } else {
        plans = await ptSessionPlanRepository.findAll();
      }
      res.json(plans);
  },
  getAllPaginated: async (req, res) => {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const result = await ptSessionPlanRepository.findAllPaginated({ page, limit });
    res.json(result);
  },
  getById: async (req, res) => {
    const plan = await ptSessionPlanRepository.findById(req.params.id);
    if (!plan) return res.status(404).json({ message: 'Plan not found' });
    res.json(plan);
  },
  create: async (req, res) => {
    try {
        const data = req.body;
        if (!data.minutes_per_session) data.minutes_per_session = 60;
        const user = req.user;
        data.created_by = user?.name || null;
        data.updated_by = user?.name || null;
        const newPlan = await ptSessionPlanRepository.create(data);
        res.status(201).json(newPlan);
    } catch (err) {
      res.status(500).json({ message: err.message });
    }
  },
  update: async (req, res) => {
    try {
        const user = req.user;
        const data = { ...req.body, updated_by: user?.name || null };
        const updated = await ptSessionPlanRepository.update(req.params.id, data);
        res.json(updated);
    } catch (err) {
      res.status(500).json({ message: err.message });
    }
  },
  delete: async (req, res) => {
    try {
      await ptSessionPlanRepository.delete(req.params.id);
      res.json({ message: 'Plan deleted' });
    } catch (err) {
      res.status(500).json({ message: err.message });
    }
  },
};
