import { checkinPTSessionRepository } from './checkinptsession.repository.js';
import { checkinRepository } from '../checkin/checkin.repository.js';
import prisma from '../../config/database.js';
import { success, error, cleanPrismaError } from '../../utils/apiResponse.js';

export const checkinPTSessionController = {
  getAllCheckinPTSessions: async (req, res) => {
    try {
      const data = await checkinPTSessionRepository.findAll();
      res.json(data);
    } catch (error) {
      res.status(500).json({ message: error.message });
    }
  },

  getCheckinPTSessionsByUserId: async (req, res) => {
    try {
      const { userId } = req.params;
      const data = await checkinPTSessionRepository.findByUserId(Number(userId));
      res.json(data);
    } catch (error) {
      res.status(500).json({ message: error.message });
    }
  },

  getAllCheckinPTSessionsV2: async (req, res) => {
    try {
      const data = await checkinRepository.findAll();
      res.json(data);
    } catch (error) {
      res.status(500).json({ message: error.message });
    }
  },

  getCheckinPTSessionsByUserIdV2: async (req, res) => {
    try {
      const { userId } = req.params;
      const data = await checkinRepository.findByUserId(Number(userId));
      res.json(data);
    } catch (error) {
      res.status(500).json({ message: error.message });
    }
  },

  getLatestCheckinTimeByUserId: async (req, res) => {
    try {
      const { userId } = req.params;
      const data = await checkinRepository.findLatestCheckinTimeByUserId(Number(userId));
      return success(res, 'Latest Checkin Time fetched', data);
    } catch (error) {
      return error(res, cleanPrismaError(error), null, 500);
    }
  },

  checkin: async (req, res) => {
    try {
      const { qr_code, latitude, longitude } = req.body;
      if (!qr_code) return res.status(400).json({ message: 'qr_code is required' });

      // Cek tipe qr_code
      if (qr_code.startsWith('member')) {
        const user = await prisma.user.findUnique({ where: { qr_code } });
        if (!user) {
          return res.status(404).json({ message: 'Member not found' });
        }
        const membership = await prisma.membership.findFirst({ where: { user_id: user.id } });
        if (!membership) {
          return res.status(400).json({ message: 'Membership not found' });
        }
        const nowUtc = new Date();
        const nowWib = new Date(nowUtc.getTime() + 7 * 60 * 60 * 1000);
        const endDate = new Date(membership.end_date);
        const endDateAsUtc = new Date(endDate.getTime() - 7 * 60 * 60 * 1000);
        if (membership.is_active === false || endDateAsUtc < nowUtc) {
          return res.status(400).json({ message: 'Membership is no longer active or expired' });
        }
        const ptsessionsRaw = await prisma.personalTrainerSession.findMany({
          where: { user_member_id: user.id, is_deleted: false },
          orderBy: { created_at: 'desc' },
        });
        const ptsessions = await Promise.all(ptsessionsRaw.map(async (ptsession) => {
          const ptplan = await prisma.pTSessionPlan.findUnique({ where: { id: ptsession.pt_session_plan_id } });
          const trainer = await prisma.user.findUnique({ where: { id: ptsession.user_pt_id } });
          return {
            ...ptsession,
            ptplan: ptplan || null,
            member: {
              ...user,
              photo: user.photo || null,
              membership: membership,
            },
            trainer: trainer ? {
              ...trainer,
              photo: trainer.photo || null,
            } : null,
          };
        }));
        const checkin = await prisma.checkin.create({
          data: {
            user_id: user.id,
            checkin_time: nowWib,
            created_at: nowWib,
            latitude: latitude ?? null,
            longitude: longitude ?? null,
          }
        });
        const { password, ...userDetail } = user;
        return res.status(201).json({
          message: `Check-in successful for ${user.name} at ${nowUtc.toLocaleString('en-US', { timeZone: 'Asia/Jakarta' })}`,
          data: {
            ...checkin,
            ptsession_id: null,
            user: {
              ...userDetail,
              photo: userDetail.photo || null,
              membership: membership,
            },
            ptsession: ptsessions,
            type: "membership",
          }
        });
      } else if (qr_code.startsWith('pt')) {
        const ptsession = await prisma.personalTrainerSession.findFirst({
          where: { qr_code, is_deleted: false, status: 'active' }
        });
        if (!ptsession) return res.status(404).json({ message: 'PT session tidak ditemukan atau tidak aktif.' });
        const user = await prisma.user.findUnique({ where: { id: ptsession.user_member_id, is_deleted: false } });
        if (!user || user.role !== 'member') return res.status(400).json({ message: 'User bukan member atau sudah dihapus.' });
        const membership = await prisma.membership.findUnique({ where: { user_id: user.id } });
        const now = new Date();
        if (!membership || !membership.is_active || membership.end_date < now) {
          return res.status(400).json({ message: 'Your membership is no longer active or has expired.' });
        }
        const nowUtc = new Date();
        const nowWib = new Date(nowUtc.getTime() + 7 * 60 * 60 * 1000);
        const checkinPT = await checkinPTSessionRepository.create({
          user_id: user.id,
          ptsession_id: ptsession.id,
          checkin_time: nowWib,
          created_at: nowWib,
          latitude: latitude ?? null,
          longitude: longitude ?? null,
        });
        const ptsessionsRaw = [ptsession];
        const ptsessions = await Promise.all(ptsessionsRaw.map(async (ptsessionItem) => {
          const ptplan = await prisma.pTSessionPlan.findUnique({ where: { id: ptsessionItem.pt_session_plan_id } });
          const trainer = await prisma.user.findUnique({ where: { id: ptsessionItem.user_pt_id } });
          return {
            ...ptsessionItem,
            ptplan: ptplan || null,
            member: {
              ...user,
              photo: user.photo || null,
              membership: membership,
            },
            trainer: trainer ? {
              ...trainer,
              photo: trainer.photo || null,
            } : null,
          };
        }));
        const { password, ...userDetail } = user;
        return res.status(201).json({
          message: `Check-in PT session berhasil untuk ${user.name} pada ${new Date().toLocaleString('en-US', { timeZone: 'Asia/Jakarta' })}`,
          data: {
            ...checkinPT,
            user: {
              ...userDetail,
              photo: userDetail.photo || null,
              membership: membership,
            },
            ptsession: ptsessions,
            type: "ptsession",
          }
        });
      } else {
        return res.status(400).json({ message: 'QR code tidak valid.' });
      }
    } catch (err) {
      res.status(500).json({ message: err.message });
    }
  },

  checkinV2: async (req, res) => {
    try {
      const { qr_code, latitude, longitude } = req.body;
      if (!qr_code) return res.status(400).json({ message: 'qr_code is required' });

      // Cek member berdasarkan qr_code
      const user = await prisma.user.findUnique({ 
          where: { qr_code, role: 'member', is_deleted: false } 
      });

      if (!user) {
        // Jika tidak ditemukan member, mungkin ini adalah QR code PT Session.
        // Kita bisa mengarahkan ke proses PT Session checkin, tetapi karena
        // Anda ingin *hanya* terinsert ke tabel checkin, kita kembali ke 
        // validasi member.
        // Opsi: Anda bisa mengeluarkan respons "QR Code tidak valid" di sini.
        // Untuk tujuan penggabungan, kita asumsikan QR code yang di-scan adalah 
        // QR code member (yang sudah dijamin unik).
        return res.status(404).json({ message: 'QR Code tidak terdaftar sebagai member aktif.' });
      }

      // Validasi Membership
      const membership = await prisma.membership.findFirst({ 
          where: { user_id: user.id } 
      });

      if (!membership) {
        return res.status(400).json({ message: 'Membership not found.' });
      }

        // Ambil data membership plan
        let membershipPlan = null;
        if (membership.membership_plan_id) {
          membershipPlan = await prisma.membershipPlan.findUnique({ where: { id: membership.membership_plan_id } });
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
        return res.status(400).json({ message: 'Membership is currently frozen. Please contact admin to unfreeze.' });
      }

      if (membership.is_active === false || endDateAsUtc < nowUtc) {
        return res.status(400).json({ message: 'Your membership is no longer active or has expired.' });
      }

      // --- PENCATATAN CHECK-IN UTAMA (HANYA SATU TABEL) ---
      const checkin = await prisma.checkin.create({
        data: {
          user_id: user.id,
          checkin_time: nowWib, // Simpan waktu check-in dalam WIB
          created_at: nowWib,
          latitude: latitude ?? null,
          longitude: longitude ?? null,
          // Tambahkan field ptsession_id jika ada sesi PT yang ingin dicatat 
          // secara eksplisit saat checkin. Jika tidak, biarkan null. 
          // Untuk kode ini, kita biarkan null dan ambil detail sesi PT untuk respons saja.
        }
      });

      // --- AMBIL DATA PT SESSI TERKAIT (untuk respons) ---
      // Ambil sesi PT yang dimiliki member, yang aktif, dan belum dihapus
      const ptsessionsRaw = await prisma.personalTrainerSession.findMany({
          where: { user_member_id: user.id, is_deleted: false, status: 'active' },
          orderBy: { created_at: 'desc' },
      });

      const ptsessions = await Promise.all(ptsessionsRaw.map(async (ptsession) => {
          const ptplan = await prisma.pTSessionPlan.findUnique({ where: { id: ptsession.pt_session_plan_id } });
          const trainer = await prisma.user.findUnique({ where: { id: ptsession.user_pt_id } });
          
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
      
      return res.status(201).json({
        message: `Check-in berhasil untuk ${user.name} pada ${nowWib.toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' })}`,
        data: {
          ...checkin,
          user: {
            ...userDetail,
            photo: userDetail.photo || null,
              membership: membership,
              membership_plan: membershipPlan,
          },
          ptsessions: ptsessions, // Mengganti ptsession dengan ptsessions (list)
          type: "membership", // Tipe utama check-in adalah membership
        }
      });

    } catch (err) {
      console.error(err);
      res.status(500).json({ message: 'Terjadi kesalahan server: ' + err.message });
    }
  },
};
