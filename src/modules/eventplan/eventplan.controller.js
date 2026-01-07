import { eventPlanRepository } from './eventplan.repository.js';
import { cleanPrismaError } from '../../utils/apiResponse.js';
import { getClientIp, getUserAgent, logSuccess, logError } from '../../utils/auditLogger.js';
import { logAndRespond } from '../../utils/logAndRespond.js';

export const eventPlanController = {
	getAll: async (req, res) => {
		try {
			const page = parseInt(req.query.page) || 1;
			const limit = parseInt(req.query.limit) || 10;
			const search = req.query.search;
			const is_active = req.query.is_active;
			let result;
			result = await eventPlanRepository.findAllPaginated({ page, limit, search, is_active });

			return await logAndRespond({
				res,
				success: true,
				message: 'Event plans paginated fetched',
				data: result,
				logParams: {
					action: 'fetch',
					entity: 'event_plan',
					entity_id: null,
					flag_name: `view event plans paginated`,
					user_name: req.user?.name || 'system',
					user_email: req.user?.email || null,
					user_id: req.user?.id ? String(req.user?.id) : null,
					request_body: req.query,
					ip_address: getClientIp(req),
					user_agent: getUserAgent(req),
					message: `Fetched ${result.plans.length} of ${result.total} event plans`,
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
					entity: 'event_plan',
					entity_id: null,
					flag_name: `view event plans paginated`,
					user_name: req.user?.name || 'system',
					user_email: req.user?.email || null,
					user_id: req.user?.id ? String(req.user?.id) : null,
					request_body: req.query,
					ip_address: getClientIp(req),
					user_agent: getUserAgent(req),
					message: `Error fetching event plans paginated: ${cleanPrismaError(err)}`,
				},
				statusCode: 500
			});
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
			
			return await logAndRespond({
				res,
				success: true,
				message: 'Event plans paginated fetched',
				data: result,
				logParams: {
					action: 'fetch',
					entity: 'event_plan',
					entity_id: null,
					flag_name: `view event plans paginated`,
					user_name: req.user?.name || 'system',
					user_email: req.user?.email || null,
					user_id: req.user?.id ? String(req.user?.id) : null,
					request_body: req.query,
					ip_address: getClientIp(req),
					user_agent: getUserAgent(req),
					message: `Fetched ${result.plans.length} of ${result.total} event plans`,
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
					entity: 'event_plan',
					entity_id: null,
					flag_name: `view event plans paginated`,
					user_name: req.user?.name || 'system',
					user_email: req.user?.email || null,
					user_id: req.user?.id ? String(req.user?.id) : null,
					request_body: req.query,
					ip_address: getClientIp(req),
					user_agent: getUserAgent(req),
					message: `Error fetching event plans paginated: ${cleanPrismaError(err)}`,
				},
				statusCode: 500
			});
		}
	},
	getById: async (req, res) => {
		try {
			const plan = await eventPlanRepository.findById(req.params.id);
			if (!plan) {
				return await logAndRespond({
					res,
					success: false,
					message: 'Event plan not found',
					data: null,
					logParams: {
						action: 'fetch',
						entity: 'event_plan',
						entity_id: req.params.id,
						flag_name: `view event plan detail`,
						user_name: req.user?.name || 'system',
						user_email: req.user?.email || null,
						user_id: req.user?.id ? String(req.user?.id) : null,
						request_body: req.params,
						ip_address: getClientIp(req),
						user_agent: getUserAgent(req),
						message: `Event plan not found`,
					},
					statusCode: 404
				});
			}

			return await logAndRespond({
				res,
				success: true,
				message: 'Event plan fetched',
				data: plan,
				logParams: {
					action: 'fetch',
					entity: 'event_plan',
					entity_id: req.params.id,
					flag_name: `view event plan detail`,
					user_name: req.user?.name || 'system',
					user_email: req.user?.email || null,
					user_id: req.user?.id ? String(req.user?.id) : null,
					request_body: req.params,
					ip_address: getClientIp(req),
					user_agent: getUserAgent(req),
					message: `Event plan fetched`,
					response_data: plan,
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
					entity: 'event_plan',
					entity_id: req.params.id,
					flag_name: `view event plan detail`,
					user_name: req.user?.name || 'system',
					user_email: req.user?.email || null,
					user_id: req.user?.id ? String(req.user?.id) : null,
					request_body: req.params,
					ip_address: getClientIp(req),
					user_agent: getUserAgent(req),
					message: `Error fetching event plan: ${cleanPrismaError(err)}`,
				},
				statusCode: 500
			});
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
			return await logAndRespond({
				res,
				success: true,
				message: 'Event plan created successfully',
				data: newPlan,
				logParams: {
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
					message: `Event plan created successfully`,
					response_data: newPlan,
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
					entity: 'event_plan',
					entity_id: null,
					flag_name: `insert event plan`,
					user_name: req.user?.name || 'system',
					user_email: req.user?.email || null,
					user_id: req.user?.id ? String(req.user?.id) : null,
					request_body: req.body,
					ip_address: getClientIp(req),
					user_agent: getUserAgent(req),
					message: `Error creating event plan: ${cleanPrismaError(err)}`,
				},
				statusCode: 500
			});
		}
	},
	update: async (req, res) => {
		try {
			const existing = await eventPlanRepository.findById(req.params.id);
			if (!existing) {
				return await logAndRespond({
					res,
					success: false,
					message: 'Event plan not found',
					data: null,
					logParams: {
						action: 'update',
						entity: 'event_plan',
						entity_id: req.params.id,
						flag_name: `update event plan`,
						user_name: req.user?.name || 'system',
						user_email: req.user?.email || null,
						user_id: req.user?.id ? String(req.user?.id) : null,
						request_body: req.body,
						ip_address: getClientIp(req),
						user_agent: getUserAgent(req),
						message: `Event plan not found`,
					},
					statusCode: 404
				});
			}
			
			const user = req.user;
			const auth_user_id = req.user?.id ? String(req.user?.id) : null;
			const nowUtc = new Date();
      		const nowWib = new Date(nowUtc.getTime() + 7 * 60 * 60 * 1000);

			const data = { ...req.body, updated_by: auth_user_id, updated_at: nowWib };
			const updated = await eventPlanRepository.update(req.params.id, data);
			
			const changes = {
				before: existing,
				after: updated,
			};
			return await logAndRespond({
				res,
				success: true,
				message: 'Event plan updated successfully',
				data: updated,
				logParams: {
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
					message: `Event plan updated successfully`,
					response_data: updated,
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
					entity: 'event_plan',
					entity_id: req.params.id,
					flag_name: `update event plan`,
					user_name: req.user?.name || 'system',
					user_email: req.user?.email || null,
					user_id: req.user?.id ? String(req.user?.id) : null,
					request_body: req.body,
					ip_address: getClientIp(req),
					user_agent: getUserAgent(req),
					message: `Error updating event plan: ${cleanPrismaError(err)}`,
				},
				statusCode: 500
			});
		}
	},
	delete: async (req, res) => {
		try {
			const existing = await eventPlanRepository.findById(req.params.id);
			if (!existing) {
				return await logAndRespond({
					res,
					success: false,
					message: 'Event plan not found',
					data: null,
					logParams: {
						action: 'delete',
						entity: 'event_plan',
						entity_id: req.params.id,
						flag_name: `delete event plan`,
						user_name: req.user?.name || 'system',
						user_email: req.user?.email || null,
						user_id: req.user?.id ? String(req.user?.id) : null,
						request_body: { id: req.params.id },
						ip_address: getClientIp(req),
						user_agent: getUserAgent(req),
						message: `Event plan not found`,
					},
					statusCode: 404
				});
			}
			
			await eventPlanRepository.softDelete(req.params.id, req.user?.id || 'system');
			
			return await logAndRespond({
				res,
				success: true,
				message: 'Event plan deleted',
				data: null,
				logParams: {
					action: 'delete',
					entity: 'event_plan',
					entity_id: req.params.id,
					flag_name: `delete event plan: ${existing.name}`,
					user_name: req.user?.name || 'system',
					user_email: req.user?.email || null,
					user_id: req.user?.id || null,
					request_body: { id: req.params.id, deleted_at: new Date(), deleted_by: req.user?.id ? String(req.user?.id) : 'system' },
					ip_address: getClientIp(req),
					user_agent: getUserAgent(req),
					message: `Event plan ${existing.name} soft deleted successfully`,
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
					entity: 'event_plan',
					entity_id: req.params.id,
					flag_name: `delete event plan`,
					user_name: req.user?.name || 'system',
					user_email: req.user?.email || null,
					user_id: req.user?.id ? String(req.user?.id) : null,
					request_body: { id: req.params.id },
					ip_address: getClientIp(req),
					user_agent: getUserAgent(req),
					message: `Error deleting event plan: ${cleanPrismaError(err)}`,
				},
				statusCode: 500
			});
		}
	},
};
