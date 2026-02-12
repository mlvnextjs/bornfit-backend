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

      // Validasi Membership
      const membership = await membershipRepository.findFirstActiveByUserId(user.id);

      if (!membership) {
        // Cek apakah ada membership dengan status pending
        const pendingMembership = await membershipRepository.findPendingByUserId(user.id);

        // Jika ada membership pending, cek apakah tanggal hari ini dalam rentang start_date - end_date
        if (pendingMembership) {
          const nowUtc = new Date();
          const nowWib = new Date(nowUtc.getTime() + 7 * 60 * 60 * 1000);
          const startDate = new Date(pendingMembership.start_date);
          const endDate = new Date(pendingMembership.end_date);

          // Cek apakah hari ini dalam rentang membership
          if (nowWib >= startDate && nowWib <= endDate) {
            return await logAndRespond({
              res,
              success: false,
              message: 'Check-in Failed\nYour membership is not active yet.\nCurrent status: "Pending". Please contact the admin for further assistance.',
              data: null,
              logParams: {
                action: 'checkin',
                entity: 'checkin',
                entity_id: req.params.id,
                flag_name: 'checkin - membership status pending',
                user_name: req.user?.name || 'system',
                user_email: req.user?.email || null,
                user_id: auth_user_id,
                request_body: { ...req.body },
                ip_address: getClientIp(req),
                user_agent: getUserAgent(req),
                message: `Checkin Failed - Membership status is pending`,
              },
              statusCode: 400
            });
          }
        }

        const expiredMembership = await membershipRepository.findRecentExpiredByUserId(user.id);

        if (expiredMembership) {
          const nowUtc = new Date();
          const nowWib = new Date(nowUtc.getTime() + 7 * 60 * 60 * 1000);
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

        // Ambil data membership plan
        let membershipPlan = null;
        if (membership.membership_plan_id) {
          membershipPlan = await membershipPlanRepository.findById(membership.membership_plan_id);
        }

      // Penyesuaian waktu untuk zona waktu WIB (UTC + 7 jam)
      const nowUtc = new Date();
      // Hitungan untuk Waktu Indonesia Barat (WIB)
      const nowWib = new Date(nowUtc.getTime() + 7 * 60 * 60 * 1000); 

      const endDate = new Date(membership.end_date);
      // Asumsi end_date di DB disimpan sebagai WIB dan dikonversi ke UTC agar
      // perbandingan dengan nowUtc valid
      const endDateAsUtc = new Date(endDate.getTime() - 7 * 60 * 60 * 1000); 
      
      if (membership.status === 'frozen') {
        return await logAndRespond({
          res,
          success: false,
          message: 'Checkin Failed - Membership is currently frozen. Please contact admin to unfreeze',
          data: null,
          logParams: {
            action: 'checkin',
            entity: 'checkin',
            entity_id: req.params.id,
            flag_name: 'checkin - membership status freeze',
            user_name: req.user?.name || 'system',
            user_email: req.user?.email || null,
            user_id: auth_user_id,
            request_body: { ...req.body },
            ip_address: getClientIp(req),
            user_agent: getUserAgent(req),
            message: `Checkin Failed - Membership is currently frozen. Please contact admin to unfreeze`,
          },
          statusCode: 400
        });
      }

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
        // Tambahkan field ptsession_id jika ada sesi PT yang ingin dicatat 
        // secara eksplisit saat checkin. Jika tidak, biarkan null. 
        // Untuk kode ini, kita biarkan null dan ambil detail sesi PT untuk respons saja.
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
