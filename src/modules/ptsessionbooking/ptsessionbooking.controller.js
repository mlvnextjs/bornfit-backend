import { ptsessionBookingRepository } from './ptsessionbooking.repository.js';
import { success, error, cleanPrismaError } from '../../utils/apiResponse.js';
import prisma from '../../config/database.js';
import { logAudit, getClientIp, getUserAgent } from '../../utils/auditLogger.js';
import { logAndRespond } from '../../utils/logAndRespond.js';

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
        return await logAndRespond({
          res,
          success: true,
          message: 'PT session bookings paginated fetched',
          data: result,
          logParams: {
            action: 'fetch',
            entity: 'pt_session_booking',
            entity_id: null,
            flag_name: `fetch PT session bookings${search ? ` - search: ${search}` : ''}`,
            user_name: req.user?.name || 'system',
            user_email: req.user?.email || null,
            user_id: req.user?.id ? String(req.user?.id) : null,
            request_body: { page, limit, search },
            ip_address: getClientIp(req),
            user_agent: getUserAgent(req),
            message: `PT session bookings fetched successfully${search ? ` with search term: ${search}` : ''}`,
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
            entity: 'pt_session_booking',
            entity_id: null,
            flag_name: 'fetch PT session bookings failed',
            user_name: req.user?.name || 'system',
            user_email: req.user?.email || null,
            user_id: req.user?.id ? String(req.user?.id) : null,
            request_body: { page: req.query.page, limit: req.query.limit, search: req.query.search },
            ip_address: getClientIp(req),
            user_agent: getUserAgent(req),
            message: `Failed to fetch PT session bookings: ${err.message}`,
          },
          statusCode: 500
        });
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
      return await logAndRespond({
        res,
        success: true,
        message: 'PT session bookings paginated fetched',
        data: result,
        logParams: {
          action: 'fetch',
          entity: 'pt_session_booking',
          entity_id: null,
          flag_name: `fetch PT session bookings paginated${search ? ` - search: ${search}` : ''}`,
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id ? String(req.user?.id) : null,
          request_body: { page, limit, search },
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `PT session bookings fetched successfully with pagination${search ? ` and search term: ${search}` : ''}`,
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
          entity: 'pt_session_booking',
          entity_id: null,
          flag_name: 'fetch PT session bookings paginated failed',
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id ? String(req.user?.id) : null,
          request_body: { page: req.query.page, limit: req.query.limit, search: req.query.search },
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `Failed to fetch paginated PT session bookings: ${err.message}`,
        },
        statusCode: 500
      });
    }
  },

  getById: async (req, res) => {
    try {
      const booking = await ptsessionBookingRepository.findById(req.params.id);
      if (!booking) {
        return await logAndRespond({
          res,
          success: false,
          message: 'Booking not found',
          data: null,
          logParams: {
            action: 'fetch',
            entity: 'pt_session_booking',
            entity_id: req.params.id,
            flag_name: 'fetch PT session booking by ID failed - not found',
            user_name: req.user?.name || 'system',
            user_email: req.user?.email || null,
            user_id: req.user?.id ? String(req.user?.id) : null,
            request_body: req.params,
            ip_address: getClientIp(req),
            user_agent: getUserAgent(req),
            message: `PT session booking not found with ID: ${req.params.id}`,
          },
          statusCode: 404
        });
      }
      return await logAndRespond({
        res,
        success: true,
        message: 'PT session booking fetched',
        data: booking,
        logParams: {
          action: 'fetch',
          entity: 'pt_session_booking',
          entity_id: req.params.id,
          flag_name: `fetch PT session booking by ID: ${booking.id}`,
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id ? String(req.user?.id) : null,
          request_body: req.params,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `PT session booking fetched successfully: ${booking.id}`,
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
          entity: 'pt_session_booking',
          entity_id: req.params.id,
          flag_name: 'fetch PT session booking by ID failed',
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id ? String(req.user?.id) : null,
          request_body: req.params,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `Failed to fetch PT session booking by ID: ${err.message}`,
        },
        statusCode: 500
      });
    }
  },

  create: async (req, res) => {
    try {
      const { user_member_id, personal_trainer_session_id, booking_time, status } = req.body;
      const auth_user_id = req.user?.id ? String(req.user?.id) : null;
      const created_by = auth_user_id;
      const updated_by = auth_user_id;
      const nowUtc = new Date();
      const nowWib = new Date(nowUtc.getTime() + 7 * 60 * 60 * 1000);
      const created_at = nowWib;
      const updated_at = nowWib;
      // Pastikan user_member_id sudah pernah membuat PersonalTrainerSession
      const memberSession = await prisma.personalTrainerSession.findFirst({
        where: { user_member_id }
      });
      if (!memberSession) {
        return await logAndRespond({
          res,
          success: false,
          message: 'User has not created any PersonalTrainerSession, cannot book.',
          data: null,
          logParams: {
            action: 'insert',
            entity: 'pt_session_booking',
            entity_id: null,
            flag_name: 'create PT session booking failed - no PersonalTrainerSession',
            user_name: req.user?.name || 'system',
            user_email: req.user?.email || null,
            user_id: auth_user_id,
            request_body: req.body,
            ip_address: getClientIp(req),
            user_agent: getUserAgent(req),
            message: `Failed to create PT session booking - user ${user_member_id} has no PersonalTrainerSession`,
          },
          statusCode: 400
        });
      }
      // Ambil PersonalTrainerSession
      const ptSession = await prisma.personalTrainerSession.findUnique({ where: { id: personal_trainer_session_id } });
      if (!ptSession) {
        return await logAndRespond({
          res,
          success: false,
          message: 'PersonalTrainerSession not found',
          data: null,
          logParams: {
            action: 'insert',
            entity: 'pt_session_booking',
            entity_id: null,
            flag_name: 'create PT session booking failed - PersonalTrainerSession not found',
            user_name: req.user?.name || 'system',
            user_email: req.user?.email || null,
            user_id: auth_user_id,
            request_body: req.body,
            ip_address: getClientIp(req),
            user_agent: getUserAgent(req),
            message: `Failed to create PT session booking - PersonalTrainerSession ${personal_trainer_session_id} not found`,
          },
          statusCode: 400
        });
      }
      const pt_session_plan_id = ptSession.pt_session_plan_id;
      // Cek plan booking harus sama dengan plan di PTSession
      // Hitung jumlah booking aktif user pada plan ini
      const plan = await prisma.pTSessionPlan.findUnique({ where: { id: pt_session_plan_id } });
      if (!plan) {
        return await logAndRespond({
          res,
          success: false,
          message: 'PT Session Plan not found',
          data: null,
          logParams: {
            action: 'insert',
            entity: 'pt_session_booking',
            entity_id: null,
            flag_name: 'create PT session booking failed - PT Session Plan not found',
            user_name: req.user?.name || 'system',
            user_email: req.user?.email || null,
            user_id: auth_user_id,
            request_body: req.body,
            ip_address: getClientIp(req),
            user_agent: getUserAgent(req),
            message: `Failed to create PT session booking - PT Session Plan ${pt_session_plan_id} not found`,
          },
          statusCode: 400
        });
      }

      // Validasi booking hanya bisa dilakukan saat session aktif
      const startDate = new Date(ptSession.start_date);
      const endDate = new Date(ptSession.end_date);
      const bookingStart = new Date(booking_time);
      if (bookingStart < startDate) {
        return await logAndRespond({
          res,
          success: false,
          message: 'Session not yet active, cannot book before start_date.',
          data: null,
          logParams: {
            action: 'insert',
            entity: 'pt_session_booking',
            entity_id: null,
            flag_name: 'create PT session booking failed - session not active',
            user_name: req.user?.name || 'system',
            user_email: req.user?.email || null,
            user_id: auth_user_id,
            request_body: req.body,
            ip_address: getClientIp(req),
            user_agent: getUserAgent(req),
            message: `Failed to create PT session booking - session not active (booking: ${booking_time}, start: ${ptSession.start_date})`,
          },
          statusCode: 400
        });
      }
      if (bookingStart > endDate) {
        return await logAndRespond({
          res,
          success: false,
          message: 'Session expired, cannot book.',
          data: null,
          logParams: {
            action: 'insert',
            entity: 'pt_session_booking',
            entity_id: null,
            flag_name: 'create PT session booking failed - session expired',
            user_name: req.user?.name || 'system',
            user_email: req.user?.email || null,
            user_id: auth_user_id,
            request_body: req.body,
            ip_address: getClientIp(req),
            user_agent: getUserAgent(req),
            message: `Failed to create PT session booking - session expired (booking: ${booking_time}, end: ${ptSession.end_date})`,
          },
          statusCode: 400
        });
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
        return await logAndRespond({
          res,
          success: false,
          message: 'Booking time overlaps with another session for this plan.',
          data: null,
          logParams: {
            action: 'insert',
            entity: 'pt_session_booking',
            entity_id: null,
            flag_name: 'create PT session booking failed - time overlap',
            user_name: req.user?.name || 'system',
            user_email: req.user?.email || null,
            user_id: auth_user_id,
            request_body: req.body,
            ip_address: getClientIp(req),
            user_agent: getUserAgent(req),
            message: `Failed to create PT session booking - time overlap for user ${user_member_id} at ${booking_time}`,
          },
          statusCode: 409
        });
      }
      const activeBookings = await prisma.pTSessionBooking.count({
        where: {
          user_member_id,
          personal_trainer_session_id,
          status: { in: ['booked', 'completed'] },
        },
      });
      if (['booked', 'completed'].includes(status) && activeBookings >= plan.max_session) {
        return await logAndRespond({
          res,
          success: false,
          message: 'Session quota for this plan is exhausted',
          data: null,
          logParams: {
            action: 'insert',
            entity: 'pt_session_booking',
            entity_id: null,
            flag_name: 'create PT session booking failed - quota exhausted',
            user_name: req.user?.name || 'system',
            user_email: req.user?.email || null,
            user_id: auth_user_id,
            request_body: req.body,
            ip_address: getClientIp(req),
            user_agent: getUserAgent(req),
            message: `Failed to create PT session booking - quota exhausted (${activeBookings}/${plan.max_session}) for user ${user_member_id}`,
          },
          statusCode: 400
        });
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
        return await logAndRespond({
          res,
          success: false,
          message: 'There is already an active booking for this time, plan, and trainer',
          data: null,
          logParams: {
            action: 'insert',
            entity: 'pt_session_booking',
            entity_id: null,
            flag_name: 'create PT session booking failed - conflict booking',
            user_name: req.user?.name || 'system',
            user_email: req.user?.email || null,
            user_id: auth_user_id,
            request_body: req.body,
            ip_address: getClientIp(req),
            user_agent: getUserAgent(req),
            message: `Failed to create PT session booking - conflict booking for user ${user_member_id} at ${booking_time}`,
          },
          statusCode: 409
        });
      }
      // Buat booking
      const booking = await ptsessionBookingRepository.create({
        user_member_id,
        pt_session_plan_id,
        personal_trainer_session_id,
        booking_time,
        status,
        created_by,
        updated_by,
        created_at,
        updated_at
      });
      
      // Get member name for audit log
      const member = await prisma.user.findUnique({ where: { id: user_member_id } });
      
      return await logAndRespond({
        res,
        success: true,
        message: 'PT session booking created successfully',
        data: booking,
        logParams: {
          action: 'insert',
          entity: 'pt_session_booking',
          entity_id: String(booking.id),
          flag_name: `create PT session booking for user: ${member?.name || user_member_id}`,
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: auth_user_id,
          request_body: req.body,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `PT session booking created successfully for user: ${member?.name || user_member_id}`,
          response_data: booking,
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
          entity: 'pt_session_booking',
          entity_id: null,
          flag_name: 'create PT session booking failed',
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id ? String(req.user?.id) : null,
          request_body: req.body,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `Failed to create PT session booking: ${err.message}`,
        },
        statusCode: 500
      });
    }
  },

  update: async (req, res) => {
    try {
      const { personal_trainer_session_id, booking_time, status, user_member_id } = req.body;
      const auth_user_id = req.user?.id ? String(req.user?.id) : null;
      const nowUtc = new Date();
      const nowWib = new Date(nowUtc.getTime() + 7 * 60 * 60 * 1000);

      const existing = await ptsessionBookingRepository.findById(req.params.id);
      if (!existing) {
        return await logAndRespond({
          res,
          success: false,
          message: 'PT session booking not found',
          data: null,
          logParams: {
            action: 'update',
            entity: 'pt_session_booking',
            entity_id: req.params.id,
            flag_name: 'update PT session booking failed - not found',
            user_name: req.user?.name || 'system',
            user_email: req.user?.email || null,
            user_id: auth_user_id,
            request_body: req.body,
            ip_address: getClientIp(req),
            user_agent: getUserAgent(req),
            message: `PT session booking not found for update with ID: ${req.params.id}`,
          },
          statusCode: 404
        });
      }

      // Jika status diubah menjadi cancelled, lewati semua validasi quota dan bentrok waktu
      if (status === 'cancelled' || status === 'completed') {
        const updatePayload = {
          ...req.body,
          updated_by: auth_user_id,
          updated_at: nowWib,
        };
        const updated = await ptsessionBookingRepository.update(req.params.id, updatePayload);

        // Get member name for audit log
        const member = await prisma.user.findUnique({ where: { id: updated.user_member_id } });

        return await logAndRespond({
          res,
          success: true,
          message: 'PT session booking updated successfully',
          data: updated,
          logParams: {
            action: 'update',
            entity: 'pt_session_booking',
            entity_id: String(updated.id),
            flag_name: `update PT session booking status to ${status} for user: ${member?.name || updated.user_member_id}`,
            user_name: req.user?.name || 'system',
            user_email: req.user?.email || null,
            user_id: auth_user_id,
            request_body: req.body,
            changes: {
              before: existing,
              after: updated,
            },
            ip_address: getClientIp(req),
            user_agent: getUserAgent(req),
            message: `PT session booking status updated to ${status} for user: ${member?.name || updated.user_member_id}`,
            response_data: updated,
          },
          statusCode: 200
        });
      }
      // ...existing code (validasi booking seperti sebelumnya)...
      // Ambil PersonalTrainerSession terbaru
      const ptSession = await prisma.personalTrainerSession.findUnique({ where: { id: personal_trainer_session_id } });
      if (!ptSession) {
        return await logAndRespond({
          res,
          success: false,
          message: 'PersonalTrainerSession not found',
          data: null,
          logParams: {
            action: 'update',
            entity: 'pt_session_booking',
            entity_id: req.params.id,
            flag_name: 'update PT session booking failed - PersonalTrainerSession not found',
            user_name: req.user?.name || 'system',
            user_email: req.user?.email || null,
            user_id: auth_user_id,
            request_body: req.body,
            ip_address: getClientIp(req),
            user_agent: getUserAgent(req),
            message: `Failed to update PT session booking - PersonalTrainerSession ${personal_trainer_session_id} not found`,
          },
          statusCode: 400
        });
      }
      const pt_session_plan_id = ptSession.pt_session_plan_id;
      // Ambil plan terbaru
      const plan = await prisma.pTSessionPlan.findUnique({ where: { id: pt_session_plan_id } });
      if (!plan) {
        return await logAndRespond({
          res,
          success: false,
          message: 'PT Session Plan not found',
          data: null,
          logParams: {
            action: 'update',
            entity: 'pt_session_booking',
            entity_id: req.params.id,
            flag_name: 'update PT session booking failed - PT Session Plan not found',
            user_name: req.user?.name || 'system',
            user_email: req.user?.email || null,
            user_id: auth_user_id,
            request_body: req.body,
            ip_address: getClientIp(req),
            user_agent: getUserAgent(req),
            message: `Failed to update PT session booking - PT Session Plan ${pt_session_plan_id} not found`,
          },
          statusCode: 400
        });
      }

      // Validasi booking hanya bisa dilakukan saat session aktif
      const startDate = new Date(ptSession.start_date);
      const endDate = new Date(ptSession.end_date);
      const bookingStart = new Date(booking_time);
      if (bookingStart < startDate) {
        return await logAndRespond({
          res,
          success: false,
          message: 'Session not yet active, cannot book before start_date.',
          data: null,
          logParams: {
            action: 'update',
            entity: 'pt_session_booking',
            entity_id: req.params.id,
            flag_name: 'update PT session booking failed - session not active',
            user_name: req.user?.name || 'system',
            user_email: req.user?.email || null,
            user_id: auth_user_id,
            request_body: req.body,
            ip_address: getClientIp(req),
            user_agent: getUserAgent(req),
            message: `Failed to update PT session booking - session not active (booking: ${booking_time}, start: ${ptSession.start_date})`,
          },
          statusCode: 400
        });
      }
      if (bookingStart > endDate) {
        return await logAndRespond({
          res,
          success: false,
          message: 'Session expired, cannot book.',
          data: null,
          logParams: {
            action: 'update',
            entity: 'pt_session_booking',
            entity_id: req.params.id,
            flag_name: 'update PT session booking failed - session expired',
            user_name: req.user?.name || 'system',
            user_email: req.user?.email || null,
            user_id: auth_user_id,
            request_body: req.body,
            ip_address: getClientIp(req),
            user_agent: getUserAgent(req),
            message: `Failed to update PT session booking - session expired (booking: ${booking_time}, end: ${ptSession.end_date})`,
          },
          statusCode: 400
        });
      }

      // Validasi bentrok waktu booking
      const minutes = plan.minutes_per_session;
      const bookingEnd = new Date(bookingStart.getTime() + minutes * 60 * 1000 + 1000); // +1 detik
      const overlapBooking = await prisma.pTSessionBooking.findFirst({
        where: {
          id: { not: Number(req.params.id) },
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
        return await logAndRespond({
          res,
          success: false,
          message: 'Booking time overlaps with another session for this plan.',
          data: null,
          logParams: {
            action: 'update',
            entity: 'pt_session_booking',
            entity_id: req.params.id,
            flag_name: 'update PT session booking failed - time overlap',
            user_name: req.user?.name || 'system',
            user_email: req.user?.email || null,
            user_id: auth_user_id,
            request_body: req.body,
            ip_address: getClientIp(req),
            user_agent: getUserAgent(req),
            message: `Failed to update PT session booking - time overlap for user ${user_member_id} at ${booking_time}`,
          },
          statusCode: 409
        });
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
        return await logAndRespond({
          res,
          success: false,
          message: 'Session quota for this plan is exhausted',
          data: null,
          logParams: {
            action: 'update',
            entity: 'pt_session_booking',
            entity_id: req.params.id,
            flag_name: 'update PT session booking failed - quota exhausted',
            user_name: req.user?.name || 'system',
            user_email: req.user?.email || null,
            user_id: auth_user_id,
            request_body: req.body,
            ip_address: getClientIp(req),
            user_agent: getUserAgent(req),
            message: `Failed to update PT session booking - quota exhausted (${activeBookings}/${plan.max_session}) for user ${user_member_id}`,
          },
          statusCode: 400
        });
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
        return await logAndRespond({
          res,
          success: false,
          message: 'There is already an active booking for this time, plan, and trainer',
          data: null,
          logParams: {
            action: 'update',
            entity: 'pt_session_booking',
            entity_id: req.params.id,
            flag_name: 'update PT session booking failed - conflict booking',
            user_name: req.user?.name || 'system',
            user_email: req.user?.email || null,
            user_id: auth_user_id,
            request_body: req.body,
            ip_address: getClientIp(req),
            user_agent: getUserAgent(req),
            message: `Failed to update PT session booking - conflict booking for user ${user_member_id} at ${booking_time}`,
          },
          statusCode: 409
        });
      }
      // Update booking dengan plan id terbaru
      const updatePayload = {
        ...req.body,
        pt_session_plan_id,
        updated_by: auth_user_id,
        updated_at: nowWib,
      };
      const updated = await ptsessionBookingRepository.update(req.params.id, updatePayload);
      const member = await prisma.user.findUnique({ where: { id: updated.user_member_id } });
      return await logAndRespond({
        res,
        success: true,
        message: 'PT session booking updated successfully',
        data: updated,
        logParams: {
          action: 'update',
          entity: 'pt_session_booking',
          entity_id: String(updated.id),
          flag_name: `update PT session booking for user: ${member?.name || updated.user_member_id}`,
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: auth_user_id,
          request_body: req.body,
          changes: {
            before: currentBooking,
            after: updated,
          },
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `PT session booking updated successfully for user: ${member?.name || updated.user_member_id}`,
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
          entity: 'pt_session_booking',
          entity_id: req.params.id,
          flag_name: 'update PT session booking failed',
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id ? String(req.user?.id) : null,
          request_body: req.body,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `Failed to update PT session booking: ${err.message}`,
        },
        statusCode: 500
      });
    }
  },

  delete: async (req, res) => {
    try {
      const existing = await ptsessionBookingRepository.findById(req.params.id);
      if (!existing) {
        return await logAndRespond({
          res,
          success: false,
          message: 'PT session booking not found',
          data: null,
          logParams: {
            action: 'delete',
            entity: 'pt_session_booking',
            entity_id: req.params.id,
            flag_name: 'delete PT session booking failed - not found',
            user_name: req.user?.name || 'system',
            user_email: req.user?.email || null,
            user_id: req.user?.id ? String(req.user?.id) : null,
            request_body: { id: req.params.id },
            ip_address: getClientIp(req),
            user_agent: getUserAgent(req),
            message: `PT session booking not found for deletion with ID: ${req.params.id}`,
          },
          statusCode: 404
        });
      }
      
      await ptsessionBookingRepository.softDelete(req.params.id, req.user?.id || 'system');
      
      const member = await prisma.user.findUnique({ where: { id: existing.user_member_id } });
      return await logAndRespond({
        res,
        success: true,
        message: 'PT session booking deleted',
        data: null,
        logParams: {
          action: 'delete',
          entity: 'pt_session_booking',
          entity_id: req.params.id,
          flag_name: `delete PT session booking for user: ${member?.name || existing.user_member_id}`,
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id ? String(req.user?.id) : null,
          request_body: { id: req.params.id, deleted_at: new Date(), deleted_by: req.user?.id ? String(req.user?.id) : 'system' },
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `PT session booking soft deleted successfully for user: ${member?.name || existing.user_member_id}`,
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
          entity: 'pt_session_booking',
          entity_id: req.params.id,
          flag_name: 'delete PT session booking failed',
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id ? String(req.user?.id) : null,
          request_body: { id: req.params.id },
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `Failed to delete PT session booking: ${err.message}`,
        },
        statusCode: 500
      });
    }
  },
};
