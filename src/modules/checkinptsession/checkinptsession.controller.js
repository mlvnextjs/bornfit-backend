import { checkinPTSessionRepository } from './checkinptsession.repository.js';
import prisma from '../../config/database.js';

export const checkinPTSessionController = {
  checkin: async (req, res) => {
    try {
      const { qr_code } = req.body;
      if (!qr_code) return res.status(400).json({ message: 'qr_code is required' });

      // Cek tipe qr_code
      if (qr_code.startsWith('member')) {
        // Checkin membership
        // Logic dari checkinController.createCheckin
        // Find user by QR code
        const user = await prisma.user.findUnique({ where: { qr_code } });
        if (!user) {
          return res.status(404).json({ message: 'Member not found' });
        }
        // Find user's membership
        const membership = await prisma.membership.findFirst({ where: { user_id: user.id } });
        if (!membership) {
          return res.status(400).json({ message: 'Membership not found' });
        }
        // Validate membership is still active
        const nowUtc = new Date();
        const nowWib = new Date(nowUtc.getTime() + 7 * 60 * 60 * 1000);
        const endDate = new Date(membership.end_date);
        const endDateAsUtc = new Date(endDate.getTime() - 7 * 60 * 60 * 1000);
        if (membership.is_active === false || endDateAsUtc < nowUtc) {
          return res.status(400).json({ message: 'Membership is no longer active or expired' });
        }
        // Set created_at manually to WIB
        const checkin = await prisma.checkin.create({
          data: {
            user_id: user.id,
            checkin_time: nowWib,
            created_at: nowWib,
          }
        });
        const { password, ...userDetail } = user;
        return res.status(201).json({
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
      } else if (qr_code.startsWith('pt')) {
        // Checkin PT session
        // Cari PersonalTrainerSession by qr_code
        const ptsession = await prisma.personalTrainerSession.findFirst({
          where: { qr_code, is_deleted: false, status: 'aktif' }
        });
        if (!ptsession) return res.status(404).json({ message: 'PT session tidak ditemukan atau tidak aktif.' });
        // Cek user member
        const user = await prisma.user.findUnique({ where: { id: ptsession.user_member_id, is_deleted: false } });
        if (!user || user.role !== 'member') return res.status(400).json({ message: 'User bukan member atau sudah dihapus.' });
        // Cek active membership
        const membership = await prisma.membership.findUnique({ where: { user_id: user.id } });
        const now = new Date();
        if (!membership || !membership.is_active || membership.end_date < now) {
          return res.status(400).json({ message: 'Membership tidak aktif atau sudah expired.' });
        }
        // Simpan checkin PT session
        const checkinPT = await checkinPTSessionRepository.create({
          user_id: user.id,
          ptsession_id: ptsession.id,
        });
        // Ambil data PT plan
  const ptplan = await prisma.pTSessionPlan.findUnique({ where: { id: ptsession.pt_session_plan_id } });
        // Ambil data trainer
  const trainer = await prisma.user.findUnique({ where: { id: ptsession.user_pt_id } });
        // Response lengkap
        return res.status(201).json({
          message: `Check-in PT session berhasil untuk ${user.name} pada ${new Date().toLocaleString('en-US', { timeZone: 'Asia/Jakarta' })}`,
          data: {
            ...checkinPT,
            ptsession: {
              ...ptsession,
              ptplan: ptplan || null,
              member: {
                ...user,
                photo: user.photo || null,
              },
              trainer: trainer ? {
                ...trainer,
                photo: trainer.photo || null,
              } : null,
            },
            latitude: checkinPT.latitude,
            longitude: checkinPT.longitude,
          }
        });
      } else {
        return res.status(400).json({ message: 'QR code tidak valid.' });
      }
    } catch (err) {
      res.status(500).json({ message: err.message });
    }
  },
};
