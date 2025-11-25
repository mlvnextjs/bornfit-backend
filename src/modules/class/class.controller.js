import { classRepository } from './class.repository.js';
import { success, error, cleanPrismaError } from '../../utils/apiResponse.js';

export const classController = {
	getAll: async (req, res) => {
		try {
			const page = parseInt(req.query.page) || 1;
			const limit = parseInt(req.query.limit) || 10;
			const search = req.query.search;
			let result;
			if (search) {
				result = await classRepository.findBySearchPaginated(search, { page, limit });
			} else {
				result = await classRepository.findAllPaginated({ page, limit });
			}
			return success(res, 'Classes paginated fetched', result);
		} catch (err) {
			return error(res, cleanPrismaError(err), null, 500);
		}
	},
	getAllPaginated: async (req, res) => {
		try {
			const page = parseInt(req.query.page) || 1;
			const limit = parseInt(req.query.limit) || 10;
			const result = await classRepository.findAllPaginated({ page, limit });
			return success(res, 'Classes paginated fetched', result);
		} catch (err) {
			return error(res, cleanPrismaError(err), null, 500);
		}
	},
	getById: async (req, res) => {
		try {
			const kelas = await classRepository.findById(req.params.id);
			if (!kelas) return error(res, 'Class not found', null, 404);
			return success(res, 'Class fetched', kelas);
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
			const newClass = await classRepository.create(data);
			return success(res, 'Class created successfully', newClass, 201);
		} catch (err) {
			return error(res, cleanPrismaError(err), null, 500);
		}
	},
	update: async (req, res) => {
		try {
			const user = req.user;
			const data = { ...req.body, updated_by: user?.name || null };
			// Hitung end_date otomatis jika start_date diubah dan ada event_plan
			if (data.start_time && data.event_plan_id) {
				const eventPlan = await import('../eventplan/eventplan.repository.js').then(mod => mod.eventPlanRepository.findById(data.event_plan_id));
				if (eventPlan && eventPlan.minutes_per_session) {
					const startDate = new Date(data.start_time);
					const endDate = new Date(startDate.getTime() + eventPlan.minutes_per_session * 60000);
					data.end_time = endDate;
				}
			}
			const updated = await classRepository.update(req.params.id, data);
			return success(res, 'Class updated successfully', updated);
		} catch (err) {
			return error(res, cleanPrismaError(err), null, 500);
		}
	},
	delete: async (req, res) => {
		try {
			await classRepository.delete(req.params.id);
			return success(res, 'Class deleted', null);
		} catch (err) {
			return error(res, cleanPrismaError(err), null, 500);
		}
	},
};
