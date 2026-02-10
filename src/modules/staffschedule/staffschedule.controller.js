import * as staffScheduleRepository from './staffschedule.repository.js';
import { logAndRespond } from '../../utils/logAndRespond.js';
import { getClientIp, getUserAgent } from '../../utils/auditLogger.js';
import { cleanPrismaError } from '../../utils/apiResponse.js';

/**
 * Get all staff schedules with pagination and filters
 */
export async function getAllStaffSchedules(req, res) {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 50;
    
    const filters = {
      staff_id: req.query.staff_id,
      schedule_type: req.query.schedule_type,
      status: req.query.status,
      start_date: req.query.start_date,
      end_date: req.query.end_date,
    };
    
    const result = await staffScheduleRepository.findAllStaffSchedules(page, limit, filters);
    
    return await logAndRespond({
      res,
      success: true,
      message: 'Staff schedules fetched successfully',
      data: result,
      logParams: {
        action: 'fetch',
        entity: 'staff_schedule',
        entity_id: null,
        flag_name: 'fetch all staff schedules',
        user_name: req.user?.name || 'system',
        user_email: req.user?.email || null,
        user_id: req.user?.id ? String(req.user?.id) : null,
        request_body: req.query,
        ip_address: getClientIp(req),
        user_agent: getUserAgent(req),
        message: `Fetched ${result.schedules?.length || 0} staff schedules`,
      },
      statusCode: 200
    });
  } catch (error) {
    return await logAndRespond({
      res,
      success: false,
      message: cleanPrismaError(error),
      data: null,
      logParams: {
        action: 'fetch',
        entity: 'staff_schedule',
        entity_id: null,
        flag_name: 'fetch all staff schedules failed',
        user_name: req.user?.name || 'system',
        user_email: req.user?.email || null,
        user_id: req.user?.id ? String(req.user?.id) : null,
        request_body: req.query,
        ip_address: getClientIp(req),
        user_agent: getUserAgent(req),
        message: `Error fetching staff schedules: ${cleanPrismaError(error)}`,
      },
      statusCode: 500
    });
  }
}

/**
 * Get schedule by ID
 */
export async function getStaffScheduleById(req, res) {
  try {
    const { id } = req.params;
    const schedule = await staffScheduleRepository.findStaffScheduleById(id);
    
    if (!schedule) {
      return await logAndRespond({
        res,
        success: false,
        message: 'Schedule not found',
        data: null,
        logParams: {
          action: 'fetch',
          entity: 'staff_schedule',
          entity_id: id,
          flag_name: 'fetch staff schedule failed - not found',
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id ? String(req.user?.id) : null,
          request_body: req.params,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `Staff schedule not found for ID: ${id}`,
        },
        statusCode: 404
      });
    }
    
    return await logAndRespond({
      res,
      success: true,
      message: 'Staff schedule fetched successfully',
      data: schedule,
      logParams: {
        action: 'fetch',
        entity: 'staff_schedule',
        entity_id: id,
        flag_name: 'fetch staff schedule',
        user_name: req.user?.name || 'system',
        user_email: req.user?.email || null,
        user_id: req.user?.id ? String(req.user?.id) : null,
        request_body: req.params,
        ip_address: getClientIp(req),
        user_agent: getUserAgent(req),
        message: 'Staff schedule fetched successfully',
        response_data: schedule,
      },
      statusCode: 200
    });
  } catch (error) {
    return await logAndRespond({
      res,
      success: false,
      message: cleanPrismaError(error),
      data: null,
      logParams: {
        action: 'fetch',
        entity: 'staff_schedule',
        entity_id: req.params.id,
        flag_name: 'fetch staff schedule failed',
        user_name: req.user?.name || 'system',
        user_email: req.user?.email || null,
        user_id: req.user?.id ? String(req.user?.id) : null,
        request_body: req.params,
        ip_address: getClientIp(req),
        user_agent: getUserAgent(req),
        message: `Error fetching staff schedule: ${cleanPrismaError(error)}`,
      },
      statusCode: 500
    });
  }
}

/**
 * Get schedules by staff ID
 */
