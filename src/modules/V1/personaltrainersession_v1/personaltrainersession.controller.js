import { personalTrainerSessionRepository } from './personaltrainersession.repository.js';
import { transactionRepository } from '../../transaction/transaction.repository.js';
import { generateInvoicePDF } from '../../../utils/invoiceGenerator.js';
import { emailService } from '../../../utils/emailService.js';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const personalTrainerSessionController = {
  getAll: async (req, res) => {
      const search = req.query.search;
      let sessions;
      if (search) {
        sessions = await personalTrainerSessionRepository.findBySearch(search);
      } else {
        sessions = await personalTrainerSessionRepository.findAll();
      }
      res.json(sessions);
  },
  getAllPaginated: async (req, res) => {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const result = await personalTrainerSessionRepository.findAllPaginated({ page, limit });
    res.json(result);
  },
  getById: async (req, res) => {
    const session = await personalTrainerSessionRepository.findById(req.params.id);
    if (!session) return res.status(404).json({ message: 'Session not found' });
    res.json(session);
  },
  getByMemberId: async (req, res) => {
    try {
      const { user_member_id } = req.params;
      const sessions = await personalTrainerSessionRepository.findByMemberId(user_member_id);
      res.json(sessions);
    } catch (err) {
      res.status(500).json({ message: err.message });
    }
  },
  create: async (req, res) => {
    try {
          const data = req.body;
          const user = req.user;
          data.created_by = user?.name || null;
          data.updated_by = user?.name || null;

          let plan = null;
          let pt = null;
          let member = null;
          let planName = '';
          let ptName = '';
          let memberName = '';
          
          if (data.pt_session_plan_id) {
            plan = await import('../ptsessionplan/ptsessionplan.repository.js').then(mod => mod.ptSessionPlanRepository.findById(data.pt_session_plan_id));
            planName = plan?.name || '';
          }
          if (data.user_pt_id) {
            pt = await import('../user_v1/user.repository.js').then(mod => mod.userRepository.findById(data.user_pt_id));
            ptName = pt?.name || '';
          }
          if (data.user_member_id) {
            member = await import('../user_v1/user.repository.js').then(mod => mod.userRepository.findById(data.user_member_id));
            memberName = member?.name || '';
          }
          data.name = `${planName} - ${ptName}`;

          // Generate qr_code: planname_membername_timestamptz
          const timestamp = new Date().toISOString();
          data.qr_code = `ptsession_${planName}_${memberName}_${timestamp}`;

          const newSession = await personalTrainerSessionRepository.create(data);
          
          // Auto-generate Invoice and send via email
          try {
            // Create transaction record
            const transaction = await transactionRepository.createPTSessionTransaction({
              ptSession: newSession,
              ptSessionPlan: plan,
              user: member,
              trainerUser: pt,
              adminName: req.user?.name || 'Admin',
              adminEmail: req.user?.email || process.env.ADMIN_EMAIL || 'admin@bornfitgym.com',
            });
            
            // Generate Invoice PDF
            const invoiceDir = path.join(__dirname, '../../../../uploads/invoices');
            if (!fs.existsSync(invoiceDir)) {
              fs.mkdirSync(invoiceDir, { recursive: true });
            }
            const invoicePath = path.join(invoiceDir, `invoice_${transaction.invoice_number.replace(/\//g, '_')}_${Date.now()}.pdf`);
            await generateInvoicePDF(transaction, member, invoicePath);
            
            // Send to member if email exists
            if (member.email) {
              await emailService.sendInvoice({
                email: member.email,
                userName: member.name,
                invoicePath: invoicePath,
                invoiceNumber: transaction.invoice_number,
              });
            }
            
            // Send to admin (hardcoded + current logged-in admin)
            const adminEmails = [
              process.env.ADMIN_EMAIL || 'admin@bornfitgym.com',
            ];
            
            if (req.user?.email && !adminEmails.includes(req.user.email)) {
              adminEmails.push(req.user.email);
            }
            
            for (const adminEmail of adminEmails) {
              await emailService.sendInvoice({
                email: adminEmail,
                userName: 'Admin',
                invoicePath: invoicePath,
                invoiceNumber: transaction.invoice_number,
                includeDocx: true,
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
            
            console.log('PT Session invoice sent successfully');
          } catch (emailError) {
            console.error('Error generating/sending invoice:', emailError);
          }
          
          res.status(201).json(newSession);
    } catch (err) {
      res.status(500).json({ message: err.message });
    }
  },
  update: async (req, res) => {
    try {
          const user = req.user;
          const data = { ...req.body, updated_by: user?.name || null };

          const oldSession = await personalTrainerSessionRepository.findById(req.params.id);
          let planName = '';
          let ptName = '';
          let memberName = '';
          if (data.pt_session_plan_id) {
            const plan = await import('../ptsessionplan/ptsessionplan.repository.js').then(mod => mod.ptSessionPlanRepository.findById(data.pt_session_plan_id));
            planName = plan?.name || '';
          }
          if (data.user_pt_id) {
            const pt = await import('../user_v1/user.repository.js').then(mod => mod.userRepository.findById(data.user_pt_id));
            ptName = pt?.name || '';
          }
          if (data.user_member_id) {
            const member = await import('../user_v1/user.repository.js').then(mod => mod.userRepository.findById(data.user_member_id));
            memberName = member?.name || '';
          }
          data.name = `${planName} - ${ptName}`;

          const planChanged = data.pt_session_plan_id && data.pt_session_plan_id != oldSession.pt_session_plan_id;
          const memberChanged = data.user_member_id && data.user_member_id != oldSession.user_member_id;
          if (planChanged || memberChanged) {
            const timestamp = new Date().toISOString();
            data.qr_code = `ptsession_${planName}_${memberName}_${timestamp}`;
          }

          const updated = await personalTrainerSessionRepository.update(req.params.id, data);
          res.json(updated);
    } catch (err) {
      res.status(500).json({ message: err.message });
    }
  },
  delete: async (req, res) => {
    try {
      await personalTrainerSessionRepository.delete(req.params.id);
      res.json({ message: 'Session deleted' });
    } catch (err) {
      res.status(500).json({ message: err.message });
    }
  },
  book: async (req, res) => {
    try {
      const user = req.user; // dari authenticateJWT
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
          status: 'aktif',
          booking_start: startDate,
          booking_end: endDate,
          created_by: user?.name || null,
          updated_by: user?.name || null,
        });
        res.status(201).json(newSession);
    } catch (err) {
      res.status(500).json({ message: err.message });
    }
  },
};
