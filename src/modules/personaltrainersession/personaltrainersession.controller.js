import { personalTrainerSessionRepository } from './personaltrainersession.repository.js';

export const personalTrainerSessionController = {
  getAll: async (req, res) => {
    const sessions = await personalTrainerSessionRepository.findAll();
    res.json(sessions);
  },
  getAllPaginated: async (req, res) => {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const result = await personalTrainerSessionRepository.findAllPaginated({ page, limit });
    res.json(result);
  },
  getById: async (req, res) => {
    const session = await personalTrainerSessionRepository.findById(req.params.id);
    if (!session) return res.status(404).json({ message: 'Session not found' });
    res.json(session);
  },
  create: async (req, res) => {
    try {
        const data = req.body;
        const user = req.user;
        data.created_by = user?.name || null;
        data.updated_by = user?.name || null;
        const newSession = await personalTrainerSessionRepository.create(data);
        res.status(201).json(newSession);
    } catch (err) {
      res.status(500).json({ message: err.message });
    }
  },
  update: async (req, res) => {
    try {
        const user = req.user;
        const data = { ...req.body, updated_by: user?.name || null };
        const updated = await personalTrainerSessionRepository.update(req.params.id, data);
        res.json(updated);
    } catch (err) {
      res.status(500).json({ message: err.message });
    }
  },
  delete: async (req, res) => {
    try {
      await personalTrainerSessionRepository.delete(req.params.id);
      res.json({ message: 'Session deleted' });
    } catch (err) {
      res.status(500).json({ message: err.message });
    }
  },

  book: async (req, res) => {
    try {
      const user = req.user; // dari authenticateJWT
      const { pt_session_plan_id, user_pt_id, user_member_id, booking_start } = req.body;
        if (!pt_session_plan_id || !user_pt_id || !user_member_id || !booking_start) {
          return res.status(400).json({ message: 'pt_session_plan_id, user_pt_id, user_member_id, and booking_start are required' });
        }

        // Ambil durasi sesi dari plan
        const plan = await import('../ptsessionplan/ptsessionplan.repository.js').then(mod => mod.ptSessionPlanRepository.findById(pt_session_plan_id));
        if (!plan) {
          return res.status(404).json({ message: 'PT session plan not found' });
        }
        const minutes = plan.minutes_per_session || 60;
        const startDate = new Date(booking_start);
        const endDate = new Date(startDate.getTime() + minutes * 60000);

        // Cek bentrok slot
        const conflict = await personalTrainerSessionRepository.findConflict(user_pt_id, startDate, endDate);
        if (conflict) {
          return res.status(409).json({ message: 'Slot waktu sudah dibooking untuk trainer ini.' });
        }

        const newSession = await personalTrainerSessionRepository.create({
          pt_session_plan_id: Number(pt_session_plan_id),
          user_member_id: Number(user_member_id),
          user_pt_id: Number(user_pt_id),
          join_date: new Date(),
          status: 'aktif',
          booking_start: startDate,
          booking_end: endDate,
          created_by: user?.name || null,
          updated_by: user?.name || null,
        });
        res.status(201).json(newSession);
    } catch (err) {
      res.status(500).json({ message: err.message });
    }
  },
};
