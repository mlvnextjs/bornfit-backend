import { classRepository } from './class.repository.js';
import { success, error, cleanPrismaError } from '../../utils/apiResponse.js';
import { add7HoursToISO, formatTanggalWaktu } from '../../utils/format.js';
import { logAudit, getClientIp, getUserAgent } from '../../utils/auditLogger.js';
import { logAndRespond } from '../../utils/logAndRespond.js';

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
			return await logAndRespond({
				res,
				success: true,
				message: 'Classes paginated fetched',
				data: result,
				logParams: {
					action: 'fetch',
					entity: 'class',
					entity_id: null,
					flag_name: `fetched classes paginated`,
					user_name: req.user?.name || 'system',
					user_email: req.user?.email || null,
					user_id: req.user?.id ? String(req.user?.id) : null,
					request_body: req.query,
					ip_address: getClientIp(req),
					user_agent: getUserAgent(req),
					message: `Fetched classes paginated successfully - page: ${page}, limit: ${limit}, search: ${search || 'N/A'}, scheduleType: ${scheduleType}`,
					response_data: result,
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
					entity: 'class',
					entity_id: null,
					flag_name: `fetch classes paginated failed`,
					user_name: req.user?.name || 'system',
					user_email: req.user?.email || null,
					user_id: req.user?.id ? String(req.user?.id) : null,
					request_body: req.query,
					ip_address: getClientIp(req),
					user_agent: getUserAgent(req),
					message: `Error fetching classes paginated: ${cleanPrismaError(err)}`,
				},
				statusCode: 500
			});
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
			return await logAndRespond({
				res,
				success: true,
				message: 'Classes paginated fetched',
				data: result,
				logParams: {
					action: 'fetch',
					entity: 'class',
					entity_id: null,
					flag_name: `fetched classes paginated with ordering`,
					user_name: req.user?.name || 'system',
					user_email: req.user?.email || null,
					user_id: req.user?.id ? String(req.user?.id) : null,
					request_body: req.query,
					ip_address: getClientIp(req),
					user_agent: getUserAgent(req),
					message: `Fetched classes paginated with ordering successfully - page: ${page}, limit: ${limit}, orderBy: ${orderByField} ${orderDir}, search: ${search || 'N/A'}`,
					response_data: result,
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
					entity: 'class',
					entity_id: null,
					flag_name: `fetch classes paginated with ordering failed`,
					user_name: req.user?.name || 'system',
					user_email: req.user?.email || null,
					user_id: req.user?.id ? String(req.user?.id) : null,
					request_body: req.query,
					ip_address: getClientIp(req),
					user_agent: getUserAgent(req),
					message: `Error fetching classes paginated with ordering: ${cleanPrismaError(err)}`,
				},
				statusCode: 500
			});
		}
	},
	getById: async (req, res) => {
		try {
			const classData = await classRepository.findById(req.params.id);
			if (!classData) return await logAndRespond({
				res,
				success: false,
				message: 'Class not found',
				data: null,
				logParams: {
					action: 'fetch',
					entity: 'class',
					entity_id: req.params.id,
					flag_name: `fetch class by id failed - not found`,
					user_name: req.user?.name || 'system',
					user_email: req.user?.email || null,
					user_id: req.user?.id ? String(req.user?.id) : null,
					request_body: req.params,
					ip_address: getClientIp(req),
					user_agent: getUserAgent(req),
					message: `Class with id ${req.params.id} not found`,
				},
				statusCode: 404
			});
			return await logAndRespond({
				res,
				success: true,
				message: 'Class fetched',
				data: classData,
				logParams: {
					action: 'fetch',
					entity: 'class',
					entity_id: req.params.id,
					flag_name: `fetched class by id`,
					user_name: req.user?.name || 'system',
					user_email: req.user?.email || null,
					user_id: req.user?.id ? String(req.user?.id) : null,
					request_body: req.params,
					ip_address: getClientIp(req),
					user_agent: getUserAgent(req),
					message: `Fetched class ${classData.name} successfully`,
					response_data: classData,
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
					entity: 'class',
					entity_id: req.params.id,
					flag_name: `fetch class by id failed`,
					user_name: req.user?.name || 'system',
					user_email: req.user?.email || null,
					user_id: req.user?.id ? String(req.user?.id) : null,
					request_body: req.params,
					ip_address: getClientIp(req),
					user_agent: getUserAgent(req),
					message: `Error fetching class by id ${req.params.id}: ${cleanPrismaError(err)}`,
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
			const nowUtc = new Date();
			const nowWib = new Date(nowUtc.getTime() + 7 * 60 * 60 * 1000);

			data.created_by = auth_user_id;
			data.updated_by = auth_user_id;
			data.created_at = nowWib;
			data.updated_at = nowWib;
			
			let planName = '';
			let instructorOrTrainerName = '';
			let minutes_per_session = 0;
			
			if (data.event_plan_id) {
				const plan = await import('../eventplan/eventplan.repository.js').then(mod => mod.eventPlanRepository.findById(data.event_plan_id));
				planName = plan?.name || '';
				minutes_per_session = plan?.minutes_per_session || 0;
			}
			
			if (data.instructor_id) {
				const instructor = await import('../user/user.repository.js').then(mod => mod.userRepository.findById(data.instructor_id));
				instructorOrTrainerName = instructor?.name || '';
			} else if (data.trainer_id) {
				const trainer = await import('../user/user.repository.js').then(mod => mod.userRepository.findById(data.trainer_id));
				instructorOrTrainerName = trainer?.name || '';
			}

			// Handle recurring vs single class
			if (data.is_recurring) {
				// For recurring: validate required fields
				if (!data.recurrence_days || !data.recurrence_start_time || !data.recurrence_end_time || !data.valid_from || !data.valid_until) {
					return await logAndRespond({
						res,
						success: false,
						message: 'Recurring class requires: recurrence_days, recurrence_start_time, recurrence_end_time, valid_from, valid_until',
						data: null,
						logParams: {
							action: 'insert',
							entity: 'class',
							entity_id: null,
							flag_name: `create class failed - missing recurring fields`,
							user_name: req.user?.name || 'system',
							user_email: req.user?.email || null,
							user_id: req.user?.id ? String(req.user?.id) : null,
							request_body: req.body,
							ip_address: getClientIp(req),
							user_agent: getUserAgent(req),
							message: `Create class failed: recurring class missing required fields (recurrence_days, recurrence_start_time, recurrence_end_time, valid_from, valid_until)`,
						},
						statusCode: 400
					});
				}
				
				// Convert dates
				data.valid_from = new Date(data.valid_from);
				data.valid_until = new Date(data.valid_until);
				data.class_date = new Date(data.valid_from);

				// Name for recurring class
				data.name = `${planName} - ${instructorOrTrainerName} (Recurring)`;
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
				
				data.name = `${planName} - ${instructorOrTrainerName} (${formatTanggalWaktu(start_time_minus7)} - ${formatTanggalWaktu(end_time_minus7)})`;
			}

			const createData = {
				...data,
				total_manual_checkin: data.total_manual_checkin ?? 0,
			};
			
			const newClass = await classRepository.create(createData);
			
			return await logAndRespond({
				res,
				success: true,
				message: 'Class created successfully',
				data: newClass,
				logParams: {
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
					message: `Successfully created class: ${newClass.name} (ID: ${newClass.id})`,
					response_data: newClass,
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
					entity: 'class',
					entity_id: null,
					flag_name: `create class failed`,
					user_name: req.user?.name || 'system',
					user_email: req.user?.email || null,
					user_id: req.user?.id ? String(req.user?.id) : null,
					request_body: req.body,
					ip_address: getClientIp(req),
					user_agent: getUserAgent(req),
					message: `Error creating class: ${cleanPrismaError(err)}`,
				},
				statusCode: 500
			});
		}
	},
	update: async (req, res) => {
		try {
			const existing = await classRepository.findById(req.params.id);
			if (!existing) {
				return await logAndRespond({
					res,
					success: false,
					message: 'Class not found',
					data: null,
					logParams: {
						action: 'update',
						entity: 'class',
						entity_id: req.params.id,
						flag_name: `update class failed - not found`,
						user_name: req.user?.name || 'system',
						user_email: req.user?.email || null,
						user_id: req.user?.id ? String(req.user?.id) : null,
						request_body: req.body,
						ip_address: getClientIp(req),
						user_agent: getUserAgent(req),
						message: `Class with id ${req.params.id} not found for update`,
					},
					statusCode: 404
				});
			}
			
			const user = req.user;
			const auth_user_id = req.user?.id ? String(req.user?.id) : null;
			const nowUtc = new Date();
			const nowWib = new Date(nowUtc.getTime() + 7 * 60 * 60 * 1000);
			const data = { ...req.body, updated_by: auth_user_id, updated_at: nowWib };
			
			let planName = '';
			let instructorOrTrainerName = '';
			let minutes_per_session = 0;
			
			if (data.event_plan_id) {
				const plan = await import('../eventplan/eventplan.repository.js').then(mod => mod.eventPlanRepository.findById(data.event_plan_id));
				planName = plan?.name || '';
				minutes_per_session = plan?.minutes_per_session || 0;
			}
			
			if (data.instructor_id) {
				const instructor = await import('../user/user.repository.js').then(mod => mod.userRepository.findById(data.instructor_id));
				instructorOrTrainerName = instructor?.name || '';
			} else if (data.trainer_id) {
				const trainer = await import('../user/user.repository.js').then(mod => mod.userRepository.findById(data.trainer_id));
				instructorOrTrainerName = trainer?.name || '';
			}

			// Handle recurring vs single class
			if (data.is_recurring) {
				// For recurring: validate required fields
				if (!data.recurrence_days || !data.recurrence_start_time || !data.recurrence_end_time || !data.valid_from || !data.valid_until) {
					return await logAndRespond({
						res,
						success: false,
						message: 'Recurring class requires: recurrence_days, recurrence_start_time, recurrence_end_time, valid_from, valid_until',
						data: null,
						logParams: {
							action: 'update',
							entity: 'class',
							entity_id: req.params.id,
							flag_name: `update class failed - missing recurring fields`,
							user_name: req.user?.name || 'system',
							user_email: req.user?.email || null,
							user_id: req.user?.id ? String(req.user?.id) : null,
							request_body: req.body,
							ip_address: getClientIp(req),
							user_agent: getUserAgent(req),
							message: `Update class failed: recurring class missing required fields (recurrence_days, recurrence_start_time, recurrence_end_time, valid_from, valid_until)`,
						},
						statusCode: 400
					});
				}
				
				// Convert dates
				data.valid_from = new Date(data.valid_from);
				data.valid_until = new Date(data.valid_until);
				data.class_date = new Date(data.valid_from);
				
				// Name for recurring class
				data.name = `${planName} - ${instructorOrTrainerName} (Recurring)`;
			} else {
				// Single class: calculate end_time
				if (data.start_time && minutes_per_session > 0) {
					const startDate = new Date(data.start_time);
					data.end_time = new Date(startDate.getTime() + minutes_per_session * 60000);
				}

				const minus7Hours = (date) => new Date(date.getTime() - 7 * 60 * 60 * 1000);
				const start_time_minus7 = minus7Hours(new Date(data.start_time));
				const end_time_minus7 = minus7Hours(new Date(data.end_time));
				data.name = `${planName} - ${instructorOrTrainerName} (${formatTanggalWaktu(start_time_minus7)} - ${formatTanggalWaktu(end_time_minus7)})`;
			}
			
			const updated = await classRepository.update(req.params.id, data);
			const changes = {
				before: existing,
				after: updated,
			};
			
			return await logAndRespond({
				res,
				success: true,
				message: 'Class updated successfully',
				data: updated,
				logParams: {
					action: 'update',
					entity: 'class',
					entity_id: updated.id,
					flag_name: `update class: ${updated.name}`,
					user_name: req.user?.name || 'system',
					user_email: req.user?.email || null,
					user_id: req.user?.id ? String(req.user?.id) : null,
					request_body: req.body,
					changes,
					ip_address: getClientIp(req),
					user_agent: getUserAgent(req),
					message: `Successfully updated class: ${updated.name} (ID: ${updated.id})`,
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
					entity: 'class',
					entity_id: req.params.id,
					flag_name: `update class failed`,
					user_name: req.user?.name || 'system',
					user_email: req.user?.email || null,
					user_id: req.user?.id ? String(req.user?.id) : null,
					request_body: req.body,
					ip_address: getClientIp(req),
					user_agent: getUserAgent(req),
					message: `Error updating class with id ${req.params.id}: ${cleanPrismaError(err)}`,
				},
				statusCode: 500
			});
		}
	},
	delete: async (req, res) => {
		try {
			const existing = await classRepository.findById(req.params.id);
			if (!existing) {
				return await logAndRespond({
					res,
					success: false,
					message: 'Class not found',
					data: null,
					logParams: {
						action: 'delete',
						entity: 'class',
						entity_id: req.params.id,
						flag_name: `delete class failed - not found`,
						user_name: req.user?.name || 'system',
						user_email: req.user?.email || null,
						user_id: req.user?.id ? String(req.user?.id) : null,
						request_body: req.params,
						ip_address: getClientIp(req),
						user_agent: getUserAgent(req),
						message: `Class with id ${req.params.id} not found for deletion`,
					},
					statusCode: 404
				});
			}
			
			await classRepository.softDelete(req.params.id, req.user?.id || 'system');
			
			return await logAndRespond({
				res,
				success: true,
				message: 'Class deleted',
				data: null,
				logParams: {
					action: 'delete',
					entity: 'class',
					entity_id: req.params.id,
					flag_name: `delete class: ${existing.name}`,
					user_name: req.user?.name || 'system',
					user_email: req.user?.email || null,
					user_id: req.user?.id ? String(req.user?.id) : null,
					request_body: { id: req.params.id, deleted_at: new Date(), deleted_by: req.user?.id ? String(req.user?.id) : 'system' },
					ip_address: getClientIp(req),
					user_agent: getUserAgent(req),
					message: `Class soft deleted successfully`,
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
					entity: 'class',
					entity_id: req.params.id,
					flag_name: `delete class failed`,
					user_name: req.user?.name || 'system',
					user_email: req.user?.email || null,
					user_id: req.user?.id ? String(req.user?.id) : null,
					request_body: req.params,
					ip_address: getClientIp(req),
					user_agent: getUserAgent(req),
					message: `Error deleting class with id ${req.params.id}: ${cleanPrismaError(err)}`,
				},
				statusCode: 500
			});
		}
	},

	getByDateRange: async (req, res) => {
		try {
			const { start_date, end_date } = req.query;
			
			if (!start_date || !end_date) {
				return await logAndRespond({
					res,
					success: false,
					message: 'start_date and end_date are required',
					data: null,
					logParams: {
						action: 'fetch',
						entity: 'class',
						entity_id: null,
						flag_name: `fetch classes by date range failed - missing dates`,
						user_name: req.user?.name || 'system',
						user_email: req.user?.email || null,
						user_id: req.user?.id ? String(req.user?.id) : null,
						request_body: req.query,
						ip_address: getClientIp(req),
						user_agent: getUserAgent(req),
						message: `Fetch classes by date range failed: start_date and end_date are required`,
					},
					statusCode: 400
				});
			}
			
			const filters = {
				instructor_id: req.query.instructor_id,
				trainer_id: req.query.trainer_id,
				class_type: req.query.class_type,
				event_plan_id: req.query.event_plan_id,
			};
			
			const classes = await classRepository.findByDateRange(start_date, end_date, filters);
			
			return await logAndRespond({
				res,
				success: true,
				message: 'Classes fetched by date range',
				data: classes,
				logParams: {
					action: 'fetch',
					entity: 'class',
					entity_id: null,
					flag_name: `fetched classes by date range`,
					user_name: req.user?.name || 'system',
					user_email: req.user?.email || null,
					user_id: req.user?.id ? String(req.user?.id) : null,
					request_body: req.query,
					ip_address: getClientIp(req),
					user_agent: getUserAgent(req),
					message: `Successfully fetched ${classes.length} classes by date range: ${start_date} to ${end_date}`,
					response_data: classes,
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
					entity: 'class',
					entity_id: null,
					flag_name: `fetch classes by date range failed`,
					user_name: req.user?.name || 'system',
					user_email: req.user?.email || null,
					user_id: req.user?.id ? String(req.user?.id) : null,
					request_body: req.query,
					ip_address: getClientIp(req),
					user_agent: getUserAgent(req),
					message: `Error fetching classes by date range: ${cleanPrismaError(err)}`,
				},
				statusCode: 500
			});
		}
	},

	getByIdWithDetails: async (req, res) => {
		try {
			const classData = await classRepository.findByIdWithDetails(req.params.id);
			
			if (!classData) {
				return await logAndRespond({
					res,
					success: false,
					message: 'Class not found',
					data: null,
					logParams: {
						action: 'fetch',
						entity: 'class',
						entity_id: req.params.id,
						flag_name: `fetch class details failed - not found`,
						user_name: req.user?.name || 'system',
						user_email: req.user?.email || null,
						user_id: req.user?.id ? String(req.user?.id) : null,
						request_body: req.params,
						ip_address: getClientIp(req),
						user_agent: getUserAgent(req),
						message: `Class with id ${req.params.id} not found for details fetch`,
					},
					statusCode: 404
				});
			}
			
			return await logAndRespond({
				res,
				success: true,
				message: 'Class details fetched',
				data: classData,
				logParams: {
					action: 'fetch',
					entity: 'class',
					entity_id: req.params.id,
					flag_name: `fetched class details`,
					user_name: req.user?.name || 'system',
					user_email: req.user?.email || null,
					user_id: req.user?.id ? String(req.user?.id) : null,
					request_body: req.params,
					ip_address: getClientIp(req),
					user_agent: getUserAgent(req),
					message: `Successfully fetched detailed information for class: ${classData.name} (ID: ${req.params.id})`,
					response_data: classData,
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
					entity: 'class',
					entity_id: req.params.id,
					flag_name: `fetch class details failed`,
					user_name: req.user?.name || 'system',
					user_email: req.user?.email || null,
					user_id: req.user?.id ? String(req.user?.id) : null,
					request_body: req.params,
					ip_address: getClientIp(req),
					user_agent: getUserAgent(req),
					message: `Error fetching class details for id ${req.params.id}: ${cleanPrismaError(err)}`,
				},
				statusCode: 500
			});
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
			return await logAndRespond({
				res,
				success: true,
				message: 'Classes paginated fetched',
				data: result,
				logParams: {
					action: 'fetch',
					entity: 'class',
					entity_id: null,
					flag_name: `fetched classes paginated excluding recurring parents`,
					user_name: req.user?.name || 'system',
					user_email: req.user?.email || null,
					user_id: req.user?.id ? String(req.user?.id) : null,
					request_body: req.query,
					ip_address: getClientIp(req),
					user_agent: getUserAgent(req),
					message: `Fetched classes paginated excluding recurring parents successfully - page: ${page}, limit: ${limit}, search: ${search || 'N/A'}, scheduleType: ${scheduleType}`,
					response_data: result,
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
					entity: 'class',
					entity_id: null,
					flag_name: `fetch classes paginated excluding recurring parents failed`,
					user_name: req.user?.name || 'system',
					user_email: req.user?.email || null,
					user_id: req.user?.id ? String(req.user?.id) : null,
					request_body: req.query,
					ip_address: getClientIp(req),
					user_agent: getUserAgent(req),
					message: `Error fetching classes paginated excluding recurring parents: ${cleanPrismaError(err)}`,
				},
				statusCode: 500
			});
		}
	},
};
