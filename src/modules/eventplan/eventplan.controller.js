import { eventPlanRepository } from './eventplan.repository.js';

export const eventPlanController = {
	getAll: async (req, res) => {
		const search = req.query.search;
		let plans;
		if (search) {
			plans = await eventPlanRepository.findBySearch(search);
		} else {
			plans = await eventPlanRepository.findAll();
		}
		res.json(plans);
	},
	getAllPaginated: async (req, res) => {
		const page = parseInt(req.query.page) || 1;
		const limit = parseInt(req.query.limit) || 10;
		const result = await eventPlanRepository.findAllPaginated({ page, limit });
		res.json(result);
	},
	getById: async (req, res) => {
		const plan = await eventPlanRepository.findById(req.params.id);
		if (!plan) return res.status(404).json({ message: 'Event plan not found' });
		res.json(plan);
	},
	create: async (req, res) => {
		try {
			const data = req.body;
			const user = req.user;
			data.created_by = user?.name || null;
			data.updated_by = user?.name || null;
			const newPlan = await eventPlanRepository.create(data);
			res.status(201).json(newPlan);
		} catch (err) {
			res.status(500).json({ message: err.message });
		}
	},
	update: async (req, res) => {
		try {
			const user = req.user;
			const data = { ...req.body, updated_by: user?.name || null };
			const updated = await eventPlanRepository.update(req.params.id, data);
			res.json(updated);
		} catch (err) {
			res.status(500).json({ message: err.message });
		}
	},
	delete: async (req, res) => {
		try {
			await eventPlanRepository.delete(req.params.id);
			res.json({ message: 'Event plan deleted' });
		} catch (err) {
			res.status(500).json({ message: err.message });
		}
	},
};
