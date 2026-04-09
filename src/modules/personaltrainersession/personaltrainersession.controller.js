import { personalTrainerSessionRepository } from './personaltrainersession.repository.js';
import { success, error, cleanPrismaError } from '../../utils/apiResponse.js';
import { formatTanggal } from '../../utils/format.js';
import { logAudit, getClientIp, getUserAgent } from '../../utils/auditLogger.js';
import { calculateEndDate } from '../../utils/ptSessionHelper.js';
import { ptsessionBookingRepository } from '../ptsessionbooking/ptsessionbooking.repository.js';
import { transactionRepository } from '../transaction/transaction.repository.js';
import { generateInvoicePDF } from '../../utils/invoiceGenerator.js';
import { emailService } from '../../utils/emailService.js';
import { logAndRespond } from '../../utils/logAndRespond.js';
import { updatePTSessionStatusCron } from '../../cron/updatePTSessionStatus.js';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const personalTrainerSessionController = {
  getAll: async (req, res) => {
      try {
        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 10;
        const search = req.query.search;
        let result;
        if (search) {
          result = await personalTrainerSessionRepository.findBySearchPaginated(search, { page, limit });
        } else {
          result = await personalTrainerSessionRepository.findAllPaginated({ page, limit });
        }
        
        if (result.sessions) {
          for (const session of result.sessions) {
            try {
              const totalBooking = await ptsessionBookingRepository.findByPTSessionIDStatus(session.id, ['booked', 'completed']);
              session.remaining_session = session.pt_session_plan ? session.pt_session_plan.max_session - totalBooking : 0;
              session.remaining_session = session.remaining_session < 0 ? 0 : session.remaining_session;
            } catch (e) {
              console.log("ERROR IN LOOP:", e);
            }
          }
        }

        return await logAndRespond({
          res,
          success: true,
          message: 'PT sessions paginated fetched',
          data: result,
          logParams: {
            action: 'fetch',
            entity: 'personal_trainer_session',
            entity_id: null,
            flag_name: `fetch PT sessions${search ? ` - search: ${search}` : ''}`,
            user_name: req.user?.name || 'system',
            user_email: req.user?.email || null,
            user_id: req.user?.id ? String(req.user?.id) : null,
            request_body: { page, limit, search },
            ip_address: getClientIp(req),
            user_agent: getUserAgent(req),
            message: `PT sessions fetched successfully${search ? ` with search term: ${search}` : ''}`,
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
            entity: 'personal_trainer_session',
            entity_id: null,
            flag_name: 'fetch PT sessions failed',
            user_name: req.user?.name || 'system',
            user_email: req.user?.email || null,
            user_id: req.user?.id ? String(req.user?.id) : null,
            request_body: { page: req.query.page, limit: req.query.limit, search: req.query.search },
            ip_address: getClientIp(req),
            user_agent: getUserAgent(req),
            message: `Failed to fetch PT sessions: ${err.message}`,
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
      const status = req.query.status;
      const userId = req.query.userId;
      let result;
      if (search) {
        result = await personalTrainerSessionRepository.findBySearchPaginated(search, { page, limit, status, userId });
      } else {
        result = await personalTrainerSessionRepository.findAllPaginated({ page, limit, status, userId });
      }
      if (result.sessions) {
       for (const session of result.sessions) {
          try {
            const totalBooking = await ptsessionBookingRepository.findByPTSessionIDStatus(session.id, ['booked', 'completed']);
            session.remaining_session = session.pt_session_plan ? session.pt_session_plan.max_session - totalBooking : 0;
            session.remaining_session = session.remaining_session < 0 ? 0 : session.remaining_session;
          } catch (e) {
            console.log("ERROR IN LOOP:", e);
          }
        }
      }

      return await logAndRespond({
        res,
        success: true,
        message: 'PT sessions paginated fetched',
        data: result,
        logParams: {
          action: 'fetch',
          entity: 'personal_trainer_session',
          entity_id: null,
          flag_name: `fetch PT sessions paginated${search ? ` - search: ${search}` : ''}`,
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id ? String(req.user?.id) : null,
          request_body: { page, limit, search, status },
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `PT sessions fetched successfully with pagination${search ? ` and search term: ${search}` : ''}`,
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
          entity: 'personal_trainer_session',
          entity_id: null,
          flag_name: 'fetch PT sessions paginated failed',
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id ? String(req.user?.id) : null,
          request_body: { page: req.query.page, limit: req.query.limit, search: req.query.search },
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `Failed to fetch paginated PT sessions: ${err.message}`,
        },
        statusCode: 500
      });
    }
  },
  getLatestActiveByMemberId: async (req, res) => {
    try {
      const { user_member_id } = req.params;
      const session = await personalTrainerSessionRepository.findLatestActiveByMemberId(user_member_id);
      
      if (!session) {
        return await logAndRespond({
          res,
          success: false,
          message: 'No active PT session found for this member',
          data: null,
          logParams: {
            action: 'fetch',
            entity: 'personal_trainer_session',
            entity_id: null,
            flag_name: 'fetch latest active PT session failed - not found',
            user_name: req.user?.name || 'system',
            user_email: req.user?.email || null,
            user_id: req.user?.id ? String(req.user?.id) : null,
            request_body: { user_member_id },
            ip_address: getClientIp(req),
            user_agent: getUserAgent(req),
            message: `No active PT session found for member ID: ${user_member_id}`,
          },
          statusCode: 404
        });
      }

      try {
        const plan = session.pt_session_plan;
        const totalBooking = await ptsessionBookingRepository.findByPTSessionIDStatus(session.id, ['booked', 'completed']);
        session.remaining_session = plan ? plan.max_session - totalBooking : 0;
        session.remaining_session = session.remaining_session < 0 ? 0 : session.remaining_session;
      } catch (e) {
        console.log("ERROR CALCULATING REMAINING SESSION:", e);
      }

      return await logAndRespond({
        res,
        success: true,
        message: 'Latest active PT session fetched',
        data: session,
        logParams: {
          action: 'fetch',
          entity: 'personal_trainer_session',
          entity_id: session.id,
          flag_name: `fetch latest active PT session: ${session.name}`,
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id ? String(req.user?.id) : null,
          request_body: { user_member_id },
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `Latest active PT session fetched successfully: ${session.name} for member ID: ${user_member_id}`,
          response_data: session,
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
          entity: 'personal_trainer_session',
          entity_id: null,
          flag_name: 'fetch latest active PT session failed',
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id ? String(req.user?.id) : null,
          request_body: { user_member_id: req.params.user_member_id },
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `Failed to fetch latest active PT session: ${err.message}`,
        },
        statusCode: 500
      });
    }
  },
  
  getLatestByMemberId: async (req, res) => {
    try {
      const { user_member_id } = req.params;
      const session = await personalTrainerSessionRepository.findLatestByMemberId(user_member_id);
      
      if (!session) {
        return await logAndRespond({
          res,
          success: false,
          message: 'No PT session found for this member',
          data: null,
          logParams: {
            action: 'fetch',
            entity: 'personal_trainer_session',
            entity_id: null,
            flag_name: 'fetch latest PT session failed - not found',
            user_name: req.user?.name || 'system',
            user_email: req.user?.email || null,
            user_id: req.user?.id ? String(req.user?.id) : null,
            request_body: { user_member_id },
            ip_address: getClientIp(req),
            user_agent: getUserAgent(req),
            message: `No PT session found for member ID: ${user_member_id}`,
          },
          statusCode: 404
        });
      }

      try {
        const plan = session.pt_session_plan;
        const totalBooking = await ptsessionBookingRepository.findByPTSessionIDStatus(session.id, ['booked', 'completed']);
        session.remaining_session = plan ? plan.max_session - totalBooking : 0;
        session.remaining_session = session.remaining_session < 0 ? 0 : session.remaining_session;
      } catch (e) {
        console.log("ERROR CALCULATING REMAINING SESSION:", e);
      }

      return await logAndRespond({
        res,
        success: true,
        message: 'Latest PT session fetched',
        data: session,
        logParams: {
          action: 'fetch',
          entity: 'personal_trainer_session',
          entity_id: session.id,
          flag_name: `fetch latest PT session: ${session.name}`,
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id ? String(req.user?.id) : null,
          request_body: { user_member_id },
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `Latest PT session fetched successfully: ${session.name} for member ID: ${user_member_id}`,
          response_data: session,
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
          entity: 'personal_trainer_session',
          entity_id: null,
          flag_name: 'fetch latest PT session failed',
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id ? String(req.user?.id) : null,
          request_body: { user_member_id: req.params.user_member_id },
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `Failed to fetch latest PT session: ${err.message}`,
        },
        statusCode: 500
      });
    }
  },
  
  getById: async (req, res) => {
    try {
      const session = await personalTrainerSessionRepository.findById(req.params.id);
      if (!session) {
        return await logAndRespond({
          res,
          success: false,
          message: 'Session not found',
          data: null,
          logParams: {
            action: 'fetch',
            entity: 'personal_trainer_session',
            entity_id: req.params.id,
            flag_name: 'fetch PT session by ID failed - not found',
            user_name: req.user?.name || 'system',
            user_email: req.user?.email || null,
            user_id: req.user?.id ? String(req.user?.id) : null,
            request_body: req.params,
            ip_address: getClientIp(req),
            user_agent: getUserAgent(req),
            message: `PT session not found with ID: ${req.params.id}`,
          },
          statusCode: 404
        });
      }

      try {
        const plan = session.pt_session_plan;
        const totalBooking = await ptsessionBookingRepository.findByPTSessionIDStatus(session.id, ['booked', 'completed']);
        session.remaining_session = plan ? plan.max_session - totalBooking : 0;
        session.remaining_session = session.remaining_session < 0 ? 0 : session.remaining_session;
      } catch (e) {
        console.log("ERROR CALCULATING REMAINING SESSION:", e);
      }

      return await logAndRespond({
        res,
        success: true,
        message: 'PT session fetched',
        data: session,
        logParams: {
          action: 'fetch',
          entity: 'personal_trainer_session',
          entity_id: req.params.id,
          flag_name: `fetch PT session by ID: ${session.name}`,
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id ? String(req.user?.id) : null,
          request_body: req.params,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `PT session fetched successfully: ${session.name}`,
          response_data: session,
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
          entity: 'personal_trainer_session',
          entity_id: req.params.id,
          flag_name: 'fetch PT session by ID failed',
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id ? String(req.user?.id) : null,
          request_body: req.params,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `Failed to fetch PT session by ID: ${err.message}`,
        },
        statusCode: 500
      });
    }
  },
  getByMemberId: async (req, res) => {
    try {
      const { user_member_id } = req.params;
      const page = parseInt(req.query.page) || 1;
      const limit = parseInt(req.query.limit) || 10;
      const search = req.query.search;
      let result;
      if (search) {
        result = await personalTrainerSessionRepository.findByMemberIdSearchPaginated(user_member_id, search, { page, limit });
      } else {
        result = await personalTrainerSessionRepository.findByMemberId(user_member_id, { page, limit });
      }
      if (result.sessions) {
        for (const session of result.sessions) {
          try {
            const totalBooking = await ptsessionBookingRepository.findByPTSessionIDStatus(session.id, ['booked', 'completed']);
            session.remaining_session = session.pt_session_plan ? session.pt_session_plan.max_session - totalBooking : 0;
            session.remaining_session = session.remaining_session < 0 ? 0 : session.remaining_session;
          } catch (e) {
            console.log("ERROR IN LOOP:", e);
          }
        }
      }
      return await logAndRespond({
        res,
        success: true,
        message: 'PT sessions by member fetched',
        data: result,
        logParams: {
          action: 'fetch',
          entity: 'personal_trainer_session',
          entity_id: null,
          flag_name: `fetch PT sessions by member ID: ${user_member_id}${search ? ` - search: ${search}` : ''}`,
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id ? String(req.user?.id) : null,
          request_body: { user_member_id, page, limit, search },
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `PT sessions fetched successfully for member ${user_member_id}${search ? ` with search term: ${search}` : ''}`,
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
          entity: 'personal_trainer_session',
          entity_id: null,
          flag_name: 'fetch PT sessions by member ID failed',
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id ? String(req.user?.id) : null,
          request_body: { user_member_id: req.params.user_member_id, page: req.query.page, limit: req.query.limit, search: req.query.search },
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `Failed to fetch PT sessions by member ID: ${err.message}`,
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
      data.created_by = auth_user_id;
      data.updated_by = auth_user_id;

      const nowUtc = new Date();
      const nowWib = new Date(nowUtc.getTime() + 7 * 60 * 60 * 1000);
      data.created_at = nowWib;
      data.updated_at = nowWib;
      data.join_date = nowWib;

      let planName = '';
      let ptName = '';
      let memberName = '';
      let plan = null;
      if (data.pt_session_plan_id) {
        plan = await import('../ptsessionplan/ptsessionplan.repository.js').then(mod => mod.ptSessionPlanRepository.findById(data.pt_session_plan_id));
        planName = plan?.name || '';
      }
      if (data.user_pt_id) {
        const pt = await import('../user/user.repository.js').then(mod => mod.userRepository.findById(data.user_pt_id));
        ptName = pt?.name || '';
      }
      if (data.user_member_id) {
        const member = await import('../user/user.repository.js').then(mod => mod.userRepository.findById(data.user_member_id));
        memberName = member?.name || '';
      }      

      // Hitung end_date otomatis dari start_date + durasi plan menggunakan helper
      let startDate = data.start_date ? new Date(data.start_date) : new Date();
      let endDate = new Date(startDate);
      if (plan) {
        endDate = calculateEndDate(startDate, plan);
      }
      if (data.extra_duration_days) {
        endDate.setDate(endDate.getDate() + Number(data.extra_duration_days));
      }
      data.start_date = startDate;
      data.end_date = endDate;
      
      // Auto-set status berdasarkan start_date dan end_date
      const now = new Date();
      if (startDate > now) {
        // Start date di masa depan
        data.status = 'pending';
      } else if (now > endDate) {
        // Sudah melewati end date
        data.status = 'expired';
      } else {
        // Sedang aktif (start_date <= now <= end_date)
        data.status = 'active';
      }
      
      data.name = `${planName} - ${ptName} (${formatTanggal(startDate)} - ${formatTanggal(endDate)})`;

      // Generate qr_code: planname_membername_timestamptz
      const timestamp = new Date().toISOString();
      data.qr_code = `ptsession_${planName}_${memberName}_${timestamp}`;

      const newSession = await personalTrainerSessionRepository.create(data);
      
      // Auto-generate Invoice and send via email
      try {
        // Get full user and trainer data
        const memberUser = await import('../user/user.repository.js').then(mod => mod.userRepository.findById(data.user_member_id));
        const trainerUser = await import('../user/user.repository.js').then(mod => mod.userRepository.findById(data.user_pt_id));
        
        // Create transaction record
        const transaction = await transactionRepository.createPTSessionTransaction({
          ptSession: newSession,
          ptSessionPlan: plan,
          user: memberUser,
          trainerUser: trainerUser,
          adminName: user?.name || 'Admin',
          adminEmail: user?.email || process.env.ADMIN_EMAIL || 'admin@bornfitgym.com',
          createdBy: auth_user_id,
          updatedBy: auth_user_id,
          createdAt: nowWib,
          updatedAt: nowWib,
        });
        
        // Generate Invoice PDF
        const invoiceDir = path.join(__dirname, '../../../uploads/invoices');
        if (!fs.existsSync(invoiceDir)) {
          fs.mkdirSync(invoiceDir, { recursive: true });
        }
        const invoicePath = path.join(invoiceDir, `invoice_${transaction.invoice_number.replace(/\//g, '_')}_${Date.now()}.pdf`);
        await generateInvoicePDF(transaction, memberUser, invoicePath);
        
        // Send to member if email exists
        if (memberUser.email) {
          await emailService.sendInvoice({
            email: memberUser.email,
            userName: memberUser.name,
            invoicePath: invoicePath,
            invoiceNumber: transaction.invoice_number,
          });
        }
        
        // Send to admin (hardcoded + current logged-in admin)
        const adminEmails = [
          process.env.ADMIN_EMAIL || 'admin@bornfitgym.com',
        ];
        
        if (user?.email && !adminEmails.includes(user.email)) {
          adminEmails.push(user.email);
        }
        
        for (const adminEmail of adminEmails) {
          await emailService.sendInvoice({
            email: adminEmail,
            userName: 'Admin',
            memberName: memberUser.name,
            invoicePath: invoicePath,
            invoiceNumber: transaction.invoice_number,
            includeDocx: true,
            isAdminCopy: true,
          });
        }
        
        // Clean up files after sending
        setTimeout(() => {
          try {
            if (fs.existsSync(invoicePath)) fs.unlinkSync(invoicePath);
          } catch (err) {
            console.error('Error cleaning up files:', err);
          }
        }, 5000);
        
        console.log('PT Session Invoice sent successfully');
      } catch (emailError) {
        console.error('Error generating/sending PT session invoice:', emailError);
        // Don't fail the PT session creation if email fails
      }
      
      return await logAndRespond({
        res,
        success: true,
        message: 'PT session created successfully',
        data: newSession,
        logParams: {
          action: 'insert',
          entity: 'personal_trainer_session',
          entity_id: String(newSession.id),
          flag_name: `create PT session for member: ${memberName} with trainer: ${ptName}`,
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: auth_user_id,
          request_body: req.body,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `PT session created successfully for member: ${memberName} with trainer: ${ptName}`,
          response_data: newSession,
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
          entity: 'personal_trainer_session',
          entity_id: null,
          flag_name: 'create PT session failed',
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id ? String(req.user?.id) : null,
          request_body: req.body,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `Failed to create PT session: ${err.message}`,
        },
        statusCode: 500
      });
    }
  },
  update: async (req, res) => {
    try {
          const user = req.user;
          const isAdmin = String(user?.role || '').toLowerCase() === 'admin';
          const auth_user_id = req.user?.id ? String(req.user?.id) : null;
          const nowUtc = new Date();
          const nowWib = new Date(nowUtc.getTime() + 7 * 60 * 60 * 1000);
          const data = { ...req.body, updated_by: auth_user_id, updated_at: nowWib };
          const manualEndDateOverride =
            isAdmin &&
            (
              req.body?.manual_end_date_override === true ||
              req.body?.manual_end_date_override === 'true' ||
              req.body?.manual_end_date_override === 1 ||
              req.body?.manual_end_date_override === '1'
            );

          // Jangan simpan field kontrol override ke tabel.
          delete data.manual_end_date_override;

          const oldSession = await personalTrainerSessionRepository.findById(req.params.id);
          let planName = '';
          let ptName = '';
          let memberName = '';
          if (data.pt_session_plan_id) {
            const plan = await import('../ptsessionplan/ptsessionplan.repository.js').then(mod => mod.ptSessionPlanRepository.findById(data.pt_session_plan_id));
            planName = plan?.name || '';
          }
          if (data.user_pt_id) {
            const pt = await import('../user/user.repository.js').then(mod => mod.userRepository.findById(data.user_pt_id));
            ptName = pt?.name || '';
          }
          if (data.user_member_id) {
            const member = await import('../user/user.repository.js').then(mod => mod.userRepository.findById(data.user_member_id));
            memberName = member?.name || '';
          }
          data.name = `${planName} - ${ptName}`;

          const planChanged = data.pt_session_plan_id && data.pt_session_plan_id != oldSession.pt_session_plan_id;
          const memberChanged = data.user_member_id && data.user_member_id != oldSession.user_member_id;
          const startDateChanged = data.start_date && new Date(data.start_date).getTime() !== new Date(oldSession.start_date).getTime();
          const requestedEndDate = data.end_date ? new Date(data.end_date) : null;
          const hasValidManualEndDate =
            manualEndDateOverride &&
            requestedEndDate &&
            !Number.isNaN(requestedEndDate.getTime());

          const applyStatusFromRange = (startDate, endDate) => {
            const now = new Date();
            if (startDate > nowWib) {
              data.status = 'pending';
            } else if (now > endDate) {
              data.status = 'expired';
            } else {
              data.status = 'active';
            }
          };
          
          // Hitung end_date otomatis jika start_date atau plan diubah menggunakan helper
          if ((data.start_date || planChanged) && data.pt_session_plan_id) {
            const plan = await import('../ptsessionplan/ptsessionplan.repository.js').then(mod => mod.ptSessionPlanRepository.findById(data.pt_session_plan_id));
            if (plan) {
              const timestamp = new Date().toISOString();
              data.qr_code = `ptsession_${planName}_${memberName}_${timestamp}`;
              const startDate = data.start_date ? new Date(data.start_date) : new Date(oldSession.start_date);
              data.end_date = hasValidManualEndDate ? requestedEndDate : calculateEndDate(startDate, plan);
              applyStatusFromRange(startDate, data.end_date);
            }
          } else if (startDateChanged || planChanged) {
            // Jika hanya start_date yang berubah (tanpa plan_id di request body), 
            // tetap hitung ulang menggunakan plan yang sudah ada
            const plan = await import('../ptsessionplan/ptsessionplan.repository.js').then(mod => mod.ptSessionPlanRepository.findById(oldSession.pt_session_plan_id));
            if (plan) {
              const startDate = data.start_date ? new Date(data.start_date) : new Date(oldSession.start_date);
              data.end_date = hasValidManualEndDate ? requestedEndDate : calculateEndDate(startDate, plan);
              applyStatusFromRange(startDate, data.end_date);
            }
          } else if (hasValidManualEndDate) {
            // Kasus admin hanya ingin extend/revise end_date tanpa ubah plan/start_date.
            const startDate = data.start_date ? new Date(data.start_date) : new Date(oldSession.start_date);
            data.end_date = requestedEndDate;
            applyStatusFromRange(startDate, data.end_date);
          }

          const updated = await personalTrainerSessionRepository.update(req.params.id, data);
          
          const changes = {
            before: oldSession,
            after: updated,
          };
          return await logAndRespond({
            res,
            success: true,
            message: 'PT session updated successfully',
            data: updated,
            logParams: {
              action: 'update',
              entity: 'personal_trainer_session',
              entity_id: String(updated.id),
              flag_name: `update PT session: ${updated.name}`,
              user_name: req.user?.name || 'system',
              user_email: req.user?.email || null,
              user_id: auth_user_id,
              request_body: req.body,
              changes,
              ip_address: getClientIp(req),
              user_agent: getUserAgent(req),
              message: `PT session updated successfully: ${updated.name}`,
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
          entity: 'personal_trainer_session',
          entity_id: req.params.id,
          flag_name: 'update PT session failed',
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id ? String(req.user?.id) : null,
          request_body: req.body,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `Failed to update PT session: ${err.message}`,
        },
        statusCode: 500
      });
    }
  },
  delete: async (req, res) => {
    try {
      const existing = await personalTrainerSessionRepository.findById(req.params.id);
      if (!existing) {
        return res.status(404).json({ message: 'PT session not found' });
      }
      
      await personalTrainerSessionRepository.softDelete(req.params.id, req.user?.id || 'system');

      return await logAndRespond({
        res,
        success: true,
        message: 'PT session deleted successfully',
        data: { message: 'Session deleted' },
        logParams: {
          action: 'delete',
          entity: 'personal_trainer_session',
          entity_id: req.params.id,
          flag_name: `delete PT session: ${existing.name}`,
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id ? String(req.user?.id) : null,
          request_body: { id: req.params.id, deleted_at: new Date(), deleted_by: req.user?.id ? String(req.user?.id) : 'system' },
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `PT session soft deleted successfully: ${existing.name}`,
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
          entity: 'personal_trainer_session',
          entity_id: req.params.id,
          flag_name: 'delete PT session failed',
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id ? String(req.user?.id) : null,
          request_body: { id: req.params.id },
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `Failed to delete PT session: ${err.message}`,
        },
        statusCode: 500
      });
    }
  },
  book: async (req, res) => {
    try {
      const user = req.user; // dari authenticateJWT
      const nowUtc = new Date();
      const nowWib = new Date(nowUtc.getTime() + 7 * 60 * 60 * 1000);
      const auth_user_id = req.user?.id ? String(req.user?.id) : null;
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
          status: 'active',
          booking_start: startDate,
          booking_end: endDate,
          created_at: nowWib,
          created_by: auth_user_id,
          updated_by: auth_user_id,
          updated_at: nowWib,
        });

        return await logAndRespond({
          res,
          success: true,
          message: 'PT session booked successfully',
          data: newSession,
          logParams: {
            action: 'insert',
            entity: 'personal_trainer_session',
            entity_id: String(newSession.id),
            flag_name: `book PT session for member: ${user_member_id} with trainer: ${user_pt_id}`,
            user_name: req.user?.name || 'system',
            user_email: req.user?.email || null,
            user_id: auth_user_id,
            request_body: req.body,
            ip_address: getClientIp(req),
            user_agent: getUserAgent(req),
            message: `PT session booked successfully for member: ${user_member_id} with trainer: ${user_pt_id}`,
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
          entity: 'personal_trainer_session',
          entity_id: null,
          flag_name: 'book PT session failed',
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id ? String(req.user?.id) : null,
          request_body: req.body,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `Failed to book PT session: ${err.message}`,
        },
        statusCode: 500
      });
    }
  },
  
  renewPTSession: async (req, res) => {
    try {
      const data = req.body;
      const user = req.user;
      
      const nowUtc = new Date();
      const nowWib = new Date(nowUtc.getTime() + 7 * 60 * 60 * 1000);
      data.created_at = nowWib;
      data.updated_at = nowWib;

      const auth_user_id = req.user?.id ? String(req.user?.id) : null;
      data.created_by = auth_user_id;
      data.updated_by = auth_user_id;

      // Ambil plan baru
      const plan = await import('../ptsessionplan/ptsessionplan.repository.js').then(mod => mod.ptSessionPlanRepository.findById(data.pt_session_plan_id));
      if (!plan) return res.status(404).json({ message: 'PT session plan not found' });
      // Ambil session sebelumnya jika ada
      let previousSession = null;
      if (data.previous_ptsession_id) {
        previousSession = await personalTrainerSessionRepository.findById(data.previous_ptsession_id);
      }
      // Logic perpanjangan: jika previousSession masih aktif, start_date = end_date previousSession
      let startDate;
      const isUpgrade = previousSession && plan.level > previousSession.pt_session_plan.level;
      if (isUpgrade && data.start_date) {
        // Upgrade: start_date dari input admin
        startDate = new Date(data.start_date);
      } else if (previousSession && previousSession.status === 'active' && new Date(previousSession.end_date) >= new Date()) {
        // Perpanjangan: start_date = end_date session lama
        startDate = new Date(previousSession.end_date);
      } else if (data.start_date) {
        // Untuk downgrade/renew, gunakan start_date dari input
        startDate = new Date(data.start_date);
      } else {
        // Default ke hari ini jika tidak ada start_date
        startDate = new Date();
      }
      let endDate = new Date(startDate);
      if (plan.duration_unit === 'day') {
        endDate.setDate(endDate.getDate() + plan.duration_value);
      } else if (plan.duration_unit === 'month') {
        endDate.setMonth(endDate.getMonth() + plan.duration_value);
      } else if (plan.duration_unit === 'year') {
        endDate.setFullYear(endDate.getFullYear() + plan.duration_value);
      }
      data.start_date = startDate;
      data.end_date = endDate;
      // Tracking previous_ptsession_id
      if (previousSession) {
        data.previous_ptsession_id = previousSession.id;
      }
      // Generate name dan qr_code
      let planName = plan?.name || '';
      let ptName = '';
      let memberName = '';
      if (data.user_pt_id) {
        const pt = await import('../user/user.repository.js').then(mod => mod.userRepository.findById(data.user_pt_id));
        ptName = pt?.name || '';
      }
      if (data.user_member_id) {
        const member = await import('../user/user.repository.js').then(mod => mod.userRepository.findById(data.user_member_id));
        memberName = member?.name || '';
      }
      data.name = `${planName} - ${ptName}`;
      const timestamp = new Date().toISOString();
      data.qr_code = `ptsession_${planName}_${memberName}_${timestamp}`;
      // Create session baru
      const newSession = await personalTrainerSessionRepository.create(data);

      return await logAndRespond({
        res,
        success: true,
        message: 'PT session renewed successfully',
        data: newSession,
        logParams: {
          action: 'insert',
          entity: 'personal_trainer_session',
          entity_id: String(newSession.id),
          flag_name: `renew PT session for member: ${memberName} with plan: ${planName}`,
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: auth_user_id,
          request_body: req.body,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `PT session renewed successfully for member: ${memberName} with plan: ${planName}`,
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
          entity: 'personal_trainer_session',
          entity_id: null,
          flag_name: 'renew PT session failed',
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id ? String(req.user?.id) : null,
          request_body: req.body,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `Failed to renew PT session: ${err.message}`,
        },
        statusCode: 500
      });
    }
  },

  updateStatusCron: async (req, res) => {
    try {
      const result = await updatePTSessionStatusCron();
      return await logAndRespond({
        res,
        success: true,
        message: 'PT session status updated',
        data: result,
        logParams: {
          action: 'update',
          entity: 'personal_trainer_session',
          entity_id: null,
          flag_name: 'update status PT session (manual hit)',
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id || null,
          request_body: req.body || null,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: 'PT session status updated successfully',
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
          action: 'update',
          entity: 'personal_trainer_session',
          entity_id: null,
          flag_name: 'update status PT session failed (cron)',
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id || null,
          request_body: req.body || null,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `Failed to update PT session status: ${err}`,
          error_code: '500',
          error_stack: err.stack,
        },
        statusCode: 500
      });
    }
  },
};