export async function getSchedulesByStaffId(req, res) {
  try {
    const { staffId } = req.params;
    const { start_date, end_date } = req.query;
    
    const schedules = await staffScheduleRepository.findStaffSchedulesByStaffId(
      staffId,
      start_date,
      end_date
    );
    
    return await logAndRespond({
      res,
      success: true,
      message: 'Staff schedules fetched successfully',
      data: schedules,
      logParams: {
        action: 'fetch',
        entity: 'staff_schedule',
        entity_id: null,
        flag_name: `fetch schedules for staff ${staffId}`,
        user_name: req.user?.name || 'system',
        user_email: req.user?.email || null,
        user_id: req.user?.id ? String(req.user?.id) : null,
        request_body: { ...req.params, ...req.query },
        ip_address: getClientIp(req),
        user_agent: getUserAgent(req),
        message: `Fetched ${schedules.length} schedules for staff ${staffId}`,
      },
      statusCode: 200
    });
  } catch (error) {
    return await logAndRespond({
      res,
      success: false,
      message: cleanPrismaError(error),
      data: null,
      logParams: {
        action: 'fetch',
        entity: 'staff_schedule',
        entity_id: null,
        flag_name: 'fetch staff schedules failed',
        user_name: req.user?.name || 'system',
        user_email: req.user?.email || null,
        user_id: req.user?.id ? String(req.user?.id) : null,
        request_body: { ...req.params, ...req.query },
        ip_address: getClientIp(req),
        user_agent: getUserAgent(req),
        message: `Error fetching staff schedules: ${cleanPrismaError(error)}`,
      },
      statusCode: 500
    });
  }
}

/**
 * Get schedules by date range (for calendar view)
 */
export async function getSchedulesByDateRange(req, res) {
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
          entity: 'staff_schedule',
          entity_id: null,
          flag_name: 'fetch schedules by date range failed - missing dates',
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id ? String(req.user?.id) : null,
          request_body: req.query,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: 'Missing required parameters: start_date and end_date',
        },
        statusCode: 400
      });
    }
    
    const staffIds = req.query.staff_ids ? req.query.staff_ids.split(',') : null;
    
    const schedules = await staffScheduleRepository.findStaffSchedulesByDateRange(
      start_date,
      end_date,
      staffIds
    );
    
    return await logAndRespond({
      res,
      success: true,
      message: 'Schedules fetched successfully',
      data: schedules,
      logParams: {
        action: 'fetch',
        entity: 'staff_schedule',
        entity_id: null,
        flag_name: 'fetch schedules by date range',
        user_name: req.user?.name || 'system',
        user_email: req.user?.email || null,
        user_id: req.user?.id ? String(req.user?.id) : null,
        request_body: req.query,
        ip_address: getClientIp(req),
        user_agent: getUserAgent(req),
        message: `Fetched ${schedules.length} schedules from ${start_date} to ${end_date}`,
      },
      statusCode: 200
    });
  } catch (error) {
    return await logAndRespond({
      res,
      success: false,
      message: cleanPrismaError(error),
      data: null,
      logParams: {
        action: 'fetch',
        entity: 'staff_schedule',
        entity_id: null,
        flag_name: 'fetch schedules by date range failed',
        user_name: req.user?.name || 'system',
        user_email: req.user?.email || null,
        user_id: req.user?.id ? String(req.user?.id) : null,
        request_body: req.query,
        ip_address: getClientIp(req),
        user_agent: getUserAgent(req),
        message: `Error fetching schedules by date range: ${cleanPrismaError(error)}`,
      },
      statusCode: 500
    });
  }
}

/**
 * Create new staff schedule
 */
export async function createStaffSchedule(req, res) {
  try {
    const auth_user_id = req.user?.id ? String(req.user?.id) : null;
    const nowUtc = new Date();
    const nowWib = new Date(nowUtc.getTime() + 7 * 60 * 60 * 1000);
    let {start_time, end_time} = req.body;
    start_time = new Date(new Date(start_time).getTime() + 7 * 60 * 60 * 1000);
    end_time = new Date(new Date(end_time).getTime() + 7 * 60 * 60 * 1000);
    
    const data = {
      ...req.body,
      created_by: auth_user_id,
      updated_by: auth_user_id,
      created_at: nowWib,
      updated_at: nowWib,
      start_time,
      end_time,
    };
    
    const schedule = await staffScheduleRepository.createStaffSchedule(data);
    
    return await logAndRespond({
      res,
      success: true,
      message: 'Staff schedule created successfully',
      data: schedule,
      logParams: {
        action: 'insert',
        entity: 'staff_schedule',
        entity_id: schedule.id,
        flag_name: `create ${schedule.schedule_type} schedule for staff ${schedule.staff?.name || schedule.staff_id}`,
        user_name: req.user?.name || 'system',
        user_email: req.user?.email || null,
        user_id: auth_user_id,
        request_body: req.body,
        ip_address: getClientIp(req),
        user_agent: getUserAgent(req),
        message: 'Staff schedule created successfully',
        response_data: schedule,
      },
      statusCode: 201
    });
  } catch (error) {
    return await logAndRespond({
      res,
      success: false,
      message: cleanPrismaError(error),
      data: null,
      logParams: {
        action: 'insert',
        entity: 'staff_schedule',
        entity_id: null,
        flag_name: 'create staff schedule failed',
        user_name: req.user?.name || 'system',
        user_email: req.user?.email || null,
        user_id: req.user?.id ? String(req.user?.id) : null,
        request_body: req.body,
        ip_address: getClientIp(req),
        user_agent: getUserAgent(req),
        message: `Error creating staff schedule: ${cleanPrismaError(error)}`,
      },
      statusCode: 500
    });
  }
}

