import { membershipPlanScheduleRepository } from './membershipPlanSchedule.repository.js';
import { success, error, cleanPrismaError } from '../../utils/apiResponse.js';

export const membershipPlanScheduleController = {
  getAll: async (req, res) => {
    try {
      const { page = 1, limit = 10 } = req.query;
      const schedules = await membershipPlanScheduleRepository.findAll();
      // Pagination manual
      const startIdx = (page - 1) * limit;
      const endIdx = startIdx + parseInt(limit);
      const paginated = schedules.slice(startIdx, endIdx);
      return success(res, 'Membership plan schedules fetched successfully', {
        page: parseInt(page),
        limit: parseInt(limit),
        total: schedules.length,
        membershipPlanSchedules: paginated
      });
    } catch (err) {
      return error(res, cleanPrismaError(err), null, 500);
    }
  },
  getById: async (req, res) => {
    const schedule = await membershipPlanScheduleRepository.findById(req.params.id);
    if (!schedule) return error(res, 'Membership plan schedule not found', null, 404);
    return success(res, 'Membership plan schedule fetched successfully', schedule);
  },
  create: async (req, res) => {
    try {
      const data = req.body;
      const auth_user_id = req.user?.id ? String(req.user?.id) : null;
      const nowUtc = new Date();
      const nowWib = new Date(nowUtc.getTime() + 7 * 60 * 60 * 1000);

      data.created_by = auth_user_id;
      data.updated_by = auth_user_id;
      data.created_at = nowWib;
      data.updated_at = nowWib;

      const newSchedule = await membershipPlanScheduleRepository.create(data);
      return success(res, 'Membership plan schedule created successfully', newSchedule, 201);
    } catch (err) {
      return error(res, cleanPrismaError(err), null, 500);
    }
  },
  update: async (req, res) => {
    try {
      const auth_user_id = req.user?.id ? String(req.user?.id) : null;
      const nowUtc = new Date();
      const nowWib = new Date(nowUtc.getTime() + 7 * 60 * 60 * 1000);
      const data = { ...req.body, updated_by: auth_user_id, updated_at: nowWib };
      const updated = await membershipPlanScheduleRepository.update(req.params.id, data);
      return success(res, 'Membership plan schedule updated successfully', updated);
    } catch (err) {
      return error(res, cleanPrismaError(err), null, 500);
    }
  },
  delete: async (req, res) => {
    try {
      await membershipPlanScheduleRepository.delete(req.params.id);
      return success(res, 'Membership plan schedule deleted', null);
    } catch (err) {
      return error(res, cleanPrismaError(err), null, 500);
    }
  }
};
