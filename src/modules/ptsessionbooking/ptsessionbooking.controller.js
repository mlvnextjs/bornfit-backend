import { ptsessionBookingRepository } from './ptsessionbooking.repository.js';
import { success, error, cleanPrismaError } from '../../utils/apiResponse.js';
import prisma from '../../config/database.js';

export const ptsessionBookingController = {
  getAll: async (req, res) => {
      try {
        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 10;
        const search = req.query.search;
        let result;
        if (search) {
          result = await ptsessionBookingRepository.findBySearchPaginated(search, { page, limit });
        } else {
          result = await ptsessionBookingRepository.findAllPaginated({ page, limit });
        }
        return success(res, 'PT session bookings paginated fetched', result);
      } catch (err) {
        return error(res, cleanPrismaError(err), null, 500);
      }
  },

  getAllPaginated: async (req, res) => {
    try {
      const page = parseInt(req.query.page) || 1;
      const limit = parseInt(req.query.limit) || 10;
      const search = req.query.search;
      let result;
      if (search) {
        result = await ptsessionBookingRepository.findBySearchPaginated(search, { page, limit });
      } else {
        result = await ptsessionBookingRepository.findAllPaginated({ page, limit });
      }
      return success(res, 'PT session bookings paginated fetched', result);
    } catch (err) {
      return error(res, cleanPrismaError(err), null, 500);
    }
  },

  getById: async (req, res) => {
    try {
      const booking = await ptsessionBookingRepository.findById(req.params.id);
      if (!booking) return error(res, 'Booking not found', null, 404);
      return success(res, 'PT session booking fetched', booking);
    } catch (err) {
      return error(res, cleanPrismaError(err), null, 500);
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
        return error(res, 'User has not created any PersonalTrainerSession, cannot book.', null, 400);
      }
      // Ambil PersonalTrainerSession
      const ptSession = await prisma.personalTrainerSession.findUnique({ where: { id: personal_trainer_session_id } });
      if (!ptSession) return error(res, 'PersonalTrainerSession not found', null, 400);
      const pt_session_plan_id = ptSession.pt_session_plan_id;
      // Cek plan booking harus sama dengan plan di PTSession
      // Hitung jumlah booking aktif user pada plan ini
      const plan = await prisma.pTSessionPlan.findUnique({ where: { id: pt_session_plan_id } });
      if (!plan) return error(res, 'PT Session Plan not found', null, 400);

      // Validasi booking hanya bisa dilakukan saat session aktif
      const startDate = new Date(ptSession.start_date);
      const endDate = new Date(ptSession.end_date);
      const bookingStart = new Date(booking_time);
      if (bookingStart < startDate) {
        return error(res, 'Session not yet active, cannot book before start_date.', null, 400);
      }
      if (bookingStart > endDate) {
        return error(res, 'Session expired, cannot book.', null, 400);
      }

      // Validasi bentrok waktu booking
      const minutes = plan.minutes_per_session;
      const bookingEnd = new Date(bookingStart.getTime() + minutes * 60 * 1000 + 1000); // +1 detik
      const overlapBooking = await prisma.pTSessionBooking.findFirst({
        where: {
          user_member_id,
          personal_trainer_session_id,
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
        return error(res, 'Booking time overlaps with another session for this plan.', null, 409);
      }
      const activeBookings = await prisma.pTSessionBooking.count({
        where: {
          user_member_id,
          personal_trainer_session_id,
          status: { in: ['booked', 'completed'] },
        },
      });
      if (['booked', 'completed'].includes(status) && activeBookings >= plan.max_session) {
        return error(res, 'Session quota for this plan is exhausted', null, 400);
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
        return error(res, 'There is already an active booking for this time, plan, and trainer', null, 409);
      }
      // Buat booking
      const booking = await ptsessionBookingRepository.create({
        user_member_id,
        pt_session_plan_id,
        personal_trainer_session_id,
        booking_time,
        status,
      });
      return success(res, 'PT session booking created successfully', booking, 201);
    } catch (err) {
      return error(res, cleanPrismaError(err), null, 500);
    }
  },

  update: async (req, res) => {
    try {
      const { personal_trainer_session_id, booking_time, status, user_member_id } = req.body;
      // Jika status diubah menjadi cancelled, lewati semua validasi quota dan bentrok waktu
      if (status === 'cancelled' || status === 'completed') {
        const updated = await ptsessionBookingRepository.update(req.params.id, {
          ...req.body,
        });
        return success(res, 'PT session booking updated successfully', updated);
      }
      // ...existing code (validasi booking seperti sebelumnya)...
      // Ambil PersonalTrainerSession terbaru
      const ptSession = await prisma.personalTrainerSession.findUnique({ where: { id: personal_trainer_session_id } });
      if (!ptSession) return error(res, 'PersonalTrainerSession not found', null, 400);
      const pt_session_plan_id = ptSession.pt_session_plan_id;
      // Ambil plan terbaru
      const plan = await prisma.pTSessionPlan.findUnique({ where: { id: pt_session_plan_id } });
      if (!plan) return error(res, 'PT Session Plan not found', null, 400);

      // Validasi booking hanya bisa dilakukan saat session aktif
      const startDate = new Date(ptSession.start_date);
      const endDate = new Date(ptSession.end_date);
      const bookingStart = new Date(booking_time);
      if (bookingStart < startDate) {
        return error(res, 'Session not yet active, cannot book before start_date.', null, 400);
      }
      if (bookingStart > endDate) {
        return error(res, 'Session expired, cannot book.', null, 400);
      }

      // Validasi bentrok waktu booking
      const minutes = plan.minutes_per_session;
      const bookingEnd = new Date(bookingStart.getTime() + minutes * 60 * 1000 + 1000); // +1 detik
      const overlapBooking = await prisma.pTSessionBooking.findFirst({
        where: {
          user_member_id,
          personal_trainer_session_id,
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
        return error(res, 'Booking time overlaps with another session for this plan.', null, 409);
      }
      // Hitung quota hanya jika user membuat booking baru, bukan edit waktu booking
      const currentBooking = await prisma.pTSessionBooking.findUnique({ where: { id: Number(req.params.id) } });
      const activeBookings = await prisma.pTSessionBooking.count({
        where: {
          user_member_id,
          personal_trainer_session_id,
          status: 'booked',
        },
      });
      // Jika user mengubah waktu booking, quota tidak bertambah
      if (!currentBooking || (activeBookings >= plan.max_session && currentBooking.status !== 'booked')) {
        return error(res, 'Session quota for this plan is exhausted', null, 400);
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
        return error(res, 'There is already an active booking for this time, plan, and trainer', null, 409);
      }
      // Update booking dengan plan id terbaru
      const updated = await ptsessionBookingRepository.update(req.params.id, {
        ...req.body,
        pt_session_plan_id,
      });
      return success(res, 'PT session booking updated successfully', updated);
    } catch (err) {
      return error(res, cleanPrismaError(err), null, 500);
    }
  },

  delete: async (req, res) => {
    try {
      await ptsessionBookingRepository.delete(req.params.id);
      return success(res, 'PT session booking deleted', null);
    } catch (err) {
      return error(res, cleanPrismaError(err), null, 500);
    }
  },
};
