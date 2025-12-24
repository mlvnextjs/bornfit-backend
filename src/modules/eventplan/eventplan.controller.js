import { eventPlanRepository } from './eventplan.repository.js';
import { success, error, cleanPrismaError } from '../../utils/apiResponse.js';
import { logAudit, getClientIp, getUserAgent } from '../../utils/auditLogger.js';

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
			const auth_user_id = req.user?.id ? String(req.user?.id) : null;
			data.created_by = auth_user_id;
			data.updated_by = auth_user_id;

			const nowUtc = new Date();
      		const nowWib = new Date(nowUtc.getTime() + 7 * 60 * 60 * 1000);
			data.created_at = nowWib;
			data.updated_at = nowWib;

			const newPlan = await eventPlanRepository.create(data);		
			// Log audit trail
			await logAudit({
				action: 'insert',
				entity: 'event_plan',
				entity_id: newPlan.id,
				flag_name: `insert event plan: ${newPlan.name}`,
				user_name: req.user?.name || 'system',
				user_email: req.user?.email || null,
				user_id: auth_user_id,
				request_body: req.body,
				ip_address: getClientIp(req),
				user_agent: getUserAgent(req),
			});
			return success(res, 'Event plan created successfully', newPlan, 201);
		} catch (err) {
			return error(res, cleanPrismaError(err), null, 500);
		}
	},
	update: async (req, res) => {
		try {
			const existing = await eventPlanRepository.findById(req.params.id);
			if (!existing) {
				return error(res, 'Event plan not found', null, 404);
			}
			
			const user = req.user;
			const auth_user_id = req.user?.id ? String(req.user?.id) : null;
			const nowUtc = new Date();
      		const nowWib = new Date(nowUtc.getTime() + 7 * 60 * 60 * 1000);

			const data = { ...req.body, updated_by: auth_user_id, updated_at: nowWib };
			const updated = await eventPlanRepository.update(req.params.id, data);
			
			// Log audit trail
			const changes = {
				before: existing,
				after: updated,
			};
			await logAudit({
				action: 'update',
				entity: 'event_plan',
				entity_id: updated.id,
				flag_name: `update event plan: ${updated.name}`,
				user_name: req.user?.name || 'system',
				user_email: req.user?.email || null,
				user_id: auth_user_id,
				request_body: req.body,
				changes,
				ip_address: getClientIp(req),
				user_agent: getUserAgent(req),
			});
			
			return success(res, 'Event plan updated successfully', updated);
		} catch (err) {
			return error(res, cleanPrismaError(err), null, 500);
		}
	},
	delete: async (req, res) => {
		try {
			const existing = await eventPlanRepository.findById(req.params.id);
			if (!existing) {
				return error(res, 'Event plan not found', null, 404);
			}
			
			await eventPlanRepository.delete(req.params.id);
			
			// Log audit trail
			await logAudit({
				action: 'delete',
				entity: 'event_plan',
				entity_id: req.params.id,
				flag_name: `delete event plan: ${existing.name}`,
				user_name: req.user?.name || 'system',
				user_email: req.user?.email || null,
				user_id: req.user?.id || null,
				request_body: { id: req.params.id },
				ip_address: getClientIp(req),
				user_agent: getUserAgent(req),
			});
			
			return success(res, 'Event plan deleted', null);
		} catch (err) {
			return error(res, cleanPrismaError(err), null, 500);
		}
	},
};
