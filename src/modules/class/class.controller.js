import { classRepository } from './class.repository.js';
import { success, error, cleanPrismaError } from '../../utils/apiResponse.js';
import { add7HoursToISO, formatTanggalWaktu } from '../../utils/format.js';
import { logAudit, getClientIp, getUserAgent } from '../../utils/auditLogger.js';

export const classController = {
	getAll: async (req, res) => {
		try {
			const page = parseInt(req.query.page) || 1;
			const limit = parseInt(req.query.limit) || 10;
			const search = req.query.search;
			const scheduleType = req.query.scheduleType || 'all';
			const startDate = req.query.start_date;
			const endDate = req.query.end_date;
			const today = req.query.today === 'true';
			
			let result;
			if (search) {
				result = await classRepository.findBySearchPaginated(search, { page, limit, scheduleType, startDate, endDate, today });
			} else {
				result = await classRepository.findAllPaginated({ page, limit, scheduleType, startDate, endDate, today });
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
			const scheduleType = req.query.scheduleType || 'all';
			const search = req.query.search;
			const startDate = req.query.start_date;
			const endDate = req.query.end_date;
			const today = req.query.today === 'true';

			const ORDERABLE_FIELDS = ['start_time', 'created_at'];
			const orderByField = ORDERABLE_FIELDS.includes(req.query.orderBy)
			? req.query.orderBy
			: 'created_at';
			const orderDir = req.query.orderDir === 'asc' ? 'asc' : 'desc';
			const orderBy = { [orderByField]: orderDir };
			
			let result;
			if (search) {
				result = await classRepository.findBySearchPaginated(search, { page, limit, scheduleType, startDate, endDate, today });
			} else {
				result = await classRepository.findAllPaginated({ page, limit, scheduleType, startDate, endDate, today, orderBy });
			}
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
			const auth_user_id = req.user?.id ? String(req.user?.id) : null;
			const nowUtc = new Date();
			const nowWib = new Date(nowUtc.getTime() + 7 * 60 * 60 * 1000);

			data.created_by = auth_user_id;
			data.updated_by = auth_user_id;
			data.created_at = nowWib;
			data.updated_at = nowWib;
			
			let planName = '';
			let ptName = '';
			let minutes_per_session = 0;
			
			if (data.event_plan_id) {
				const plan = await import('../eventplan/eventplan.repository.js').then(mod => mod.eventPlanRepository.findById(data.event_plan_id));
				planName = plan?.name || '';
				minutes_per_session = plan?.minutes_per_session || 0;
			}
			
			if (data.instructor_id) {
				const pt = await import('../user/user.repository.js').then(mod => mod.userRepository.findById(data.instructor_id));
				ptName = pt?.name || '';
			}

			// Handle recurring vs single class
			if (data.is_recurring) {
				// For recurring: validate required fields
				if (!data.recurrence_days || !data.recurrence_start_time || !data.recurrence_end_time || !data.valid_from || !data.valid_until) {
					return error(res, 'Recurring class requires: recurrence_days, recurrence_start_time, recurrence_end_time, valid_from, valid_until', null, 400);
				}
				
				// Convert dates
				data.valid_from = new Date(data.valid_from);
				data.valid_until = new Date(data.valid_until);
				data.class_date = new Date(data.valid_from);

				// Name for recurring class
				data.name = `${planName} - ${ptName} (Recurring)`;
			} else {
				// Single class: calculate end_time
				if (data.start_time && minutes_per_session > 0) {
					const startDate = new Date(data.start_time);
					data.end_time = new Date(startDate.getTime() + minutes_per_session * 60000);
				}

				const minus7Hours = (date) => new Date(date.getTime() - 7 * 60 * 60 * 1000);
				const start_time_minus7 = minus7Hours(new Date(data.start_time));
				const end_time_minus7 = minus7Hours(new Date(data.end_time));
			
				data.start_time = add7HoursToISO(data.start_time);
				data.end_time = add7HoursToISO(data.end_time);
				data.class_date = add7HoursToISO(data.class_date);
				
				data.name = `${planName} - ${ptName} (${formatTanggalWaktu(start_time_minus7)} - ${formatTanggalWaktu(end_time_minus7)})`;
			}

			const createData = {
				...data,
				total_manual_checkin: data.total_manual_checkin ?? 0,
			};
			
			const newClass = await classRepository.create(createData);
			
			// Log audit trail
			await logAudit({
				action: 'insert',
				entity: 'class',
				entity_id: newClass.id,
				flag_name: `create class: ${newClass.name}`,
				user_name: req.user?.name || 'system',
				user_email: req.user?.email || null,
				user_id: auth_user_id,
				request_body: req.body,
				ip_address: getClientIp(req),
				user_agent: getUserAgent(req),
			});
			
			return success(res, 'Class created successfully', newClass, 201);
		} catch (err) {
			return error(res, cleanPrismaError(err), null, 500);
		}
	},
	update: async (req, res) => {
		try {
			const existing = await classRepository.findById(req.params.id);
			if (!existing) {
				return error(res, 'Class not found', null, 404);
			}
			
			const user = req.user;
			const auth_user_id = req.user?.id ? String(req.user?.id) : null;
			const nowUtc = new Date();
			const nowWib = new Date(nowUtc.getTime() + 7 * 60 * 60 * 1000);
			const data = { ...req.body, updated_by: auth_user_id, updated_at: nowWib };
			
			let planName = '';
			let ptName = '';
			let minutes_per_session = 0;
			
			if (data.event_plan_id) {
				const plan = await import('../eventplan/eventplan.repository.js').then(mod => mod.eventPlanRepository.findById(data.event_plan_id));
				planName = plan?.name || '';
				minutes_per_session = plan?.minutes_per_session || 0;
			}
			
			if (data.instructor_id) {
				const pt = await import('../user/user.repository.js').then(mod => mod.userRepository.findById(data.instructor_id));
				ptName = pt?.name || '';
			}

			// Handle recurring vs single class
			if (data.is_recurring) {
				// For recurring: validate required fields
				if (!data.recurrence_days || !data.recurrence_start_time || !data.recurrence_end_time || !data.valid_from || !data.valid_until) {
					return error(res, 'Recurring class requires: recurrence_days, recurrence_start_time, recurrence_end_time, valid_from, valid_until', null, 400);
				}
				
				// Convert dates
				data.valid_from = new Date(data.valid_from);
				data.valid_until = new Date(data.valid_until);
				data.class_date = new Date(data.valid_from);
				
				// Name for recurring class
				data.name = `${planName} - ${ptName} (Recurring)`;
			} else {
				// Single class: calculate end_time
				if (data.start_time && minutes_per_session > 0) {
					const startDate = new Date(data.start_time);
					data.end_time = new Date(startDate.getTime() + minutes_per_session * 60000);
				}

				const minus7Hours = (date) => new Date(date.getTime() - 7 * 60 * 60 * 1000);
				const start_time_minus7 = minus7Hours(new Date(data.start_time));
				const end_time_minus7 = minus7Hours(new Date(data.end_time));
				data.name = `${planName} - ${ptName} (${formatTanggalWaktu(start_time_minus7)} - ${formatTanggalWaktu(end_time_minus7)})`;
			}
			
			const updated = await classRepository.update(req.params.id, data);
			
			// Log audit trail
			const changes = {
				before: existing,
				after: updated,
			};
			await logAudit({
				action: 'update',
				entity: 'class',
				entity_id: updated.id,
				flag_name: `update class: ${updated.name}`,
				user_name: req.user?.name || 'system',
				user_email: req.user?.email || null,
				user_id: req.user?.id || null,
				request_body: req.body,
				changes,
				ip_address: getClientIp(req),
				user_agent: getUserAgent(req),
			});
			
			return success(res, 'Class updated successfully', updated);
		} catch (err) {
			return error(res, cleanPrismaError(err), null, 500);
		}
	},
	delete: async (req, res) => {
		try {
			const existing = await classRepository.findById(req.params.id);
			if (!existing) {
				return error(res, 'Class not found', null, 404);
			}
			
			await classRepository.delete(req.params.id);
			
			// Log audit trail
			await logAudit({
				action: 'delete',
				entity: 'class',
				entity_id: req.params.id,
				flag_name: `delete class: ${existing.name}`,
				user_name: req.user?.name || 'system',
				user_email: req.user?.email || null,
				user_id: req.user?.id || null,
				request_body: { id: req.params.id },
				ip_address: getClientIp(req),
				user_agent: getUserAgent(req),
			});
			
			return success(res, 'Class deleted', null);
		} catch (err) {
			return error(res, cleanPrismaError(err), null, 500);
		}
	},

	/**
	 * Get classes by date range (for schedule view)
	 */
	getByDateRange: async (req, res) => {
		try {
			const { start_date, end_date } = req.query;
			
			if (!start_date || !end_date) {
				return error(res, 'start_date and end_date are required', null, 400);
			}
			
			const filters = {
				instructor_id: req.query.instructor_id,
				class_type: req.query.class_type,
				event_plan_id: req.query.event_plan_id,
			};
			
			const classes = await classRepository.findByDateRange(start_date, end_date, filters);
			
			return success(res, 'Classes fetched by date range', classes);
		} catch (err) {
			return error(res, cleanPrismaError(err), null, 500);
		}
	},

	/**
	 * Get class by ID with detailed info (for detail page)
	 */
	getByIdWithDetails: async (req, res) => {
		try {
			const kelas = await classRepository.findByIdWithDetails(req.params.id);
			
			if (!kelas) {
				return error(res, 'Class not found', null, 404);
			}
			
			return success(res, 'Class details fetched', kelas);
		} catch (err) {
			return error(res, cleanPrismaError(err), null, 500);
		}
	},
	getAllExcludeRecurringParent: async (req, res) => {
		try {
			const page = parseInt(req.query.page) || 1;
			const limit = parseInt(req.query.limit) || 10;
			const search = req.query.search;
			const scheduleType = req.query.scheduleType || 'all';
			const startDate = req.query.start_date;
			const endDate = req.query.end_date;
			const today = req.query.today === 'true';
			
			let result;
			if (search) {
				result = await classRepository.findBySearchPaginatedExcludeRecurringParent(search, { page, limit, scheduleType, startDate, endDate, today });
			} else {
				result = await classRepository.findAllPaginatedExcludeRecurringParent({ page, limit, scheduleType, startDate, endDate, today });
			}
			return success(res, 'Classes paginated fetched', result);
		} catch (err) {
			return error(res, cleanPrismaError(err), null, 500);
		}
	},
};
