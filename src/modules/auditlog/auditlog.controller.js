import { auditLogRepository } from './auditlog.repository.js';
import { success, error } from '../../utils/apiResponse.js';

export const auditLogController = {
  getAll: async (req, res) => {
    try {
      const { page, limit, action, entity, user_id, startDate, endDate, user_name, exclude_action, status } = req.query;
      
      const result = await auditLogRepository.findAll({
        page,
        limit,
        action,
        entity,
        user_id,
        user_name,
        startDate,
        endDate,
        exclude_action,
        status
      });

      return success(res, 'Audit logs fetched successfully', {
        logs: result.logs,
        pagination: {
          page: result.page,
          limit: result.limit,
          total: result.total,
          totalPages: Math.ceil(result.total / result.limit),
        },
      });
    } catch (err) {
      return error(res, 'Internal server error', { detail: err.message }, 500);
    }
  },

  getById: async (req, res) => {
    try {
      const log = await auditLogRepository.findById(Number(req.params.id));
      if (!log) return error(res, 'Audit log not found', null, 404);
      return success(res, 'Audit log fetched successfully', log);
    } catch (err) {
      return error(res, 'Internal server error', { detail: err.message }, 500);
    }
  },

  delete: async (req, res) => {
    try {
      await auditLogRepository.delete(Number(req.params.id));
      return success(res, 'Audit log deleted successfully');
    } catch (err) {
      return error(res, 'Internal server error', { detail: err.message }, 500);
    }
  },

  cleanup: async (req, res) => {
    try {
      const { days = 90 } = req.query; // Default: delete logs older than 90 days
      const result = await auditLogRepository.deleteOlderThan(Number(days));
      return success(res, `Cleaned up audit logs older than ${days} days`, { deleted: result.count });
    } catch (err) {
      return error(res, 'Internal server error', { detail: err.message }, 500);
    }
  },
};
