import { checkinRepository } from './checkin.repository.js';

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
};
