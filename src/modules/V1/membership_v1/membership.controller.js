import nodemailer from 'nodemailer';  
import { membershipRepository } from "./membership.repository.js";

export const membershipController = {
  getAll: async (req, res) => {
    try {
      const data = await membershipRepository.getAll();
      res.json(data);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  },

  getById: async (req, res) => {
    try {
      const data = await membershipRepository.getById(req.params.id);
      if (!data) return res.status(404).json({ message: "Not found" });
      res.json(data);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  },

    // GET membership by userId
    getByUserId: async (req, res) => {
      try {
        const { userId } = req.params;
        const data = await membershipRepository.findByUserId(Number(userId));
        if (!data) return res.status(404).json({ message: "Membership not found" });
        res.json(data);
      } catch (err) {
        res.status(500).json({ error: err.message });
      }
    },

  create: async (req, res) => {
    try {
  // Ambil waktu WIB
  const todayUtc = new Date();
  const todayWib = new Date(todayUtc.getTime() + 7 * 60 * 60 * 1000);
  const today = todayUtc;
      const { user_id, start_date, end_date, ...rest } = req.body;

      // Cek apakah user sudah punya membership
      const existingMembership = await membershipRepository.findByUserId(user_id);

      if (existingMembership) {
        return res.status(409).json({
          error: 'User already has a membership. Please update the existing one.'
        });
      }

      // Hitung is_active
      let is_active = false;
      if (start_date && end_date) {
        const start = new Date(start_date);
        const end = new Date(end_date);

        const startDateAsUtc = new Date(start.getTime() - 7 * 60 * 60 * 1000);
        const endDateAsUtc = new Date(end.getTime() - 7 * 60 * 60 * 1000);

        if (startDateAsUtc <= today && endDateAsUtc >= today) {
          is_active = true;
        }
      }

      const dataToCreate = {
        ...rest,
        user_id,
        start_date: start_date ? new Date(start_date) : undefined,
        end_date: end_date ? new Date(end_date) : undefined,
        is_active,
        created_at: todayWib,
        updated_at: todayWib,
      };

      const data = await membershipRepository.create(dataToCreate);
      res.status(201).json(data);

    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  },

  update: async (req, res) => {
    try {
  // Ambil waktu WIB
  const todayUtc = new Date();
  const todayWib = new Date(todayUtc.getTime() + 7 * 60 * 60 * 1000);
  const today = todayUtc;
        const { start_date, end_date, ...rest } = req.body;

        let is_active = false;

        if (start_date && end_date) {
        const start = new Date(start_date);
        const end = new Date(end_date);

        const startDateAsUtc = new Date(start.getTime() - 7 * 60 * 60 * 1000);
        const endDateAsUtc = new Date(end.getTime() - 7 * 60 * 60 * 1000);

        if (startDateAsUtc <= today && endDateAsUtc >= today) {
            is_active = true;
        }
        }

  const dataToUpdate = {
  ...rest,
  start_date: start_date ? new Date(start_date) : undefined,
  end_date: end_date ? new Date(end_date) : undefined,
  is_active,
  updated_at: todayWib,
  };

        const data = await membershipRepository.update(req.params.id, dataToUpdate);
        res.json(data);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
  },

  delete: async (req, res) => {
    try {
      await membershipRepository.delete(req.params.id);
      res.json({ message: "Deleted successfully" });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  },

  sendRenewEmail: async (req, res) => {
    try {
      const { userId } = req.params;
      const sender = await membershipRepository.findUserById(req.user.id);
      const senderEmail = sender?.email;
      const user = await membershipRepository.findUserById(Number(userId));
      const membership = await membershipRepository.findByUserId(Number(userId));
      if (!user || user.role !== 'member' || !membership || membership.is_active) {
        return res.status(400).json({ message: 'Membership belum expired atau bukan member.' });
      }
      const transporter = nodemailer.createTransport({
        service: 'gmail',
        auth: {
          user: senderEmail,
          pass: process.env.EMAIL_PASSWORD, 
        },
      });
      await transporter.sendMail({
        from: senderEmail,
        to: user.email,
        subject: 'Membership Renewal',
        html: `
          <p>Hello ${user.name},</p>
          <p>Your membership has expired. Please renew it to continue enjoying our services.</p>
          <p>If you need any assistance, feel free to contact us at <strong>0812345678</strong>.</p>
          <br>
          <p>Best regards,</p>
          <p><strong>BornFit</strong></p>
        `,
      });

      res.json({ message: 'Membership renewal email sent successfully.' });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  },
};
