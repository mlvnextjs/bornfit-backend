import { ptsessionBookingRepository } from './ptsessionbooking.repository.js';
import prisma from '../../../config/database.js';

export const ptsessionBookingController = {
  getAll: async (req, res) => {
      try {
        const search = req.query.search;
        let bookings;
        if (search) {
          bookings = await ptsessionBookingRepository.findBySearch(search);
        } else {
          bookings = await ptsessionBookingRepository.findAll();
        }
        res.json(bookings);
      } catch (error) {
        res.status(500).json({ message: error.message });
      }
  },

  getAllPaginated: async (req, res) => {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const result = await ptsessionBookingRepository.findAllPaginated({ page, limit });
    res.json(result);
  },

  getById: async (req, res) => {
    try {
      const booking = await ptsessionBookingRepository.findById(req.params.id);
      if (!booking) return res.status(404).json({ message: 'Booking not found' });
      res.json(booking);
    } catch (error) {
      res.status(500).json({ message: error.message });
    }
  },

  create: async (req, res) => {
    try {
      const { user_member_id, personal_trainer_session_id, booking_time, status } = req.body;
      // Pastikan user_member_id sudah pernah membuat PersonalTrainerSession
      const memberSession = await prisma.personalTrainerSession.findFirst({
        where: { user_member_id }
      });
      if (!memberSession) {
        return res.status(400).json({ message: 'User has not created any PersonalTrainerSession, cannot book.' });
      }
      // Ambil PersonalTrainerSession
      const ptSession = await prisma.personalTrainerSession.findUnique({ where: { id: personal_trainer_session_id } });
      if (!ptSession) return res.status(400).json({ message: 'PersonalTrainerSession not found' });
      const pt_session_plan_id = ptSession.pt_session_plan_id;
      // Cek plan booking harus sama dengan plan di PTSession
      // Hitung jumlah booking aktif user pada plan ini
      const plan = await prisma.pTSessionPlan.findUnique({ where: { id: pt_session_plan_id } });
      if (!plan) return res.status(400).json({ message: 'PT Session Plan not found' });

      // Validasi expired: join_date + duration
      const joinDate = new Date(ptSession.join_date);
      const expiredDate = new Date(joinDate.getTime() + plan.duration * 24 * 60 * 60 * 1000);
      const now = new Date();
      if (now > expiredDate) {
        return res.status(400).json({ message: 'Session expired, cannot book.' });
      }

      // Validasi bentrok waktu booking
      const minutes = plan.minutes_per_session;
      const bookingStart = new Date(booking_time);
      const bookingEnd = new Date(bookingStart.getTime() + minutes * 60 * 1000 + 1000); // +1 detik
      const overlapBooking = await prisma.pTSessionBooking.findFirst({
        where: {
          user_member_id,
          pt_session_plan_id,
          status: 'booked',
          OR: [
            {
              booking_time: {
                gte: bookingStart,
                lt: bookingEnd
              }
            },
            {
              booking_time: {
                lte: bookingStart,
                gt: new Date(bookingStart.getTime() - minutes * 60 * 1000 - 1000)
              }
            }
          ]
        }
      });
      if (overlapBooking) {
        return res.status(409).json({ message: 'Booking time overlaps with another session for this plan.' });
      }
      const activeBookings = await prisma.pTSessionBooking.count({
        where: {
          user_member_id,
          pt_session_plan_id,
          status: 'booked',
        },
      });
      if (activeBookings >= plan.max_session) {
        return res.status(400).json({ message: 'Session quota for this plan is exhausted' });
      }
      // Cek bentrok waktu booking
      const conflict = await prisma.pTSessionBooking.findFirst({
        where: {
          user_member_id,
          pt_session_plan_id,
          personal_trainer_session_id,
          booking_time,
          status: 'booked',
        },
      });
      if (conflict) {
        return res.status(409).json({ message: 'There is already an active booking for this time, plan, and trainer' });
      }
      // Buat booking
      const booking = await ptsessionBookingRepository.create({
        user_member_id,
        pt_session_plan_id,
        personal_trainer_session_id,
        booking_time,
        status,
      });
      res.status(201).json(booking);
    } catch (error) {
      res.status(500).json({ message: error.message });
    }
  },

  update: async (req, res) => {
    try {
        const { personal_trainer_session_id, booking_time, status, user_member_id } = req.body;
        // Ambil PersonalTrainerSession terbaru
        const ptSession = await prisma.personalTrainerSession.findUnique({ where: { id: personal_trainer_session_id } });
        if (!ptSession) return res.status(400).json({ message: 'PersonalTrainerSession not found' });
        const pt_session_plan_id = ptSession.pt_session_plan_id;
        // Ambil plan terbaru
        const plan = await prisma.pTSessionPlan.findUnique({ where: { id: pt_session_plan_id } });
        if (!plan) return res.status(400).json({ message: 'PT Session Plan not found' });

        // Validasi expired: join_date + duration
        const joinDate = new Date(ptSession.join_date);
        const expiredDate = new Date(joinDate.getTime() + plan.duration * 24 * 60 * 60 * 1000);
        const now = new Date();
        if (now > expiredDate) {
          return res.status(400).json({ message: 'Session expired, cannot book.' });
        }

        // Validasi bentrok waktu booking
        const minutes = plan.minutes_per_session;
        const bookingStart = new Date(booking_time);
        const bookingEnd = new Date(bookingStart.getTime() + minutes * 60 * 1000 + 1000); // +1 detik
        const overlapBooking = await prisma.pTSessionBooking.findFirst({
          where: {
            user_member_id,
            pt_session_plan_id,
            status: 'booked',
            OR: [
              {
                booking_time: {
                  gte: bookingStart,
                  lt: bookingEnd
                }
              },
              {
                booking_time: {
                  lte: bookingStart,
                  gt: new Date(bookingStart.getTime() - minutes * 60 * 1000 - 1000)
                }
              }
            ]
          }
        });
        if (overlapBooking) {
          return res.status(409).json({ message: 'Booking time overlaps with another session for this plan.' });
        }
        const activeBookings = await prisma.pTSessionBooking.count({
          where: {
            user_member_id,
            pt_session_plan_id,
            status: 'booked',
          },
        });
        if (activeBookings >= plan.max_session) {
          return res.status(400).json({ message: 'Session quota for this plan is exhausted' });
        }
        // Cek bentrok waktu booking
        const conflict = await prisma.pTSessionBooking.findFirst({
          where: {
            user_member_id,
            pt_session_plan_id,
            personal_trainer_session_id,
            booking_time,
            status: 'booked',
          },
        });
        if (conflict) {
          return res.status(409).json({ message: 'There is already an active booking for this time, plan, and trainer' });
        }
        // Update booking dengan plan id terbaru
        const updated = await ptsessionBookingRepository.update(req.params.id, {
          ...req.body,
          pt_session_plan_id,
        });
        res.json(updated);
    } catch (error) {
      res.status(500).json({ message: error.message });
    }
  },

  delete: async (req, res) => {
    try {
      await ptsessionBookingRepository.delete(req.params.id);
      res.json({ message: 'Booking deleted successfully' });
    } catch (error) {
      res.status(500).json({ message: error.message });
    }
  },
};
