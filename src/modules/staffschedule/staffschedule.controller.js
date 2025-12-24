import * as staffScheduleRepository from './staffschedule.repository.js';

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
    
    res.json({
      success: true,
      data: result,
    });
  } catch (error) {
    console.error('Error getting staff schedules:', error);
    res.status(500).json({
      success: false,
      message: 'Error getting staff schedules',
      error: error.message,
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
      return res.status(404).json({
        success: false,
        message: 'Schedule not found',
      });
    }
    
    res.json({
      success: true,
      data: schedule,
    });
  } catch (error) {
    console.error('Error getting schedule:', error);
    res.status(500).json({
      success: false,
      message: 'Error getting schedule',
      error: error.message,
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
    
    res.json({
      success: true,
      data: schedules,
    });
  } catch (error) {
    console.error('Error getting staff schedules:', error);
    res.status(500).json({
      success: false,
      message: 'Error getting staff schedules',
      error: error.message,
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
      return res.status(400).json({
        success: false,
        message: 'start_date and end_date are required',
      });
    }
    
    const staffIds = req.query.staff_ids ? req.query.staff_ids.split(',') : null;
    
    const schedules = await staffScheduleRepository.findStaffSchedulesByDateRange(
      start_date,
      end_date,
      staffIds
    );
    
    res.json({
      success: true,
      data: schedules,
    });
  } catch (error) {
    console.error('Error getting schedules by date range:', error);
    res.status(500).json({
      success: false,
      message: 'Error getting schedules by date range',
      error: error.message,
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
    
    const data = {
      ...req.body,
      created_by: auth_user_id,
      updated_by: auth_user_id,
      created_at: nowWib,
      updated_at: nowWib,
    };
    
    const schedule = await staffScheduleRepository.createStaffSchedule(data);
    
    res.status(201).json({
      success: true,
      message: 'Staff schedule created successfully',
      data: schedule,
    });
  } catch (error) {
    console.error('Error creating staff schedule:', error);
    res.status(500).json({
      success: false,
      message: 'Error creating staff schedule',
      error: error.message,
    });
  }
}

/**
 * Update staff schedule
 */
export async function updateStaffSchedule(req, res) {
  try {
    const { id } = req.params;
    const adminEmail = req.user?.email || 'system';
    const auth_user_id = req.user?.id ? String(req.user?.id) : null;
    const nowUtc = new Date();
    const nowWib = new Date(nowUtc.getTime() + 7 * 60 * 60 * 1000);
    
    const data = {
      ...req.body,
      updated_by: auth_user_id,
      updated_at: nowWib,
    };
    
    const schedule = await staffScheduleRepository.updateStaffSchedule(id, data);
    
    res.json({
      success: true,
      message: 'Staff schedule updated successfully',
      data: schedule,
    });
  } catch (error) {
    console.error('Error updating staff schedule:', error);
    res.status(500).json({
      success: false,
      message: 'Error updating staff schedule',
      error: error.message,
    });
  }
}

/**
 * Delete staff schedule
 */
export async function deleteStaffSchedule(req, res) {
  try {
    const { id } = req.params;
    
    await staffScheduleRepository.deleteStaffSchedule(id);
    
    res.json({
      success: true,
      message: 'Staff schedule deleted successfully',
    });
  } catch (error) {
    console.error('Error deleting staff schedule:', error);
    res.status(500).json({
      success: false,
      message: 'Error deleting staff schedule',
      error: error.message,
    });
  }
}

/**
 * Get all staff members (for dropdown/filter)
 */
export async function getAllStaffMembers(req, res) {
  try {
    const staff = await staffScheduleRepository.getAllStaffMembers();
    
    res.json({
      success: true,
      data: staff,
    });
  } catch (error) {
    console.error('Error getting staff members:', error);
    res.status(500).json({
      success: false,
      message: 'Error getting staff members',
      error: error.message,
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
      return res.status(400).json({
        success: false,
        message: 'start_date and end_date are required',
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
    
    res.json({
      success: true,
      data: schedules,
    });
  } catch (error) {
    console.error('Error getting combined schedule:', error);
    res.status(500).json({
      success: false,
      message: 'Error getting combined schedule',
      error: error.message,
    });
  }
}
