import { membershipCheckinLogRepository } from './membershipCheckinLog.repository.js';
import { userRepository } from '../user/user.repository.js'

export const membershipCheckinLogController = {
  getAll: async (req, res) => {
    try {
      const { page = 1, limit = 10 } = req.query;
      const logs = await membershipCheckinLogRepository.findAll();
      // enrich user detail
      const enrichedLogs = await Promise.all(logs.map(async (log) => {
        log.user = await userRepository.findById(log.user_id);
        return log;
      }));
      const startIdx = (page - 1) * limit;
      const endIdx = startIdx + parseInt(limit);
      const paginated = enrichedLogs.slice(startIdx, endIdx);
      res.json({
        page: parseInt(page),
        limit: parseInt(limit),
        total: enrichedLogs.length,
        membershipCheckinLogs: paginated
      });
    } catch (err) {
      res.status(500).json({ message: err.message });
    }
  },
  getById: async (req, res) => {
    const log = await membershipCheckinLogRepository.findById(req.params.id);
    if (!log) return res.status(404).json({ message: 'Membership checkin log not found' });
    res.json(log);
  },
  create: async (req, res) => {
    try {
      const data = req.body;
      const auth_user_id = req.user?.id ? String(req.user?.id) : null;
      data.created_by = auth_user_id;
      data.updated_by = auth_user_id;
      const newLog = await membershipCheckinLogRepository.create(data);
      res.status(201).json(newLog);
    } catch (err) {
      res.status(500).json({ message: err.message });
    }
  },
  update: async (req, res) => {
    try {
      const auth_user_id = req.user?.id ? String(req.user?.id) : null;
      const data = { ...req.body, updated_by: auth_user_id };
      const updated = await membershipCheckinLogRepository.update(req.params.id, data);
      res.json(updated);
    } catch (err) {
      res.status(500).json({ message: err.message });
    }
  },
  delete: async (req, res) => {
    try {
      await membershipCheckinLogRepository.delete(req.params.id);
      res.json({ message: 'Membership checkin log deleted' });
    } catch (err) {
      res.status(500).json({ message: err.message });
    }
  }
};