/**
 * Update staff schedule
 */
export async function updateStaffSchedule(req, res) {
  try {
    const { id } = req.params;
    const auth_user_id = req.user?.id ? String(req.user?.id) : null;
    const nowUtc = new Date();
    const nowWib = new Date(nowUtc.getTime() + 7 * 60 * 60 * 1000);
    
    // Get existing schedule for logging
    const existingSchedule = await staffScheduleRepository.findStaffScheduleById(id);
    if (!existingSchedule) {
      return await logAndRespond({
        res,
        success: false,
        message: 'Schedule not found',
        data: null,
        logParams: {
          action: 'update',
          entity: 'staff_schedule',
          entity_id: id,
          flag_name: 'update staff schedule failed - not found',
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: auth_user_id,
          request_body: req.body,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `Staff schedule not found for ID: ${id}`,
        },
        statusCode: 404
      });
    }
    
    const data = {
      ...req.body,
      updated_by: auth_user_id,
      updated_at: nowWib,
    };
    
    const schedule = await staffScheduleRepository.updateStaffSchedule(id, data);
    
    const changes = {
      before: existingSchedule,
      after: schedule,
    };
    
    return await logAndRespond({
      res,
      success: true,
      message: 'Staff schedule updated successfully',
      data: schedule,
      logParams: {
        action: 'update',
        entity: 'staff_schedule',
        entity_id: schedule.id,
        flag_name: `update ${schedule.schedule_type} schedule for staff ${schedule.staff?.name || schedule.staff_id}`,
        user_name: req.user?.name || 'system',
        user_email: req.user?.email || null,
        user_id: auth_user_id,
        request_body: req.body,
        changes,
        ip_address: getClientIp(req),
        user_agent: getUserAgent(req),
        message: 'Staff schedule updated successfully',
        response_data: schedule,
      },
      statusCode: 200
    });
  } catch (error) {
    return await logAndRespond({
      res,
      success: false,
      message: cleanPrismaError(error),
      data: null,
      logParams: {
        action: 'update',
        entity: 'staff_schedule',
        entity_id: req.params.id,
        flag_name: 'update staff schedule failed',
        user_name: req.user?.name || 'system',
        user_email: req.user?.email || null,
        user_id: req.user?.id ? String(req.user?.id) : null,
        request_body: req.body,
        ip_address: getClientIp(req),
        user_agent: getUserAgent(req),
        message: `Error updating staff schedule: ${cleanPrismaError(error)}`,
      },
      statusCode: 500
    });
  }
}

/**
 * Delete staff schedule
 */
export async function deleteStaffSchedule(req, res) {
  try {
    const { id } = req.params;
    const auth_user_id = req.user?.id ? String(req.user?.id) : null;
    
    // Get existing schedule for logging
    const existingSchedule = await staffScheduleRepository.findStaffScheduleById(id);
    if (!existingSchedule) {
      return await logAndRespond({
        res,
        success: false,
        message: 'Schedule not found',
        data: null,
        logParams: {
          action: 'delete',
          entity: 'staff_schedule',
          entity_id: id,
          flag_name: 'delete staff schedule failed - not found',
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: auth_user_id,
          request_body: { id },
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `Staff schedule not found for ID: ${id}`,
        },
        statusCode: 404
      });
    }
    
    await staffScheduleRepository.deleteStaffSchedule(id);
    
    return await logAndRespond({
      res,
      success: true,
      message: 'Staff schedule deleted successfully',
      data: null,
      logParams: {
        action: 'delete',
        entity: 'staff_schedule',
        entity_id: id,
        flag_name: `delete ${existingSchedule.schedule_type} schedule for staff ${existingSchedule.staff?.name || existingSchedule.staff_id}`,
        user_name: req.user?.name || 'system',
        user_email: req.user?.email || null,
        user_id: auth_user_id,
        request_body: { id },
        ip_address: getClientIp(req),
        user_agent: getUserAgent(req),
        message: 'Staff schedule deleted successfully',
        response_data: { id, deleted_at: new Date() },
      },
      statusCode: 200
    });
  } catch (error) {
    return await logAndRespond({
      res,
      success: false,
      message: cleanPrismaError(error),
      data: null,
      logParams: {
        action: 'delete',
        entity: 'staff_schedule',
        entity_id: req.params.id,
        flag_name: 'delete staff schedule failed',
        user_name: req.user?.name || 'system',
        user_email: req.user?.email || null,
        user_id: req.user?.id ? String(req.user?.id) : null,
        request_body: { id: req.params.id },
        ip_address: getClientIp(req),
        user_agent: getUserAgent(req),
        message: `Error deleting staff schedule: ${cleanPrismaError(error)}`,
      },
      statusCode: 500
    });
  }
}

