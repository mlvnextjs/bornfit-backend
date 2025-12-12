import { eventPlanRepository } from './eventplan.repository.js';
import { success, error, cleanPrismaError } from '../../utils/apiResponse.js';

export const eventPlanController = {
	getAll: async (req, res) => {
		try {
			const page = parseInt(req.query.page) || 1;
			const limit = parseInt(req.query.limit) || 10;
			const search = req.query.search;
			const is_active = req.query.is_active;
			let result;
			result = await eventPlanRepository.findAllPaginated({ page, limit, search, is_active });
			return success(res, 'Event plans paginated fetched', result);
		} catch (err) {
			return error(res, cleanPrismaError(err), null, 500);
		}
	},
	getAllPaginated: async (req, res) => {
		try {
			const page = parseInt(req.query.page) || 1;
			const limit = parseInt(req.query.limit) || 10;
			const search = req.query.search;
			const is_active = req.query.is_active;
			let result;
			result = await eventPlanRepository.findAllPaginated({ page, limit, search, is_active });
			return success(res, 'Event plans paginated fetched', result);
		} catch (err) {
			return error(res, cleanPrismaError(err), null, 500);
		}
	},
	getById: async (req, res) => {
		try {
			const plan = await eventPlanRepository.findById(req.params.id);
			if (!plan) return error(res, 'Event plan not found', null, 404);
			return success(res, 'Event plan fetched', plan);
		} catch (err) {
			return error(res, cleanPrismaError(err), null, 500);
		}
	},
	create: async (req, res) => {
		try {
			const data = req.body;
			const user = req.user;
			data.created_by = user?.name || null;
			data.updated_by = user?.name || null;
			const newPlan = await eventPlanRepository.create(data);
			return success(res, 'Event plan created successfully', newPlan, 201);
		} catch (err) {
			return error(res, cleanPrismaError(err), null, 500);
		}
	},
	update: async (req, res) => {
		try {
			const user = req.user;
			const data = { ...req.body, updated_by: user?.name || null };
			const updated = await eventPlanRepository.update(req.params.id, data);
			return success(res, 'Event plan updated successfully', updated);
		} catch (err) {
			return error(res, cleanPrismaError(err), null, 500);
		}
	},
	delete: async (req, res) => {
		try {
			await eventPlanRepository.delete(req.params.id);
			return success(res, 'Event plan deleted', null);
		} catch (err) {
			return error(res, cleanPrismaError(err), null, 500);
		}
	},
};
