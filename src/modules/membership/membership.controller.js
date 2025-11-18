

import { updateMembershipStatusCron } from '../cron/updateMembershipStatus.js';
import { membershipRepository } from './membership.repository.js';
import { userRepository } from '../user/user.repository.js';
import { membershipPlanRepository } from '../membershipPlan/membershipPlan.repository.js';

export const membershipController = {    
  getAll: async (req, res) => {
    try {
      const { page = 1, limit = 10 } = req.query;
      const memberships = await membershipRepository.findAll();
      // enrich memberships with user, membershipPlan, and schedules
      const now = new Date();
      const enriched = await Promise.all(memberships.map(async (membership) => {
        // Update status otomatis
        if (membership.end_date && new Date(membership.end_date) < now) {
          membership.status = 'expired';
          membership.is_active = false;
        } else if (membership.start_date && new Date(membership.start_date) > now) {
          membership.status = 'pending';
          membership.is_active = false;
        } else {
          membership.status = 'active';
          membership.is_active = true;
        }
        membership.user = await userRepository.findById(membership.user_id);
        membership.membershipPlan = await membershipPlanRepository.findById(membership.membership_plan_id);
        return membership;
      }));
      // Pagination manual
      const startIdx = (page - 1) * limit;
      const endIdx = startIdx + parseInt(limit);
      const paginated = enriched.slice(startIdx, endIdx);
      res.json({
        page: parseInt(page),
        limit: parseInt(limit),
        total: enriched.length,
        memberships: paginated
      });
    } catch (err) {
      res.status(500).json({ message: err.message });
    }
  },
  
  getById: async (req, res) => {
    try {
      const membership = await membershipRepository.findById(req.params.id);
      if (!membership) return res.status(404).json({ message: 'Membership not found' });
      // ...existing code...
      // Update status otomatis
      const now = new Date();
      if (membership.end_date && new Date(membership.end_date) < now) {
        membership.status = 'expired';
        membership.is_active = false;
      } else if (membership.start_date && new Date(membership.start_date) > now) {
        membership.status = 'pending';
        membership.is_active = false;
      } else {
        membership.status = 'active';
        membership.is_active = true;
      }
      membership.user = await userRepository.findById(membership.user_id);
      membership.membershipPlan = await membershipPlanRepository.findById(membership.membership_plan_id);
      res.json(membership);
    } catch (err) {
      res.status(500).json({ message: err.message });
    }
  },

  create: async (req, res) => {
    try {
      const data = req.body;
      data.created_by = req.user?.name || null;
      data.updated_by = req.user?.name || null;
      // Audit columns WIB
      const nowUtc = new Date();
      const nowWib = new Date(nowUtc.getTime() + 7 * 60 * 60 * 1000);
      data.created_at = nowWib;
      data.updated_at = nowWib;
      // Ambil plan untuk perhitungan otomatis
      const plan = await membershipPlanRepository.findById(data.membership_plan_id);
      // Cek membership aktif user
      const activeMemberships = await membershipRepository.findAll({
        where: {
          user_id: data.user_id,
          status: 'active',
          is_active: true
        }
      });
      if (activeMemberships && activeMemberships.length > 0) {
        return res.status(400).json({ message: 'User sudah memiliki membership aktif, silakan perpanjang melalui update.' });
      }
      // Jika tidak ada membership aktif, buat membership baru
      // Hitung end_date otomatis
      if (data.start_date && plan) {
        const startDate = new Date(data.start_date);
        let endDate = new Date(startDate);
        if (plan.duration_unit === 'day') {
          endDate.setDate(endDate.getDate() + plan.duration_value);
        } else if (plan.duration_unit === 'month') {
          endDate.setMonth(endDate.getMonth() + plan.duration_value);
        } else if (plan.duration_unit === 'year') {
          endDate.setFullYear(endDate.getFullYear() + plan.duration_value);
        }
        // Tambahkan extra_duration_days jika ada
        if (data.extra_duration_days) {
          endDate.setDate(endDate.getDate() + Number(data.extra_duration_days));
        }
        data.end_date = endDate;
      }
      // Hitung final_price otomatis
      let finalPrice = plan ? plan.price : 0;
      if (data.additional_fee) finalPrice += Number(data.additional_fee);
      if (data.discount_value) {
        if (data.discount_type === 'percent') {
          finalPrice -= (finalPrice * Number(data.discount_value) / 100);
        } else {
          finalPrice -= Number(data.discount_value);
        }
      }
      data.final_price = finalPrice;
      // Set status dan is_active sesuai tanggal
      const now = new Date();
      if (data.end_date && new Date(data.end_date) < now) {
        data.status = 'expired';
        data.is_active = false;
      } else if (data.start_date && new Date(data.start_date) > now) {
        data.status = 'pending';
        data.is_active = false;
      } else {
        data.status = 'active';
        data.is_active = true;
      }
      // Implementasi referral: simpan referral_user_id jika ada
      if (data.referral_user_id) {
        // Pastikan referral_user_id valid dan merupakan sales, trainer, atau staff
        const referralUser = await userRepository.findById(data.referral_user_id);
        if (!referralUser || !['sales', 'trainer', 'staff'].includes(referralUser.role)) {
          return res.status(400).json({ message: 'Referral hanya boleh sales, trainer, atau staff.' });
        }
      }
      const newMembership = await membershipRepository.create(data);
      // enrich response
      newMembership.user = await userRepository.findById(newMembership.user_id);
      newMembership.membershipPlan = plan;
      if (newMembership.referral_user_id) {
        newMembership.referralUser = await userRepository.findById(newMembership.referral_user_id);
      }
      res.status(201).json(newMembership);
    } catch (err) {
      res.status(500).json({ message: err.message });
    }
  },

  update: async (req, res) => {
    try {
      // Audit columns WIB
      const nowUtc = new Date();
      const nowWib = new Date(nowUtc.getTime() + 7 * 60 * 60 * 1000);
      const data = { ...req.body, updated_by: req.user?.name || null, updated_at: nowWib };
      // Logic perpanjangan membership
      const plan = await membershipPlanRepository.findById(data.membership_plan_id);
      // Ambil data membership lama
      const currentMembership = await membershipRepository.findById(req.params.id);
      // Logic upgrade/downgrade
      if (plan && currentMembership) {
        // Upgrade: hanya bisa ke level di atasnya
        if (req.body.upgrade_membership) {
          if (plan.level <= currentMembership.membershipPlan.level) {
            return res.status(400).json({ message: 'Upgrade hanya bisa ke level di atas membership saat ini.' });
          }
          if (plan.level - currentMembership.membershipPlan.level !== 1) {
            return res.status(400).json({ message: 'Upgrade hanya bisa ke level tepat di atasnya.' });
          }
        }
        // Downgrade: hanya bisa jika end_date sudah lewat
        if (plan.level < currentMembership.membershipPlan.level && new Date(currentMembership.end_date) > new Date()) {
          return res.status(400).json({ message: 'Downgrade hanya bisa dilakukan jika membership sudah expired.' });
        }
      }
      // Logic perpanjangan membership
      if (req.body.extend_membership) {
        let endDate = new Date(data.end_date);
        if (plan.duration_unit === 'day') {
          endDate.setDate(endDate.getDate() + plan.duration_value);
        } else if (plan.duration_unit === 'month') {
          endDate.setMonth(endDate.getMonth() + plan.duration_value);
        } else if (plan.duration_unit === 'year') {
          endDate.setFullYear(endDate.getFullYear() + plan.duration_value);
        }
        if (data.extra_duration_days) {
          endDate.setDate(endDate.getDate() + Number(data.extra_duration_days));
        }
        data.end_date = endDate;
      }
      // Set status dan is_active sesuai tanggal
      const now = new Date();
      if (data.end_date && new Date(data.end_date) < now) {
        data.status = 'expired';
        data.is_active = false;
      } else if (data.start_date && new Date(data.start_date) > now) {
        data.status = 'pending';
        data.is_active = false;
      } else {
        data.status = 'active';
        data.is_active = true;
      }
      const updated = await membershipRepository.update(req.params.id, data);
      // enrich response
      updated.user = await userRepository.findById(updated.user_id);
      updated.membershipPlan = plan;
      res.json(updated);
    } catch (err) {
      res.status(500).json({ message: err.message });
    }
  },

  delete: async (req, res) => {
    try {
      await membershipRepository.delete(req.params.id);
      res.json({ message: 'Membership deleted' });
    } catch (err) {
      res.status(500).json({ message: err.message });
    }
  },
  
  updateStatusCron: async (req, res) => {
      try {
        const result = await updateMembershipStatusCron();
        res.json({ message: 'Membership status updated', ...result });
      } catch (err) {
        res.status(500).json({ message: err.message });
      }
    },

    getAvailablePlans: async (req, res) => {
    try {
      const userId = req.params.userId;
      const plans = await membershipPlanRepository.findAll();
      // Cek membership aktif user
      const activeMemberships = await membershipRepository.findAll({
        where: {
          user_id: userId,
          status: 'active',
          is_active: true
        }
      });
      let availablePlans = [];
      if (activeMemberships && activeMemberships.length > 0) {
        // Jika user punya membership aktif, hanya bisa upgrade ke level di atasnya
        const currentLevel = activeMemberships[0].membershipPlan.level;
        availablePlans = plans.filter(plan => plan.level === currentLevel + 1);
      } else {
        // Jika tidak ada membership aktif, bisa pilih semua plan kecuali downgrade dari expired
        availablePlans = plans;
      }
      res.json(availablePlans);
    } catch (err) {
      res.status(500).json({ message: err.message });
    }
  },
};
