import { checkinRepository } from './checkin.repository.js';
import { membershipRepository } from '../membership/membership.repository.js';
import { membershipPlanRepository } from '../membershipPlan/membershipPlan.repository.js';
import { personalTrainerSessionRepository } from '../personaltrainersession/personaltrainersession.repository.js';
import { ptSessionPlanRepository } from '../ptsessionplan/ptsessionplan.repository.js';
import { userRepository } from '../user/user.repository.js';
import { success, error, cleanPrismaError } from '../../utils/apiResponse.js';
import { getClientIp, getUserAgent, logError } from '../../utils/auditLogger.js';
import { logAndRespond } from '../../utils/logAndRespond.js';
import { validate as isValidUUID } from 'uuid';
import { membershipFreezeRepository } from '../membershipFreeze/membershipFreeze.repository.js';

export const checkinController = {
  // untuk menampilkan semua riwayat checkin
  getAllCheckins: async (req, res) => {
    try {
      const data = await checkinRepository.findAll();
      res.json(data);
    } catch (error) {
      res.status(500).json({ message: error.message });
    }
  },

    // untuk menampilkan riwayat checkin berdasarkan userId
    getCheckinsByUserId: async (req, res) => {
      try {
        const { userId } = req.params;
        const data = await checkinRepository.findByUserId(Number(userId));
        res.json(data);
      } catch (error) {
        res.status(500).json({ message: error.message });
      }
    },

  // untuk proses checkin via QR code
  createCheckin: async (req, res) => {
    try {
  const { qr_code, latitude, longitude } = req.body;

      // Find user by QR code
      const user = await checkinRepository.findUserByQrCode(qr_code);
      if (!user) {
        return res.status(404).json({ message: 'Member not found' });
      }

      // Find user's membership
      const membership = await checkinRepository.findMembershipByUserId(user.id);
      if (!membership) {
        return res.status(400).json({ message: 'Membership not found' });
      }

      // Validate membership is still active
      // Get current time in UTC and add +7 hours offset (WIB)
      const nowUtc = new Date();
      const nowWib = new Date(nowUtc.getTime() + 7 * 60 * 60 * 1000);
      const endDate = new Date(membership.end_date);

      const endDateAsUtc = new Date(endDate.getTime() - 7 * 60 * 60 * 1000);

      if (membership.is_active === false || endDateAsUtc  < nowUtc) {
        return res
          .status(400)
          .json({ message: 'Membership is no longer active or expired' });
      }

      // Check if membership is frozen
      if (membership.status === 'frozen') {
        return res
          .status(400)
          .json({ message: 'Membership is currently frozen. Please contact admin to unfreeze.' });
      }

      // Set created_at manually to WIB
      const checkin = await checkinRepository.create({
        user_id: user.id,
        checkin_time: nowWib,
        created_at: nowWib,
        latitude: latitude ?? null,
        longitude: longitude ?? null,
      });

      // Get user details (without password)
      const { password, ...userDetail } = user;
      res.status(201).json({
        message: `Check-in successful for ${user.name} at ${nowUtc.toLocaleString('en-US', { timeZone: 'Asia/Jakarta' })}`,
        data: {
          ...checkin,
          user: {
            ...userDetail,
            photo: userDetail.photo || null,
            membership: membership,
          },
          latitude: checkin.latitude,
          longitude: checkin.longitude,
        }
      });
    } catch (error) {
      res.status(500).json({ message: error.message });
    }
  },

  getLatestCheckinTimeByUserId: async (req, res) => {
      try {
        const { userId } = req.params;
        const data = await checkinRepository.findLatestCheckinTimeByUserId(Number(userId));
        return success(res, 'Latest Checkin Time fetched', data);
      } catch (err) {
        return error(res, cleanPrismaError(err), null, 500);
      }
    },

  checkin: async (req, res) => {
    const auth_user_id = req.user?.id ? String(req.user?.id) : null;
    try {
      const { qr_code, latitude, longitude } = req.body;
      const nowUtc = new Date();
      const nowWib = new Date(nowUtc.getTime() + 7 * 60 * 60 * 1000);
      if (!qr_code) {
        return await logAndRespond({
          res,
          success: false,
          message: 'Checkin Failed - qr_code is required',
          data: null,
          logParams: {
            action: 'checkin',
            entity: 'checkin',
            entity_id: req.params.id,
            flag_name: 'checkin - qr_code is null',
            user_name: req.user?.name || 'system',
            user_email: req.user?.email || null,
            user_id: auth_user_id,
            request_body: { ...req.body },
            ip_address: getClientIp(req),
            user_agent: getUserAgent(req),
            message: `Checkin Failed - qr_code is required`,
          },
          statusCode: 400
        });
      };

      if (!isValidUUID(qr_code)) {
        return await logAndRespond({
          res,
          success: false,
          message: 'The QR Code format is invalid',
          data: null,
          logParams: {
            action: 'checkin',
            entity: 'checkin',
            entity_id: req.params.id,
            flag_name: 'checkin - qr_code invalid format',
            user_name: req.user?.name || 'system',
            user_email: req.user?.email || null,
            user_id: auth_user_id,
            request_body: { ...req.body },
            ip_address: getClientIp(req),
            user_agent: getUserAgent(req),
            message: `Checkin Failed - The QR Code format is invalid`,
          },
          statusCode: 400
        });
      }

      // Cek member berdasarkan qr_code
      const user = await checkinRepository.findUserByQrCodeWithRole(qr_code, 'member');

      if (!user) {
        return await logAndRespond({
          res,
          success: false,
          message: 'The QR Code is not registered as an active member',
          data: null,
          logParams: {
            action: 'checkin',
            entity: 'checkin',
            entity_id: req.params.id,
            flag_name: 'checkin - qr_code not valid',
            user_name: req.user?.name || 'system',
            user_email: req.user?.email || null,
            user_id: auth_user_id,
            request_body: { ...req.body },
            ip_address: getClientIp(req),
            user_agent: getUserAgent(req),
            message: `Checkin Failed - The QR Code is not registered as an active member`,
          },
          statusCode: 404
        });
      }

      // Validasi Membership untuk data display (bukan error check dulu)
      const membership = await membershipRepository.findFirstActiveByUserId(user.id);
      const membership_freeze = await membershipRepository.findFreezeByUserId(user.id);
      
      // Jika ada freeze, return dengan status frozen tapi tetap tampilkan user data
      if (membership_freeze) {
        const { password, ...userDetail } = user;
        const membership_freeze_plan = await membershipFreezeRepository.findByMembershipId(membership_freeze?.id);
        let membershipPlan = null;
        if (membership_freeze && membership_freeze.membership_plan_id) {
          membershipPlan = await membershipPlanRepository.findById(membership_freeze.membership_plan_id);
        }
        
        const data = {
          user: {
            ...userDetail,
            photo: userDetail.photo || null,
            membership: membership_freeze || null,
            membership_plan: membershipPlan || null,
            membership_freeze_plan: membership_freeze_plan || null,
          },
          checkin_status: 'frozen',
          message: `"${user.name}" Membership is currently frozen. Please contact admin to unfreeze`
        };

        return await logAndRespond({
          res,
          success: true,
          message: `QR Code valid but membership is frozen for "${user.name}"`,
          data,
          logParams: {
            action: 'checkin',
            entity: 'checkin',
            entity_id: req.params.id,
            flag_name: 'checkin - membership status freeze (displayed)',
            user_name: req.user?.name || 'system',
            user_email: req.user?.email || null,
            user_id: auth_user_id,
            request_body: { ...req.body },
            ip_address: getClientIp(req),
            user_agent: getUserAgent(req),
            message: `Membership is frozen for ${user.name}`,
          },
          statusCode: 200
        });
      }

      // Validasi Membership
      const membershipCheck = await membershipRepository.findFirstActiveByUserId(user.id);

      if (!membershipCheck) {
        // Cek apakah ada membership dengan status pending
        const pendingMembership = await membershipRepository.findPendingByUserId(user.id);

        // Jika ada membership pending, return dengan status pending tapi tetap tampilkan user data
        if (pendingMembership) {
          const startDate = new Date(pendingMembership.start_date);
          const startDateFormatted = startDate.toLocaleDateString('en-GB', { 
            day: 'numeric', 
            month: 'long', 
            year: 'numeric' 
          });

          const { password, ...userDetail } = user;
          let membershipPlan = null;
          if (pendingMembership.membership_plan_id) {
            membershipPlan = await membershipPlanRepository.findById(pendingMembership.membership_plan_id);
          }

          const data = {
            user: {
              ...userDetail,
              photo: userDetail.photo || null,
              membership: pendingMembership,
              membership_plan: membershipPlan || null,
            },
            checkin_status: 'pending',
            message: `"${user.name}" membership is not active yet. Current status: "Pending". Membership will start on ${startDateFormatted}.`
          };

          return await logAndRespond({
            res,
            success: true,
            message: `QR Code valid but membership is pending for "${user.name}"`,
            data,
            logParams: {
              action: 'checkin',
              entity: 'checkin',
              entity_id: req.params.id,
              flag_name: 'checkin - membership status pending (displayed)',
              user_name: req.user?.name || 'system',
              user_email: req.user?.email || null,
              user_id: auth_user_id,
              request_body: { ...req.body },
              ip_address: getClientIp(req),
              user_agent: getUserAgent(req),
              message: `Membership is pending for ${user.name} (starts on ${startDateFormatted})`,
            },
            statusCode: 200
          });
        }

        const expiredMembership = await membershipRepository.findRecentExpiredByUserId(user.id);

        if (expiredMembership) {          
          const endDate = new Date(expiredMembership.end_date);
          
          // Hitung selisih hari antara sekarang dan end_date
          const diffTime = nowWib - endDate;
          const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

          const expiredDateFormatted = endDate.toLocaleDateString('en-GB', { 
              day: 'numeric', 
              month: 'long', 
              year: 'numeric' 
          });

          return await logAndRespond({
            res,
            success: false,
            message: `Check-in Failed\n"${user.name}" membership has expired ${diffDays} day${diffDays > 1 ? 's' : ''} ago on ${expiredDateFormatted}.\nPlease renew your membership to continue access.`,
            data: null,
            logParams: {
              action: 'checkin',
              entity: 'checkin',
              entity_id: req.params.id,
              flag_name: 'checkin - membership recently expired',
              user_name: req.user?.name || 'system',
              user_email: req.user?.email || null,
              user_id: auth_user_id,
              request_body: { ...req.body },
              ip_address: getClientIp(req),
              user_agent: getUserAgent(req),
              message: `Checkin Failed - Membership expired ${diffDays} days ago on ${expiredDateFormatted}`,
            },
            statusCode: 400
          });

          // Logic Jika end_date sudah lewat tapi masih dalam 2 minggu (14 hari)
          /*if (diffDays > 0 && diffDays <= 14) {
            // Format tanggal expired: 10 February 2026
            const expiredDateFormatted = endDate.toLocaleDateString('en-GB', { 
              day: 'numeric', 
              month: 'long', 
              year: 'numeric' 
            });

            return await logAndRespond({
              res,
              success: false,
              message: `Check-in Failed\nYour membership has expired ${diffDays} day${diffDays > 1 ? 's' : ''} ago on ${expiredDateFormatted}.\nPlease renew your membership to continue access.`,
              data: null,
              logParams: {
                action: 'checkin',
                entity: 'checkin',
                entity_id: req.params.id,
                flag_name: 'checkin - membership recently expired',
                user_name: req.user?.name || 'system',
                user_email: req.user?.email || null,
                user_id: auth_user_id,
                request_body: { ...req.body },
                ip_address: getClientIp(req),
                user_agent: getUserAgent(req),
                message: `Checkin Failed - Membership expired ${diffDays} days ago on ${expiredDateFormatted}`,
              },
              statusCode: 400
            });
          }*/
        }        

        return await logAndRespond({
          res,
          success: false,
          message: 'Membership not found',
          data: null,
          logParams: {
            action: 'checkin',
            entity: 'checkin',
            entity_id: req.params.id,
            flag_name: 'checkin - membership not found',
            user_name: req.user?.name || 'system',
            user_email: req.user?.email || null,
            user_id: auth_user_id,
            request_body: { ...req.body },
            ip_address: getClientIp(req),
            user_agent: getUserAgent(req),
            message: `Checkin Failed - Membership not found`,
          },
          statusCode: 404
        });
      }      

      const endDate = new Date(membership.end_date);
      // Asumsi end_date di DB disimpan sebagai WIB dan dikonversi ke UTC agar
      // perbandingan dengan nowUtc valid
      const endDateAsUtc = new Date(endDate.getTime() - 7 * 60 * 60 * 1000);       

      if (membership.is_active === false || endDateAsUtc < nowUtc) {
        return await logAndRespond({
          res,
          success: false,
          message: 'Checkin Failed - Your membership is no longer active or has expired.',
          data: null,
          logParams: {
            action: 'checkin',
            entity: 'checkin',
            entity_id: req.params.id,
            flag_name: 'checkin - membership not active / expired',
            user_name: req.user?.name || 'system',
            user_email: req.user?.email || null,
            user_id: auth_user_id,
            request_body: { ...req.body },
            ip_address: getClientIp(req),
            user_agent: getUserAgent(req),
            message: `Checkin Failed - Your membership is no longer active or has expired`,
          },
          statusCode: 400
        });
      }

      // --- PENCATATAN CHECK-IN UTAMA (HANYA SATU TABEL) ---
      const checkin = await checkinRepository.create({
        user_id: user.id,
        checkin_time: nowWib, // Simpan waktu check-in dalam WIB
        created_at: nowWib,
        latitude: latitude ?? null,
        longitude: longitude ?? null,
      });

      // --- AMBIL DATA PT SESSI TERKAIT (untuk respons) ---
      // Ambil sesi PT yang dimiliki member, yang aktif, dan belum dihapus
      const ptsessionsRaw = await personalTrainerSessionRepository.findActiveByMemberId(user.id);

      if (!ptsessionsRaw) {
        await logError({
          action: 'checkin',
          entity: 'checkin',
          entity_id: req.params.id,
          flag_name: 'checkin - ptsession not active',
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: auth_user_id,
          request_body: { ...req.body },
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `Warning checkin - Membership does not have a pt session`,
        });
      }

      const ptsessions = await Promise.all(ptsessionsRaw.map(async (ptsession) => {
          const ptplan = await ptSessionPlanRepository.findById(ptsession.pt_session_plan_id);
          const trainer = await userRepository.findById(ptsession.user_pt_id);
          
          return {
              ...ptsession,
              ptplan: ptplan || null,
              trainer: trainer ? {
                  id: trainer.id, 
                  name: trainer.name, 
                  photo: trainer.photo || null,
              } : null,
          };
      }));      

      // Ambil data membership plan
      let membershipPlan = null;
      if (membership.membership_plan_id) {
        membershipPlan = await membershipPlanRepository.findById(membership.membership_plan_id);
      }

      // Bersihkan data user dari password sebelum respons
      const { password, ...userDetail } = user;
      const message = `Check-in successful for ${user.name} on ${nowUtc.toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' })}`;
      const data = {
        ...checkin,
        user: {
          ...userDetail,
          photo: userDetail.photo || null,
            membership: membership,
            membership_plan: membershipPlan,
        },
        ptsessions: ptsessions,
        type: "membership",
      };

      return await logAndRespond({
        res,
        success: true,
        message,
        data,
        logParams: {
          action: 'checkin',
          entity: 'checkin',
          entity_id: checkin.id,
          flag_name: `checkin - Success (${user.name})`,
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: auth_user_id,
          request_body: { ...req.body },
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message,
          response_data: data,
        },
        statusCode: 201
      });
    } catch (err) {
      console.error(err);
      return await logAndRespond({
        res,
        success: false,
        message: `Error Checkin : ${err.message}`,
        data: null,
        logParams: {
          action: 'checkin',
          entity: 'checkin',
          entity_id: req.params.id,
          flag_name: 'checkin - Error',
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: auth_user_id,
          request_body: { ...req.body },
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `Error Checkin : ${err.message}`,
        },
        statusCode: 500
      });
    }
  },
};