/**
 * Get all staff members (for dropdown/filter)
 */
export async function getAllStaffMembers(req, res) {
  try {
    const staff = await staffScheduleRepository.getAllStaffMembers();
    
    return await logAndRespond({
      res,
      success: true,
      message: 'Staff members fetched successfully',
      data: staff,
      logParams: {
        action: 'fetch',
        entity: 'staff_member',
        entity_id: null,
        flag_name: 'fetch all staff members',
        user_name: req.user?.name || 'system',
        user_email: req.user?.email || null,
        user_id: req.user?.id ? String(req.user?.id) : null,
        request_body: req.query,
        ip_address: getClientIp(req),
        user_agent: getUserAgent(req),
        message: `Fetched ${staff.length} staff members`,
      },
      statusCode: 200
    });
  } catch (error) {
    return await logAndRespond({
      res,
      success: false,
      message: cleanPrismaError(error),
      data: null,
      logParams: {
        action: 'fetch',
        entity: 'staff_member',
        entity_id: null,
        flag_name: 'fetch all staff members failed',
        user_name: req.user?.name || 'system',
        user_email: req.user?.email || null,
        user_id: req.user?.id ? String(req.user?.id) : null,
        request_body: req.query,
        ip_address: getClientIp(req),
        user_agent: getUserAgent(req),
        message: `Error fetching staff members: ${cleanPrismaError(error)}`,
      },
      statusCode: 500
    });
  }
}

/**
 * Get combined schedule (manual + PT sessions + classes)
 * Returns unified calendar view data
 */
export async function getCombinedSchedule(req, res) {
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
          entity: 'combined_schedule',
          entity_id: null,
          flag_name: 'fetch combined schedule failed - missing dates',
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id ? String(req.user?.id) : null,
          request_body: req.query,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: 'Missing required parameters: start_date and end_date',
        },
        statusCode: 400
      });
    }
    
    // Get staff_ids from query or from user role
    let staffIds = req.query.staff_ids ? req.query.staff_ids.split(',').map(id => Number(id)) : null;
    
    // If user is PT or instructor, only show their own schedule
    if (req.user && ['pt', 'instructor', 'trainer'].includes(req.user.role)) {
      staffIds = [req.user.id];
    }
    
    const schedules = await staffScheduleRepository.getCombinedSchedule(
      start_date,
      end_date,
      staffIds
    );
    
    return await logAndRespond({
      res,
      success: true,
      message: 'Combined schedule fetched successfully',
      data: schedules,
      logParams: {
        action: 'fetch',
        entity: 'combined_schedule',
        entity_id: null,
        flag_name: 'fetch combined schedule',
        user_name: req.user?.name || 'system',
        user_email: req.user?.email || null,
        user_id: req.user?.id ? String(req.user?.id) : null,
        request_body: req.query,
        ip_address: getClientIp(req),
        user_agent: getUserAgent(req),
        message: `Fetched ${schedules.length} combined schedules from ${start_date} to ${end_date}`,
      },
      statusCode: 200
    });
  } catch (error) {
    return await logAndRespond({
      res,
      success: false,
      message: cleanPrismaError(error),
      data: null,
      logParams: {
        action: 'fetch',
        entity: 'combined_schedule',
        entity_id: null,
        flag_name: 'fetch combined schedule failed',
        user_name: req.user?.name || 'system',
        user_email: req.user?.email || null,
        user_id: req.user?.id ? String(req.user?.id) : null,
        request_body: req.query,
        ip_address: getClientIp(req),
        user_agent: getUserAgent(req),
        message: `Error fetching combined schedule: ${cleanPrismaError(error)}`,
      },
      statusCode: 500
    });
  }
}
