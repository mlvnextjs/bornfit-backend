import bcrypt from 'bcryptjs';
import { userRepository } from './user.repository.js';

export const userController = {
  getAllUsers: async (req, res) => {
    let users;
    const search = req.query.search;
    if (search) {
      users = await userRepository.findBySearch(search);
    } else {
      users = await userRepository.findAll();
    }
    const mod = await import('../membership_v1/membership.repository.js');
    const now = new Date();
    // Update status membership jika expired untuk setiap user
    const usersWithMembership = await Promise.all(users.map(async (user) => {
      const membership = await mod.membershipRepository.findByUserId(user.id);
      if (membership) {
        if (membership.end_date < now && membership.is_active) {
          await mod.membershipRepository.update(membership.id, { is_active: false });
          membership.is_active = false;
        } else if (membership.start_date <= now && membership.end_date >= now && !membership.is_active) {
          await mod.membershipRepository.update(membership.id, { is_active: true });
          membership.is_active = true;
        }
        user.membership = membership;
      }
      return user;
    }));
    res.json(usersWithMembership);
  },

  getUserById: async (req, res) => {
    const user = await userRepository.findById(req.params.id);
    if (!user) return res.status(404).json({ message: 'User not found' });

    // Cek dan update status membership jika expired
    try {
      const mod = await import('../membership_v1/membership.repository.js');
      const membership = await mod.membershipRepository.findByUserId(user.id);
      if (membership) {
        const now = new Date();
        if (membership.end_date < now && membership.is_active) {
          await mod.membershipRepository.update(membership.id, { is_active: false });
          membership.is_active = false;
        } else if (membership.start_date <= now && membership.end_date >= now && !membership.is_active) {
          await mod.membershipRepository.update(membership.id, { is_active: true });
          membership.is_active = true;
        }
        user.membership = membership;
      }
    } catch (err) {
      console.log('Failed to update membership status:', updateErr.message);
      return res.status(500).json({
        message: 'Failed to update membership status',
        error: updateErr.message,
      });
    }

    res.json(user);
  },

  getAllUsersPaginated: async (req, res) => {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const result = await userRepository.findAllPaginated({ page, limit });

    const mod = await import('../membership_v1/membership.repository.js');
    const now = new Date();
    // Update status membership jika expired untuk setiap user
    const usersWithMembership = await Promise.all(result.users.map(async (user) => {
      const membership = await mod.membershipRepository.findByUserId(user.id);
      if (membership) {
        if (membership.end_date < now && membership.is_active) {
          await mod.membershipRepository.update(membership.id, { is_active: false });
          membership.is_active = false;
        } else if (membership.start_date <= now && membership.end_date >= now && !membership.is_active) {
          await mod.membershipRepository.update(membership.id, { is_active: true });
          membership.is_active = true;
        }
        user.membership = membership;
      }
      return user;
    }));
    
    res.json({
      ...result,
      users: usersWithMembership
    });
  },

  createUser: async (req, res) => {
    const { name, email, qr_code, role, password, membership } = req.body;
    const hashedPassword = await bcrypt.hash(password, 10);

    // Ambil waktu WIB
    const nowUtc = new Date();
    const nowWib = new Date(nowUtc.getTime() + 7 * 60 * 60 * 1000);

    // Handle photo jika ada
    let photoPath = null;
    if (req.file) {
      photoPath = `/uploads/${req.file.filename}`;
    }

    // default qr_code untuk admin dan opscan
    const finalQrCode = (role === "admin" || role === "opscan" || role === "trainner") ? nowWib.toISOString() : `member_${qr_code}`;

    // Buat user baru
    try {
      const newUser = await userRepository.create({
        name,
        email,
        qr_code: finalQrCode,
        role,
        password: hashedPassword,
        photo: photoPath,
        created_at: nowWib,
        updated_at: nowWib,
      });

      let membershipStatus = false;
      if (membership && membership.start_date && membership.end_date) {
        const startDate = new Date(membership.start_date);
        const endDate = new Date(membership.end_date);
        if (nowWib >= startDate && nowWib <= endDate) {
          membershipStatus = true;
        }
      }

      // Jika ada membership di body, buat membership untuk user baru
      let newMembership = null;
      if (membership && membership.start_date && membership.end_date) {
        // Import repository secara dinamis agar tidak circular
        const mod = await import('../membership_v1/membership.repository.js');
        newMembership = await mod.membershipRepository.create({
          user_id: newUser.id,
          start_date: new Date(membership.start_date),
          end_date: new Date(membership.end_date),
          is_active: membershipStatus,
          created_at: nowWib,
          updated_at: nowWib,
        });
      }

      res.status(201).json({ user: newUser, membership: newMembership });
    } catch (error) {
      // Prisma error code P2002 untuk unique constraint
      if (error.code === 'P2002' && error.meta?.target?.includes('email')) {
        return res.status(409).json({ code: 'EMAIL_EXISTS', message: 'Email is already registered' });
      }
      res.status(500).json({ code: 'UNKNOWN_ERROR', message: error.message });
    }
  },

  updateUser: async (req, res) => {
    const { id } = req.params;
    const { name, email, role, membership } = req.body;

    try {
      const existing = await userRepository.findById(id);
      if (!existing) {
        return res.status(404).json({ message: 'User not found' });
      }

      // Cek jika email diubah dan sudah dipakai user lain
      if (email && email !== existing.email) {
        const userWithEmail = await userRepository.findByEmail(email);
        if (userWithEmail && userWithEmail.id !== existing.id) {
          return res.status(409).json({ code: 'EMAIL_EXISTS', message: 'Email is already registered to another user' });
        }
      }

      // Ambil waktu WIB
      const nowUtc = new Date();
      const nowWib = new Date(nowUtc.getTime() + 7 * 60 * 60 * 1000);

      // Handle photo jika ada
      let photoPath = existing.photo;
      if (req.file) {
        photoPath = `/uploads/${req.file.filename}`;
      }

      const updated = await userRepository.update(id, {
        name,
        email,
        role,
        photo: photoPath,
        updated_at: nowWib,
      });

      let newMembership = null;
      if (membership && membership.start_date && membership.end_date) {
        // Import repository secara dinamis agar tidak circular
        const mod = await import('../membership_v1/membership.repository.js');
        let getMembership = await mod.membershipRepository.findByUserId(updated.id);

        newMembership = await mod.membershipRepository.update(getMembership.id, {
          start_date: new Date(membership.start_date),
          end_date: new Date(membership.end_date),
          updated_at: nowWib,
        });
      }

      res.json({
        message: 'User updated successfully',
        data: updated,
        membership: newMembership,
      });
    } catch (error) {
      // Prisma error code P2002 untuk unique constraint
      if (error.code === 'P2002' && error.meta?.target?.includes('email')) {
        return res.status(409).json({ code: 'EMAIL_EXISTS', message: 'Email is already registered' });
      }
      res.status(500).json({ code: 'UNKNOWN_ERROR', message: error.message });
    }
  },

    deleteUser: async (req, res) => {
      const { id } = req.params;
      try {
        const user = await userRepository.findById(id);
        if (!user) {
          return res.status(404).json({ message: 'User not found' });
        }
        const deletedUser = await userRepository.delete(id);
        res.json({ message: 'User deleted (soft delete) successfully', data: deletedUser });
      } catch (error) {
        res.status(500).json({ message: error.message });
      }
    },

    getAllUsersByFilter: async (req, res) => {
        const { role, membership } = req.query;
        try {
          let users;
          if (role) {
            users = await userRepository.findByRole(role);
          } else {
            users = await userRepository.findAll();
          }
          const mod = await import('../membership_v1/membership.repository.js');
          const now = new Date();
          let usersWithMembership = await Promise.all(users.map(async (user) => {
            const membershipData = await mod.membershipRepository.findByUserId(user.id);
            if (membershipData) {
              if (membershipData.end_date < now && membershipData.is_active) {
                await mod.membershipRepository.update(membershipData.id, { is_active: false });
                membershipData.is_active = false;
              } else if (membershipData.start_date <= now && membershipData.end_date >= now && !membershipData.is_active) {
                await mod.membershipRepository.update(membershipData.id, { is_active: true });
                membershipData.is_active = true;
              }
              user.membership = membershipData;
            }
            return user;
          }));
          // Filter membership status jika ada query membership
          if (membership === 'active') {
            usersWithMembership = usersWithMembership.filter(u => u.membership && u.membership.is_active);
          } else if (membership === 'inactive') {
            usersWithMembership = usersWithMembership.filter(u => u.membership && !u.membership.is_active);
          }
          res.json(usersWithMembership);
        } catch (error) {
          res.status(500).json({ error: 'Internal server error' });
        }
      },

};
