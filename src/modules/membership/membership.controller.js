import { updateMembershipStatusCron } from '../../cron/updateMembershipStatus.js';
import { sendMembershipRenewalReminderCron, bulkSendRenewalReminder } from '../../cron/sendMembershipRenewalReminder.js';
import { membershipRepository } from './membership.repository.js';
import { userRepository } from '../user/user.repository.js';
import { membershipPlanRepository } from '../membershipPlan/membershipPlan.repository.js';
import { success, error, cleanPrismaError } from '../../utils/apiResponse.js';
import { logAndRespond } from '../../utils/logAndRespond.js';
import { transactionRepository } from '../transaction/transaction.repository.js';
import { generateInvoicePDF } from '../../utils/invoiceGenerator.js';
import { generateAgreementPDF } from '../../utils/agreementGenerator.js';
import { emailService } from '../../utils/emailService.js';
import { getClientIp, getUserAgent, logSuccess, logError, logWarning } from '../../utils/auditLogger.js';
import { emailQueue } from '../../config/queue.js';
import prisma from '../../config/database.js';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const membershipController = {    
  getAll: async (req, res) => {
    try {
      const { page = 1, limit = 10, membership, role, search, status } = req.query;
      const memberships = await membershipRepository.findAll();
      // enrich memberships with user, membershipPlan, and schedules
      const now = new Date();
      let enriched = await Promise.all(memberships.map(async (membership) => {
        // Update status otomatis, prioritaskan is_active dari database
        // if (membership.is_active === false) {
        //   membership.status = 'expired';
        //   membership.is_active = false;
        // } else 
        // if (membership.end_date && new Date(membership.end_date) < now) {
        //   membership.status = 'expired';
        //   membership.is_active = false;
        // } else if (membership.start_date && new Date(membership.start_date) > now) {
        //   membership.status = 'pending';
        //   membership.is_active = false;
        // } else {
        //   membership.status = 'active';
        //   membership.is_active = true;
        // }
        membership.user = await userRepository.findById(membership.user_id);
        membership.membershipPlan = await membershipPlanRepository.findById(membership.membership_plan_id);
        if (membership.referral_user_staff_id) {
          membership.referralUserStaff = await userRepository.findById(membership.referral_user_staff_id);
        }
        if (membership.referral_user_member_id) {
          membership.referralUserMember = await userRepository.findById(membership.referral_user_member_id);
        }
        return membership;
      }));
      // Filter by membership status jika ada query
      if (membership === 'active') {
        enriched = enriched.filter(m => m.is_active);
      } else if (membership === 'inactive') {
        enriched = enriched.filter(m => !m.is_active);
      }
      // Filter by user role jika ada query
      if (role) {
        enriched = enriched.filter(m => m.user && m.user.role === role);
      }
      if (status) {
        enriched = enriched.filter(m => m.status && m.status.toLowerCase() === status.toLowerCase());
      }
      // Filter by search (user name, membership plan name, sales_type)
      if (search && search.trim() !== '') {
        const searchLower = search.toLowerCase();
        enriched = enriched.filter(m => 
          (m.user?.name || '').toLowerCase().includes(searchLower) ||
          (m.membershipPlan?.name || '').toLowerCase().includes(searchLower) ||
          (m.sales_type || '').toLowerCase().includes(searchLower) ||
          (m.status || '').toLowerCase().includes(searchLower)
        );
      }
      // Pagination manual
      const startIdx = (page - 1) * limit;
      const endIdx = startIdx + parseInt(limit);
      const paginated = enriched.slice(startIdx, endIdx);

      return await logAndRespond({
        res,
        success: true,
        message: 'Memberships fetched successfully',
        data: {
          page: parseInt(page),
          limit: parseInt(limit),
          total: enriched.length,
          memberships: paginated
        },
        logParams: {
          action: 'fetch',
          entity: 'memberships',
          entity_id: null,
          flag_name: `fetch memberships${search ? ` - search: ${search}` : ''}`,
          user_name: req.user?.name || 'anonymous',
          user_email: req.user?.email || null,
          user_id: req.user?.id || null,
          request_body: req.body,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `Fetched ${paginated.length} memberships, page ${page}, limit ${limit} successfully`,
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
          entity: 'memberships',
          entity_id: null,
          flag_name: 'fetch memberships failed',
          user_name: req.user?.name || 'anonymous',
          user_email: req.user?.email || null,
          user_id: req.user?.id || null,
          request_body: req.body,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `Failed to fetch memberships: ${err}`,
          error_code: '500',
          error_stack: err.stack,
        },
        statusCode: 500
      });
    }
  },
  
  getById: async (req, res) => {
    try {
      const membership = await membershipRepository.findById(req.params.id);
      if (!membership) {
        return await logAndRespond({
          res,
          success: false,
          message: 'Membership not found',
          data: null,
          logParams: {
            action: 'fetch',
            entity: 'membership',
            entity_id: req.params.id,
            flag_name: 'get membership by id',
            user_name: req.user?.name || 'anonymous',
            user_email: req.user?.email || null,
            user_id: req.user?.id || null,
            request_body: req.params,
            ip_address: getClientIp(req),
            user_agent: getUserAgent(req),
            message: 'Membership not found',
          },
          statusCode: 404
        });
      }
      // Update status otomatis, prioritaskan is_active dari database
      // const now = new Date();
      // if (membership.is_active === false) {
      //   membership.status = 'expired';
      //   membership.is_active = false;
      // } else 
      // if (membership.end_date && new Date(membership.end_date) < now) {
      //   membership.status = 'expired';
      //   membership.is_active = false;
      // } else if (membership.start_date && new Date(membership.start_date) > now) {
      //   membership.status = 'pending';
      //   membership.is_active = false;
      // } else {
      //   membership.status = 'active';
      //   membership.is_active = true;
      // }
      membership.user = await userRepository.findById(membership.user_id);
      membership.membershipPlan = await membershipPlanRepository.findById(membership.membership_plan_id);
      
      return await logAndRespond({
        res,
        success: true,
        message: 'Membership fetched successfully',
        data: membership,
        logParams: {
          action: 'fetch',
          entity: 'membership',
          entity_id: membership.id,
          flag_name: 'get membership by id',
          user_name: req.user?.name || 'anonymous',
          user_email: req.user?.email || null,
          user_id: req.user?.id || null,
          request_body: req.params,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `Fetched membership ID: ${membership.id} successfully`,
          response_data: membership,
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
          entity: 'membership',
          entity_id: req.params.id,
          flag_name: 'get membership by id failed',
          user_name: req.user?.name || 'anonymous',
          user_email: req.user?.email || null,
          user_id: req.user?.id || null,
          request_body: req.params,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `Failed to fetch membership by ID: ${err}`,
          error_code: '500',
          error_stack: err.stack,
        },
        statusCode: 500
      });
    }
  },

  create: async (req, res) => {
    try {
      const data = req.body;
      const auth_user_id = req.user?.id ? String(req.user?.id) : null;
      data.created_by = auth_user_id;
      data.updated_by = auth_user_id;
      // Audit columns WIB
      const nowUtc = new Date();
      const nowWib = new Date(nowUtc.getTime() + 7 * 60 * 60 * 1000);
      data.created_at = nowWib;
      data.updated_at = nowWib;

      const plan = await membershipPlanRepository.findById(data.membership_plan_id);
      const activeMemberships = await membershipRepository.findActiveByUser(data.user_id);
      
      if (activeMemberships && activeMemberships.length > 0) {
        const latestActive = activeMemberships.sort((a, b) => new Date(b.end_date) - new Date(a.end_date))[0];
        const latestPlan = latestActive?.membershipPlan || await membershipPlanRepository.findById(latestActive.membership_plan_id);
        
        // UPGRADE: Plan level lebih tinggi
        if (plan && latestPlan && plan.level > latestPlan.level) {
          // Nonaktifkan membership lama (history tetap tersimpan)
          await membershipRepository.update(latestActive.id, { 
            is_active: false, 
            status: 'expired', // Expired karena di-upgrade
            note: `Upgraded to ${plan.name} on ${new Date().toLocaleDateString('id-ID')}`,
            updated_by: auth_user_id
          });
          
          // Set membership baru sebagai upgrade
          data.sales_type = 'upgrade';
          data.status = 'active';
          data.is_active = true;
        } 
        // DOWNGRADE: Plan level lebih rendah (hanya jika membership lama sudah expired)
        else if (plan && latestPlan && plan.level < latestPlan.level) {
          const now = new Date();
          if (new Date(latestActive.end_date) > now) {
            return await logAndRespond({
              res,
              success: false,
              message: `Downgrade dari ${latestPlan.name} ke ${plan.name} hanya bisa dilakukan setelah membership lama expired (${new Date(latestActive.end_date).toLocaleDateString('id-ID')}).`,
              data: null,
              logParams: {
                action: 'insert',
                entity: 'membership',
                entity_id: null,
                flag_name: 'insert data membership failed - Downgrade',
                user_name: req.user?.name || 'system',
                user_email: req.user?.email || null,
                user_id: auth_user_id,
                request_body: data,
                ip_address: getClientIp(req),
                user_agent: getUserAgent(req),
                message: `Failed to insert membership - Cannot downgrade if membership still active/exists`,
                error_code: '400',
              },
              statusCode: 400
            });
          }
          data.sales_type = data.sales_type || 'new'; // Bisa jadi member baru dengan plan lebih rendah
        }
        // RENEWAL: Plan sama atau start_date overlap
        else if (data.start_date && latestActive && new Date(data.start_date) <= new Date(latestActive.end_date)) {
          return await logAndRespond({
            res,
            success: false,
            message: `User sudah memiliki membership ${latestPlan?.name || 'aktif'} hingga ${new Date(latestActive.end_date).toLocaleDateString('id-ID')}. Silakan perpanjang melalui update atau buat membership baru dengan start_date setelah ${new Date(latestActive.end_date).toLocaleDateString('id-ID')}.`,
            data: null,
            logParams: {
              action: 'insert',
              entity: 'membership',
              entity_id: null,
              flag_name: 'insert data membership failed - still active/exists',
              user_name: req.user?.name || 'system',
              user_email: req.user?.email || null,
              user_id: auth_user_id,
              request_body: data,
              ip_address: getClientIp(req),
              user_agent: getUserAgent(req),
              message: `Failed to insert membership - membership still active/exists`,
              error_code: '400',
            },
            statusCode: 400
          });
        }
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
      // Implementasi referral: simpan referral_user_staff_id jika ada
      if (data.referral_user_staff_id) {
        // Pastikan referral_user_staff_id valid dan merupakan sales, trainer, atau staff
        const referralUserStaff = await userRepository.findById(data.referral_user_staff_id);
        if (!referralUserStaff || !['sales', 'trainer', 'staff', 'opscan', 'instructor'].includes(referralUserStaff.role)) {
          return await logAndRespond({
            res,
            success: false,
            message: 'The Referral Staff option is valid only for Sales, Trainer, Instructor, Opscan or Staff roles.',
            data: null,
            logParams: {
              action: 'insert',
              entity: 'membership',
              entity_id: null,
              flag_name: 'insert data membership failed - Referral Staff validation',
              user_name: req.user?.name || 'system',
              user_email: req.user?.email || null,
              user_id: auth_user_id,
              request_body: data,
              ip_address: getClientIp(req),
              user_agent: getUserAgent(req),
              message: 'The Referral Staff option is valid only for Sales, Trainer, Instructor, Opscan or Staff roles.',
              error_code: '400',
            },
            statusCode: 400
          });
        }
      }
      if (data.referral_user_member_id) {
        const referralUserMember = await userRepository.findById(data.referral_user_member_id);
        if (!referralUserMember || referralUserMember.role !== 'member') {
          return await logAndRespond({
            res,
            success: false,
            message: 'The Referral Member option is valid only for the Member role.',
            data: null,
            logParams: {
              action: 'insert',
              entity: 'membership',
              entity_id: null,
              flag_name: 'insert data membership failed - Referral Member validation',
              user_name: req.user?.name || 'system',
              user_email: req.user?.email || null,
              user_id: auth_user_id,
              request_body: data,
              ip_address: getClientIp(req),
              user_agent: getUserAgent(req),
              message: 'The Referral Member option is valid only for the Member role.',
              error_code: '400',
            },
            statusCode: 400
          });
        }
      }
      const newMembership = await membershipRepository.create(data);
      // enrich response
      newMembership.user = await userRepository.findById(newMembership.user_id);
      newMembership.membershipPlan = plan;
      if (newMembership.referral_user_staff_id) {
        newMembership.referralUserStaff = await userRepository.findById(newMembership.referral_user_staff_id);
      }
      if (newMembership.referral_user_member_id) {
        newMembership.referralUserMember = await userRepository.findById(newMembership.referral_user_member_id);
      }
      
      // Auto-generate Invoice & Agreement and send via email
      try {
        // Create transaction record
        const transaction = await transactionRepository.createMembershipTransaction({
          membership: newMembership,
          membershipPlan: plan,
          user: newMembership.user,
          adminName: req.user?.name || 'Admin',
          adminEmail: req.user?.email || process.env.ADMIN_EMAIL || 'admin@bornfitgym.com',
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
        await generateInvoicePDF(transaction, newMembership.user, invoicePath);
        
        // Generate Agreement PDF
        const agreementDir = path.join(__dirname, '../../../uploads/agreements');
        if (!fs.existsSync(agreementDir)) {
          fs.mkdirSync(agreementDir, { recursive: true });
        }
        const agreementPath = path.join(agreementDir, `agreement_${transaction.invoice_number.replace(/\//g, '_')}_${Date.now()}.pdf`);
        await generateAgreementPDF(transaction, newMembership, plan, newMembership.user, agreementPath);
        
        // Send to member if email exists
        if (newMembership.user.email) {
          await emailService.sendInvoice({
            email: newMembership.user.email,
            userName: newMembership.user.name,
            invoicePath: invoicePath,
            agreementPath: agreementPath,
            invoiceNumber: transaction.invoice_number,
          });
        }
        
        // Send to admin (hardcoded + current logged-in admin)
        const adminEmails = [
          process.env.ADMIN_EMAIL || 'bornfit.id@gmail.com',
        ];
        
        // Add current admin email if exists and different
        if (req.user?.email && !adminEmails.includes(req.user.email)) {
          adminEmails.push(req.user.email);
        }
        
        // Send to all admins
        for (const adminEmail of adminEmails) {
          await emailService.sendInvoice({
            email: adminEmail,
            userName: 'Admin',
            memberName: newMembership.user.name,
            invoicePath: invoicePath,
            agreementPath: agreementPath,
            invoiceNumber: transaction.invoice_number,
            includeDocx: true, // Admin gets DOCX too (future feature)
            isAdminCopy: true,
          });
        }
        
        // Clean up files after sending (5 seconds delay)
        setTimeout(() => {
          try {
            if (fs.existsSync(invoicePath)) fs.unlinkSync(invoicePath);
            if (fs.existsSync(agreementPath)) fs.unlinkSync(agreementPath);
          } catch (err) {
            console.error('Error cleaning up files:', err);
          }
        }, 5000);
        
        console.log('Invoice and Agreement sent successfully');
      } catch (emailError) {
        console.error('Error generating/sending invoice:', emailError);
        // Don't fail the membership creation if email fails
      }
      
      return await logAndRespond({
        res,
        success: true,
        message: 'Membership created successfully',
        data: newMembership,
        logParams: {
          action: 'insert',
          entity: 'membership',
          entity_id: newMembership.id,
          flag_name: `insert membership for user: ${newMembership.user?.name || data.user_id}`,
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: auth_user_id,
          request_body: req.body,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `Member ${newMembership.name} (ID: ${newMembership.id}) created successfully`,
          response_data: newMembership,
        },
        statusCode: 201
      });
    } catch (err) {
      const logRequestBody = { ...req.body, password: '[REDACTED]' };
      return await logAndRespond({
        res,
        success: false,
        message: cleanPrismaError(err),
        data: null,
        logParams: {
          action: 'insert',
          entity: 'membership',
          entity_id: null,
          flag_name: 'insert data membership failed - exception occurred',
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id || null,
          request_body: logRequestBody,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `Failed to create membership: ${err}`,
          error_code: '500',
          error_stack: err.stack,
        },
        statusCode: 500
      });
    }
  },

  update: async (req, res) => {
    try {
      // Audit columns WIB
      const nowUtc = new Date();
      const nowWib = new Date(nowUtc.getTime() + 7 * 60 * 60 * 1000);
      const auth_user_id = req.user?.id ? String(req.user?.id) : null;
      const data = { ...req.body, updated_by: auth_user_id, updated_at: nowWib };
      // Logic perpanjangan, upgrade, dan downgrade membership
      const plan = await membershipPlanRepository.findById(data.membership_plan_id);
      const currentMembership = await membershipRepository.findById(req.params.id);
      
      // Jika upgrade ke plan level lebih tinggi, nonaktifkan membership lama
      if (plan && currentMembership && plan.level > currentMembership.membershipPlan.level) {
        await membershipRepository.update(currentMembership.id, { is_active: false, status: 'expired' });
      }
      
      // Hitung end_date otomatis HANYA jika:
      // 1. Plan berubah (upgrade/downgrade/ganti plan), ATAU
      // 2. sales_type berubah dari 'new' ke 'renewal'/'upgrade'
      const isPlanChanged = plan && currentMembership && data.membership_plan_id !== currentMembership.membership_plan_id;
      const isSalesTypeChanged = data.sales_type && currentMembership.sales_type !== data.sales_type;
      const isStartDateChanged = data.start_date && new Date(data.start_date).getTime() !== new Date(currentMembership.start_date).getTime();
      
      // Jika hanya koreksi tanggal (plan tidak berubah), SHIFT end_date untuk SEMUA sales_type
      if (plan && data.start_date && isStartDateChanged && !isPlanChanged && !isSalesTypeChanged) {
        // Hitung selisih hari antara start_date lama dan baru
        const oldStartDate = new Date(currentMembership.start_date);
        const newStartDate = new Date(data.start_date);
        const daysDiff = Math.floor((newStartDate - oldStartDate) / (1000 * 60 * 60 * 24));
        
        // Shift end_date dengan selisih yang sama
        const oldEndDate = new Date(currentMembership.end_date);
        const newEndDate = new Date(oldEndDate);
        newEndDate.setDate(newEndDate.getDate() + daysDiff);
        data.end_date = newEndDate;
      }
      // Jika plan berubah atau sales_type berubah, hitung ulang end_date dari awal
      else if (plan && data.start_date && (isPlanChanged || isSalesTypeChanged)) {
        let endDate = new Date(data.start_date);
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
      // }
        // Upgrade: hanya bisa ke level di atasnya
        if (req.body.upgrade_membership) {
          if (plan.level <= currentMembership.membershipPlan.level) {
            return await logAndRespond({
              res,
              success: false,
              message: 'Upgrades can only be to a level above the current membership.',
              data: null,
              logParams: {
                action: 'update',
                entity: 'membership',
                entity_id: req.params.id,
                flag_name: 'update data membership failed - Upgrade validation',
                user_name: req.user?.name || 'system',
                user_email: req.user?.email || null,
                user_id: auth_user_id,
                request_body: data,
                ip_address: getClientIp(req),
                user_agent: getUserAgent(req),
                message: 'Upgrades can only be to a level above the current membership.',
                error_code: '400',
              },
              statusCode: 400
            });
          }
          if (plan.level - currentMembership.membershipPlan.level !== 1) {
            return await logAndRespond({
              res,
              success: false,
              message: 'Upgrades can only be to the level directly above it.',
              data: null,
              logParams: {
                action: 'update',
                entity: 'membership',
                entity_id: req.params.id,
                flag_name: 'update data membership failed - Upgrade validation',
                user_name: req.user?.name || 'system',
                user_email: req.user?.email || null,
                user_id: auth_user_id,
                request_body: data,
                ip_address: getClientIp(req),
                user_agent: getUserAgent(req),
                message: 'Upgrades can only be to the level directly above it.',
                error_code: '400',
              },
              statusCode: 400
            });
          }
        }
        // Downgrade: hanya bisa jika end_date membership lama <= start_date membership baru
        if (
          plan.level < currentMembership.membershipPlan.level &&
          new Date(currentMembership.end_date) > new Date(data.start_date)
        ) {
          return await logAndRespond({
            res,
            success: false,
            message: 'Downgrades can only be done if the old membership has expired.',
            data: null,
            logParams: {
              action: 'update',
              entity: 'membership',
              entity_id: req.params.id,
              flag_name: 'update data membership failed - Downgrade validation',
              user_name: req.user?.name || 'system',
              user_email: req.user?.email || null,
              user_id: auth_user_id,
              request_body: data,
              ip_address: getClientIp(req),
              user_agent: getUserAgent(req),
              message: 'Downgrades can only be done if the old membership has expired.',
              error_code: '400',
            },
            statusCode: 400
          });
        }

        // Otomatis perpanjangan membership:
        // Jika membership masih aktif dan plan sama
        const now = new Date();
        if (
          currentMembership.status === 'active' &&
          new Date(currentMembership.end_date) > now &&
          plan.id === currentMembership.membership_plan_id
        ) {
          const startDateBaru = new Date(data.start_date);
          const endDateLama = new Date(currentMembership.end_date);
          let endDate;
          // Jika start_date baru > end_date lama, maka end_date dihitung dari start_date baru, status pending
          if (startDateBaru > endDateLama) {
            endDate = new Date(startDateBaru);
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
            data.status = 'pending';
            data.is_active = false;
          } else {
            // Jika start_date baru <= end_date lama, maka end_date ditambah dari end_date lama, status active
            endDate = new Date(endDateLama);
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
            // status dan is_active akan di-set di bawah
          }
        }
      }
      // Set status dan is_active sesuai tanggal
      const now = new Date();
      // if (data.end_date && new Date(data.end_date) < now) {
      //   data.status = 'expired';
      //   data.is_active = false;
      // } else if (data.start_date && new Date(data.start_date) > now) {
      //   data.status = 'pending';
      //   data.is_active = false;
      // } else {
      //   data.status = 'active';
      //   data.is_active = true;
      // }
      const updated = await membershipRepository.update(req.params.id, data);
      // enrich response
      updated.user = await userRepository.findById(updated.user_id);
      updated.membershipPlan = plan;
      
      const changes = {
        before: currentMembership,
        after: updated,
      };

      return await logAndRespond({
        res,
        success: true,
        message: 'Membership updated successfully',
        data: updated,
        logParams: {
          action: 'update',
          entity: 'membership',
          entity_id: updated.id,
          flag_name: `update membership for user: ${updated.user?.name || updated.user_id}`,
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: auth_user_id,
          request_body: req.body,
          changes,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `Membership updated successfully`,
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
          entity: 'membership',
          entity_id: req.params.id,
          flag_name: 'update data membership failed - exception occurred',
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id || null,
          request_body: { ...req.body, password: req.body.password ? '[REDACTED]' : undefined },
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `Failed to update membership ID ${req.params.id}: ${err}`,
          error_code: '500',
          error_stack: err.stack,
        },
        statusCode: 500
      });
    }
  },

  delete: async (req, res) => {
    const id = Number(req.params.id);
    try {
      const existing = await membershipRepository.findById(id);
      if (!existing) {
        return await logAndRespond({
          res,
          success: false,
          message: 'Membership not found',
          data: null,
          logParams: {
            action: 'delete',
            entity: 'membership',
            entity_id: id,
            flag_name: 'delete data membership failed - not found',
            user_name: req.user?.name || 'system',
            user_email: req.user?.email || null,
            user_id: req.user?.id || null,
            request_body: { id },
            ip_address: getClientIp(req),
            user_agent: getUserAgent(req),
            message: `Failed to delete membership - membership not found with ID: ${id}`,
            error_code: '404',
          },
          statusCode: 404
        });
      }
      
      await membershipRepository.softDelete(id, req.user?.id || 'system');
      
      return await logAndRespond({
        res,
        success: true,
        message: 'Membership deleted',
        data: null,
        logParams: {
          action: 'delete',
          entity: 'membership',
          entity_id: id,
          flag_name: `delete data membership: ${existing.membershipPlan?.name || 'Unknown'}`,
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id || null,
          request_body: { id, deleted_at: new Date(), deleted_by: req.user?.id ? String(req.user?.id) : 'system' },
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `Membership soft deleted successfully`,
          response_data: { id: req.params.id, deleted_at: new Date() }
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
          entity: 'membership',
          entity_id: id,
          flag_name: 'delete data membership failed - exception occurred',
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id || null,
          request_body: { id },
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `Failed to delete membership ID ${id}: ${err}`,
          error_code: '500',
          error_stack: err.stack,
        },
        statusCode: 500
      });
    }
  },
  
  updateStatusCron: async (req, res) => {
    try {
      const result = await updateMembershipStatusCron();
      return await logAndRespond({
        res,
        success: true,
        message: 'Membership status updated',
        data: result,
        logParams: {
          action: 'update',
          entity: 'membership',
          entity_id: null,
          flag_name: 'update status membership',
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id || null,
          request_body: req.body || null,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: 'Membership status updated successfully',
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
          entity: 'membership',
          entity_id: null,
          flag_name: 'update status membership failed (cron)',
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id || null,
          request_body: req.body || null,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `Failed to update membership status: ${err}`,
          error_code: '500',
          error_stack: err.stack,
        },
        statusCode: 500
      });
    }
  },

  getAvailablePlans: async (req, res) => {
    const userId = Number(req.params.userId);
    try {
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

      return await logAndRespond({
        res,
        success: true,
        message: 'Available plans fetched successfully',
        data: availablePlans,
        logParams: {
          action: 'fetch',
          entity: 'membership',
          entity_id: null,
          flag_name: 'get available membership plan',
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: userId || null,
          request_body: req.body || null,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: 'Get available membership plan successfully',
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
          entity: 'membership',
          entity_id: null,
          flag_name: 'get available membership plan failed',
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: userId || null,
          request_body: req.body || null,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `Failed to get available membership plan, userId (${userId}) : ${err}`,
          error_code: '500',
          error_stack: err.stack,
        },
        statusCode: 500
      });
    }
  },

  renewMembership: async (req, res) => {
    try {
      const data = req.body;
      const auth_user_id = req.user?.id ? String(req.user?.id) : null;
      data.created_by = auth_user_id;
      data.updated_by = auth_user_id;
      // Audit columns WIB
      const nowUtc = new Date();
      const nowWib = new Date(nowUtc.getTime() + 7 * 60 * 60 * 1000);
      data.created_at = nowWib;
      data.updated_at = nowWib;
      // Ambil plan untuk perhitungan otomatis
      const plan = await membershipPlanRepository.findById(data.membership_plan_id);
      // Ambil membership sebelumnya jika ada
      let previousMembership = null;
      if (data.previous_membership_id) {
        previousMembership = await membershipRepository.findById(data.previous_membership_id);
      }
      // Logic khusus perpanjangan: jika previousMembership masih aktif, start_date otomatis diisi end_date previousMembership
      if (plan) {
        let startDate;
        // Cek apakah upgrade (plan level > previousMembership)
        const isUpgrade = previousMembership && plan.level > previousMembership.membershipPlan.level;
        if (isUpgrade && data.start_date) {
          // Upgrade: start_date dari input admin
          startDate = new Date(data.start_date);
        } else if (previousMembership && previousMembership.status === 'active' && new Date(previousMembership.end_date) >= new Date()) {
          // Perpanjangan: start_date = end_date membership lama
          startDate = new Date(previousMembership.end_date);
        } else if (data.start_date) {
          // Untuk downgrade/rejoin, gunakan start_date dari input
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
        if (data.extra_duration_days) {
          endDate.setDate(endDate.getDate() + Number(data.extra_duration_days));
        }
        data.start_date = startDate;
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
      // Implementasi referral: simpan referral_user_staff_id jika ada
      if (data.referral_user_staff_id) {
        const referralUserStaff = await userRepository.findById(data.referral_user_staff_id);
        if (!referralUserStaff || !['sales', 'trainer', 'staff', 'opscan', 'instructor'].includes(referralUserStaff.role)) {
          return await logAndRespond({
            res,
            success: false,
            message: 'The Referral Staff option is valid only for Sales, Trainer, Instructor, Opscan or Staff roles.',
            data: null,
            logParams: {
              action: 'renew',
              entity: 'membership',
              entity_id: null,
              flag_name: 'renew membership failed - Referral Staff validation',
              user_name: req.user?.name || 'system',
              user_email: req.user?.email || null,
              user_id: auth_user_id,
              request_body: data,
              ip_address: getClientIp(req),
              user_agent: getUserAgent(req),
              message: 'The Referral Staff option is valid only for Sales, Trainer, Instructor, Opscan or Staff roles.',
              error_code: '400',
            },
            statusCode: 400
          });
        }
      }
      if (data.referral_user_member_id) {
        const referralUserMember = await userRepository.findById(data.referral_user_member_id);
        if (!referralUserMember || referralUserMember.role !== 'member') {
          return await logAndRespond({
            res,
            success: false,
            message: 'The Referral Member option is valid only for the Member role.',
            data: null,
            logParams: {
              action: 'renew',
              entity: 'membership',
              entity_id: null,
              flag_name: 'renew membership failed - Referral Member validation',
              user_name: req.user?.name || 'system',
              user_email: req.user?.email || null,
              user_id: auth_user_id,
              request_body: data,
              ip_address: getClientIp(req),
              user_agent: getUserAgent(req),
              message: 'The Referral Member option is valid only for the Member role.',
              error_code: '400',
            },
            statusCode: 400
          });
        }
      }
      // Simpan previous_membership_id jika ada
      if (previousMembership) {
        data.previous_membership_id = previousMembership.id;
      }
      const newMembership = await membershipRepository.create(data);
      // enrich response
      newMembership.user = await userRepository.findById(newMembership.user_id);
      newMembership.membershipPlan = plan;
      if (newMembership.referral_user_staff_id) {
        newMembership.referralUserStaff = await userRepository.findById(newMembership.referral_user_staff_id);
      }
      if (newMembership.referral_user_member_id) {
        newMembership.referralUserMember = await userRepository.findById(newMembership.referral_user_member_id);
      }

      await logSuccess({
        action: 'renew',
        entity: 'membership',
        entity_id: null,
        flag_name: `renew membership`,
        user_name: req.user?.name || 'system',
        user_email: req.user?.email || null,
        user_id: userId || null,
        request_body: req.body || null,
        ip_address: getClientIp(req),
        user_agent: getUserAgent(req),
        message: `Membership renewed/created successfully`,
        response_data: newMembership,
      });

      return await logAndRespond({
        res,
        success: true,
        message: 'Membership renewed/created successfully',
        data: newMembership,
        logParams: {
          action: 'renew',
          entity: 'membership',
          entity_id: newMembership.id,
          flag_name: 'renew membership',
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id || null,
          request_body: req.body || null,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: 'Membership renewed/created successfully',
          response_data: newMembership,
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
          action: 'renew',
          entity: 'membership',
          entity_id: null,
          flag_name: 'renew membership failed',
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id || null,
          request_body: req.body || null,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `Failed to renew membership, userId (${req.user?.id}) : ${err}`,
          error_code: '500',
          error_stack: err.stack,
        },
        statusCode: 500
      });
    }
  },

  // Endpoint untuk mendapatkan periode membership gabungan (active + pending)
  getMembershipPeriod: async (req, res) => {
    const userId = Number(req.params.userId);
    try {
      // Ambil semua membership user yang status active/pending, urutkan berdasarkan start_date
      const memberships = await membershipRepository.findAll({
        where: {
          user_id: userId,
          status: { in: ['active', 'pending'] }
        },
        orderBy: { start_date: 'asc' }
      });
      if (!memberships || memberships.length === 0) {
        return await logAndRespond({
          res,
          success: true,
          message: 'No active/pending membership found',
          data: null,
          logParams: {
            action: 'fetch',
            entity: 'membership',
            entity_id: null,
            flag_name: 'get membership period',
            user_name: req.user?.name || 'system',
            user_email: req.user?.email || null,
            user_id: userId || null,
            request_body: req.params,
            ip_address: getClientIp(req),
            user_agent: getUserAgent(req),
            message: 'No active/pending membership found',
          },
          statusCode: 200
        });
      }
      // Gabungkan periode berurutan tanpa jeda
      let periods = [];
      let current = null;
      memberships.forEach(m => {
        if (!current) {
          current = { start_date: m.start_date, end_date: m.end_date };
        } else {
          // Jika start_date berikutnya <= end_date sekarang, extend end_date
          if (new Date(m.start_date) <= new Date(current.end_date)) {
            if (new Date(m.end_date) > new Date(current.end_date)) {
              current.end_date = m.end_date;
            }
          } else {
            // Ada jeda, simpan period sebelumnya, mulai period baru
            periods.push({ ...current });
            current = { start_date: m.start_date, end_date: m.end_date };
          }
        }
      });
      if (current) periods.push({ ...current });
      // Ambil detail periodenya
      const details = memberships.map(m => ({
        start_date: m.start_date,
        end_date: m.end_date,
        status: m.status
      }));

      await logSuccess({
        action: 'fetch',
        entity: 'membership',
        entity_id: null,
        flag_name: `get membership period`,
        user_name: req.user?.name || 'system',
        user_email: req.user?.email || null,
        user_id: userId || null,
        request_body: req.body || null,
        ip_address: getClientIp(req),
        user_agent: getUserAgent(req),
        message: `Get membership period successfully`,
      });

      return await logAndRespond({
        res,
        success: true,
        message: 'Membership period fetched',
        data: {
          periods,
          details
        },
        logParams: {
          action: 'fetch',
          entity: 'membership',
          entity_id: null,
          flag_name: 'get membership period',
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: userId || null,
          request_body: req.params,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: 'Get membership period successfully',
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
          entity: 'membership',
          entity_id: null,
          flag_name: 'get membership period failed',
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: userId || null,
          request_body: req.params,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `Failed to get membership period, userId (${userId}) : ${err}`,
          error_code: '500',
          error_stack: err.stack,
        },
        statusCode: 500
      });
    }
  },

  getMembershipByMemberId: async (req, res) => {
    const userId = Number(req.params.userId);
    const { allStatus } = req.query;
    try {
      const queryOptions = {
        where: {
          user_id: userId
        },
        orderBy: { start_date: 'asc' }
      };

      // Jika allStatus tidak diset atau false, filter hanya pending & active
      if (allStatus !== 'true' && allStatus !== '1') {
        queryOptions.where.status = { in: ['pending', 'active'] };
      }
      
      const memberships = await membershipRepository.findAll(queryOptions);
      // Enrich dengan membershipPlan dan user
      const enriched = await Promise.all(memberships.map(async (membership) => {
        membership.user = await userRepository.findById(membership.user_id);
        membership.membershipPlan = await membershipPlanRepository.findById(membership.membership_plan_id);
        return membership;
      }));

      const statusMessage = allStatus === 'true' || allStatus === '1' 
        ? 'all statuses' 
        : 'pending & active';

      await logSuccess({
        action: 'fetch',
        entity: 'membership',
        entity_id: null,
        flag_name: `get membership by member ID (${statusMessage})`,
        user_name: req.user?.name || 'system',
        user_email: req.user?.email || null,
        user_id: userId || null,
        request_body: req.body || null,
        ip_address: getClientIp(req),
        user_agent: getUserAgent(req),
        message: `Get membership by member ID successfully (${statusMessage})`,
        response_data: enriched,
      });

      return await logAndRespond({
        res,
        success: true,
        message: `Memberships (${statusMessage}) fetched`,
        data: enriched,
        logParams: {
          action: 'fetch',
          entity: 'membership',
          entity_id: null,
          flag_name: `get membership by member ID (${statusMessage})`,
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: userId || null,
          request_body: req.params,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `Get membership by member ID successfully (${statusMessage})`,
          response_data: enriched,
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
          entity: 'membership',
          entity_id: null,
          flag_name: 'get membership by member ID failed',
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: userId || null,
          request_body: req.params,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `Failed to get membership by member ID, userId (${userId}) : ${err}`,
          error_code: '500',
          error_stack: err.stack,
        },
        statusCode: 500
      });
    }
  },

  sendRenewEmail: async (req, res) => {
    try {
      const { userId } = req.params;
      const { membershipId } = req.body;
      
      // Validasi user
      const user = await userRepository.findById(Number(userId));
      if (!user) {
        return await logAndRespond({
          res,
          success: false,
          message: 'User not found',
          data: null,
          logParams: {
            action: 'send',
            entity: 'membership',
            entity_id: membershipId || null,
            flag_name: 'send renewal email failed - user not found',
            user_name: req.user?.name || 'system',
            user_email: req.user?.email || null,
            user_id: req.user?.id || null,
            request_body: req.body,
            ip_address: getClientIp(req),
            user_agent: getUserAgent(req),
            message: 'User not found',
            error_code: '404',
          },
          statusCode: 404
        });
      }

      if (user.role !== 'member') {
        return await logAndRespond({
          res,
          success: false,
          message: 'Only members can receive renewal reminders',
          data: null,
          logParams: {
            action: 'send',
            entity: 'membership',
            entity_id: membershipId || null,
            flag_name: 'send renewal email failed - not a member',
            user_name: req.user?.name || 'system',
            user_email: req.user?.email || null,
            user_id: req.user?.id || null,
            request_body: req.body,
            ip_address: getClientIp(req),
            user_agent: getUserAgent(req),
            message: 'Only members can receive renewal reminders',
            error_code: '400',
          },
          statusCode: 400
        });
      }

      if (!user.email) {
        return await logAndRespond({
          res,
          success: false,
          message: 'User does not have an email address',
          data: null,
          logParams: {
            action: 'send',
            entity: 'membership',
            entity_id: membershipId || null,
            flag_name: 'send renewal email failed - no email',
            user_name: req.user?.name || 'system',
            user_email: req.user?.email || null,
            user_id: req.user?.id || null,
            request_body: req.body,
            ip_address: getClientIp(req),
            user_agent: getUserAgent(req),
            message: 'User does not have an email address',
            error_code: '400',
          },
          statusCode: 400
        });
      }

      // Validasi membership jika membershipId disediakan
      let membership = null;
      let membershipPlan = null;
      if (membershipId) {
        membership = await membershipRepository.findByUserMembershipId(Number(userId), Number(membershipId));
        if (!membership) {
          return await logAndRespond({
            res,
            success: false,
            message: 'Membership not found',
            data: null,
            logParams: {
              action: 'send',
              entity: 'membership',
              entity_id: membershipId,
              flag_name: 'send renewal email failed - membership not found',
              user_name: req.user?.name || 'system',
              user_email: req.user?.email || null,
              user_id: req.user?.id || null,
              request_body: req.body,
              ip_address: getClientIp(req),
              user_agent: getUserAgent(req),
              message: 'Membership not found',
              error_code: '404',
            },
            statusCode: 404
          });
        }

        // Cek apakah membership sudah expired
        if (membership.is_active) {
          return await logAndRespond({
            res,
            success: false,
            message: 'Membership is still active. Renewal reminder can only be sent for expired memberships.',
            data: null,
            logParams: {
              action: 'send',
              entity: 'membership',
              entity_id: membershipId,
              flag_name: 'send renewal email failed - membership still active',
              user_name: req.user?.name || 'system',
              user_email: req.user?.email || null,
              user_id: req.user?.id || null,
              request_body: req.body,
              ip_address: getClientIp(req),
              user_agent: getUserAgent(req),
              message: 'Membership is still active',
              error_code: '400',
            },
            statusCode: 400
          });
        }

        membershipPlan = await membershipPlanRepository.findById(membership.membership_plan_id);
      }

      // Kirim email renewal reminder
      const emailResult = await emailService.sendRenewalReminder({
        email: user.email,
        userName: user.name,
        membershipPlanName: membershipPlan?.name || null,
        expiredDate: membership?.end_date || null,
      });

      if (!emailResult.success) {
        return await logAndRespond({
          res,
          success: false,
          message: `Failed to send renewal email: ${emailResult.message}`,
          data: null,
          logParams: {
            action: 'send',
            entity: 'membership',
            entity_id: membershipId || null,
            flag_name: 'send renewal email failed - email service error',
            user_name: req.user?.name || 'system',
            user_email: req.user?.email || null,
            user_id: req.user?.id || null,
            request_body: req.body,
            ip_address: getClientIp(req),
            user_agent: getUserAgent(req),
            message: `Failed to send renewal email: ${emailResult.message}`,
            error_code: '500',
          },
          statusCode: 500
        });
      }

      // Update membership dengan renewal_reminder_sent_at timestamp
      if (membershipId) {
        const nowUtc = new Date();
        const nowWib = new Date(nowUtc.getTime() + 7 * 60 * 60 * 1000);
        await membershipRepository.update(Number(membershipId), {
          renewal_reminder_sent_at: nowWib,
          updated_by: req.user?.id ? String(req.user?.id) : 'system',
          updated_at: nowWib,
        });
      }

      return await logAndRespond({
        res,
        success: true,
        message: 'Membership renewal email sent successfully',
        data: {
          email: user.email,
          userName: user.name,
          membershipPlan: membershipPlan?.name || null,
        },
        logParams: {
          action: 'send_email',
          entity: 'membership',
          entity_id: membershipId || null,
          flag_name: `send renewal email to ${user.name}`,
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id || null,
          request_body: req.body,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `Renewal email sent successfully to ${user.email}`,
          response_data: emailResult,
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
          action: 'send_email',
          entity: 'membership',
          entity_id: req.body?.membershipId || null,
          flag_name: 'send renewal email failed - exception',
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id || null,
          request_body: req.body,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `Failed to send renewal email: ${err}`,
          error_code: '500',
          error_stack: err.stack,
        },
        statusCode: 500
      });
    }
  },

  // Bulk send renewal reminders to all expired memberships
  // Uses queue for async processing - returns immediately
  bulkSendRenewalEmail: async (req, res) => {
    try {
      console.log('[BULK SEND] Queueing bulk send renewal reminders job...');

      // Create unique job ID
      const jobId = `bulk-renewal-${Date.now()}`;
      const triggeredBy = req.user?.name || 'Admin';
      const triggeredByUserId = req.user?.id || null;
      const triggeredAt = new Date().toISOString();

      // Create initial audit log with "processing" status
      const initialLog = await logWarning({
        action: 'bulk_send_renewal_email',
        entity: 'membership',
        entity_id: null,
        flag_name: 'bulk send renewal email',
        user_name: triggeredBy,
        user_email: req.user?.email || null,
        user_id: triggeredByUserId,
        request_body: req.body,
        ip_address: getClientIp(req),
        user_agent: getUserAgent(req),
        message: `Bulk renewal email job queued and processing: ${jobId}. Please wait for completion.`,
        response_data: { jobId, status: 'processing' }
      });

      const auditLogId = initialLog?.id || null;

      // Add job to queue (returns immediately)
      const job = await emailQueue.add('bulk-renewal-reminder', {
        jobId,
        triggeredBy,
        triggeredByUserId,
        triggeredAt,
        auditLogId // Pass audit log ID to worker
      });

      console.log(`✅ Job ${jobId} added to queue with ID: ${job.id}`);

      // Return immediately with job info
      return res.status(202).json({
        success: true,
        message: 'Bulk renewal email job queued successfully. Processing in background. Check audit logs for results.',
        data: {
          jobId: job.id,
          jobName: jobId,
          triggeredBy,
          triggeredAt,
          auditLogId,
          status: 'queued'
        }
      });
    } catch (err) {
      console.error('[BULK SEND] Error queueing job:', err);
      
      return await logAndRespond({
        res,
        success: false,
        message: `Failed to queue bulk send job: ${cleanPrismaError(err)}`,
        data: null,
        logParams: {
          action: 'bulk_send_email_queue_error',
          entity: 'membership',
          entity_id: null,
          flag_name: 'bulk send renewal emails queue exception',
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id || null,
          request_body: req.body,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: cleanPrismaError(err),
          response_data: null,
        },
        statusCode: 500
      });
    }
  },

  // Get bulk send job status
  getBulkSendJobStatus: async (req, res) => {
    try {
      const { jobId } = req.params;

      const job = await emailQueue.getJob(jobId);
      
      if (!job) {
        return res.status(404).json({
          success: false,
          message: 'Job not found'
        });
      }

      const state = await job.getState();
      const progress = job.progress();
      const result = job.returnvalue;

      return res.status(200).json({
        success: true,
        data: {
          jobId: job.id,
          state,
          progress,
          result,
          createdAt: job.timestamp,
          processedAt: job.processedOn,
          finishedAt: job.finishedOn,
          failedReason: job.failedReason
        }
      });
    } catch (err) {
      return res.status(500).json({
        success: false,
        message: cleanPrismaError(err)
      });
    }
  },

  // Original sync version - keep for backward compatibility or manual trigger
  bulkSendRenewalEmailSync: async (req, res) => {
    try {
      console.log('[BULK SEND] Starting bulk send renewal reminders (same as cron)...');

      // Call the same function as cron job with user info
      const updatedBy = req.user?.id ? String(req.user?.id) : 'system';
      const result = await bulkSendRenewalReminder(updatedBy);

      // Determine success based on results
      const totalProcessed = result.totalSent + result.totalFailed;
      
      // If no emails were processed at all, return error
      if (totalProcessed === 0) {
        return await logAndRespond({
          res,
          success: false,
          message: 'No eligible memberships found for renewal reminders',
          data: result,
          logParams: {
            action: 'bulk_send_email',
            entity: 'membership',
            entity_id: null,
            flag_name: 'bulk send renewal emails - no recipients',
            user_name: req.user?.name || 'system',
            user_email: req.user?.email || null,
            user_id: req.user?.id || null,
            request_body: req.body,
            ip_address: getClientIp(req),
            user_agent: getUserAgent(req),
            message: 'No eligible memberships found',
            response_data: result,
          },
          statusCode: 200
        });
      }

      // If all emails failed, return error
      if (result.totalSent === 0 && result.totalFailed > 0) {
        return await logAndRespond({
          res,
          success: false,
          message: `All ${result.totalFailed} renewal reminder emails failed to send. Please check email configuration and logs.`,
          data: result,
          logParams: {
            action: 'bulk_send_email',
            entity: 'membership',
            entity_id: null,
            flag_name: 'bulk send renewal emails - all failed',
            user_name: req.user?.name || 'system',
            user_email: req.user?.email || null,
            user_id: req.user?.id || null,
            request_body: req.body,
            ip_address: getClientIp(req),
            user_agent: getUserAgent(req),
            message: `All emails failed: ${result.totalFailed} failures`,
            response_data: result,
          },
          statusCode: 200
        });
      }

      // If some emails failed, return success with warning message
      const message = result.totalFailed > 0
        ? `Bulk send completed with ${result.totalFailed} failures. ${result.totalSent} emails sent successfully.`
        : 'All renewal reminder emails sent successfully';

      return await logAndRespond({
        res,
        success: true,
        message,
        data: result,
        logParams: {
          action: 'bulk_send_email',
          entity: 'membership',
          entity_id: null,
          flag_name: 'bulk send renewal emails (3 scenarios)',
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id || null,
          request_body: req.body,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `Bulk send completed: ${result.totalSent} sent, ${result.totalFailed} failed`,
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
          action: 'bulk_send_email',
          entity: 'membership',
          entity_id: null,
          flag_name: 'bulk send renewal emails exception',
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id || null,
          request_body: req.body,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `Exception in bulk send renewal emails: ${err.message}`,
          error_code: 'EXCEPTION',
          error_stack: err.stack,
        },
        statusCode: 200 // Return 200 to prevent retry, but with success: false
      });
    }
  },

  // Manually trigger renewal reminder cron (for testing or manual run)
  triggerRenewalReminderCron: async (req, res) => {
    try {
      console.log('[MANUAL TRIGGER] Starting renewal reminder cron...');

      const updatedBy = req.user?.id ? String(req.user?.id) : 'system';
      const result = await sendMembershipRenewalReminderCron(updatedBy);

      return await logAndRespond({
        res,
        success: true,
        message: 'Renewal reminder cron executed successfully',
        data: result,
        logParams: {
          action: 'cron_trigger',
          entity: 'membership',
          entity_id: null,
          flag_name: 'trigger renewal reminder cron',
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id || null,
          request_body: req.body,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `Renewal reminder cron completed: ${result.totalSent} sent, ${result.totalFailed} failed`,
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
          action: 'cron_trigger',
          entity: 'membership',
          entity_id: null,
          flag_name: 'trigger renewal reminder cron failed',
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id || null,
          request_body: req.body,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `Failed to trigger renewal reminder cron: ${err}`,
          error_code: '500',
          error_stack: err.stack,
        },
        statusCode: 500
      });
    }
  },

  // Send follow-up renewal reminder to members who haven't renewed after 14 days
  // Only send to expired memberships where:
  // 1. renewal_reminder_sent_at was more than 14 days ago
  // 2. User doesn't have any active membership (hasn't renewed yet)
  // 3. Membership is not transferred
  // 4. Membership is not frozen
  sendRenewalFollowUp: async (req, res) => {
    try {
      console.log('[FOLLOW-UP] Starting follow-up renewal reminders (14 days after last reminder)...');

      const now = new Date();
      const fourteenDaysAgo = new Date(now);
      fourteenDaysAgo.setDate(fourteenDaysAgo.getDate() - 14);

      // Find expired memberships where last reminder was sent 14+ days ago
      const candidateMemberships = await membershipRepository.findAll({
        where: {
          status: 'expired',
          is_active: false,
          is_transferred: false,
          renewal_reminder_sent_at: {
            lte: fourteenDaysAgo,
            not: null
          }
        }
      });

      console.log(`[FOLLOW-UP] Found ${candidateMemberships.length} candidate memberships for follow-up`);

      let totalSent = 0;
      let totalSkipped = 0;
      let totalFailed = 0;
      const skipReasons = {
        hasActiveMembership: 0,
        isFrozen: 0,
        noEmail: 0,
        notMember: 0
      };
      const logs = [];

      for (const membership of candidateMemberships) {
        try {
          // Enrich with user and plan data
          const user = await userRepository.findById(membership.user_id);
          const plan = await membershipPlanRepository.findById(membership.membership_plan_id);

          // Check 1: User must be a member with email
          if (!user || user.role !== 'member') {
            totalSkipped++;
            skipReasons.notMember++;
            logs.push(`[SKIP] User ID ${membership.user_id} - Not a member role`);
            continue;
          }

          if (!user.email) {
            totalSkipped++;
            skipReasons.noEmail++;
            logs.push(`[SKIP] User ${user.name} - No email address`);
            continue;
          }

          // Check 2: User should NOT have any active membership (belum renew)
          const activeMemberships = await membershipRepository.findAll({
            where: {
              user_id: membership.user_id,
              status: 'active',
              is_active: true,
              is_transferred: false
            }
          });

          if (activeMemberships && activeMemberships.length > 0) {
            totalSkipped++;
            skipReasons.hasActiveMembership++;
            logs.push(`[SKIP] User ${user.name} - Already has active membership (renewed)`);
            continue;
          }

          // Check 3: Membership should NOT be frozen
          const activeFreezes = await prisma.membershipFreeze.findMany({
            where: {
              membership_id: membership.id,
              status: 'active',
            }
          });

          if (activeFreezes && activeFreezes.length > 0) {
            totalSkipped++;
            skipReasons.isFrozen++;
            logs.push(`[SKIP] User ${user.name} - Membership is frozen`);
            continue;
          }

          // All checks passed - send follow-up email
          const emailResult = await emailService.sendRenewalReminder({
            email: user.email,
            userName: user.name,
            membershipPlanName: plan?.name || 'Membership',
            expiredDate: membership.end_date,
            reminderType: 'follow_up_14_days'
          });

          if (emailResult.success) {
            totalSent++;
            logs.push(`[SENT] Follow-up reminder to ${user.email} (${user.name})`);

            // Update renewal_reminder_sent_at timestamp
            const nowUtc = new Date();
            const nowWib = new Date(nowUtc.getTime() + 7 * 60 * 60 * 1000);
            const updatedBy = req.user?.id ? String(req.user?.id) : 'system';
            
            await membershipRepository.update(membership.id, {
              renewal_reminder_sent_at: nowWib,
              updated_by: updatedBy,
              updated_at: nowWib,
            });

          } else {
            totalFailed++;
            logs.push(`[FAILED] ${user.email} - ${emailResult.message}`);
          }

          // Small delay to avoid overwhelming email server
          await new Promise(resolve => setTimeout(resolve, 100));

        } catch (error) {
          totalFailed++;
          logs.push(`[ERROR] Membership ID ${membership.id} - ${error.message}`);
          console.error(`[FOLLOW-UP ERROR]`, error);
        }
      }

      const summaryLogs = [
        `[FOLLOW-UP] Completed:`,
        `  - Total candidates: ${candidateMemberships.length}`,
        `  - Emails sent: ${totalSent}`,
        `  - Skipped: ${totalSkipped}`,
        `    • Has active membership: ${skipReasons.hasActiveMembership}`,
        `    • Membership frozen: ${skipReasons.isFrozen}`,
        `    • No email: ${skipReasons.noEmail}`,
        `    • Not member role: ${skipReasons.notMember}`,
        `  - Failed: ${totalFailed}`
      ];

      summaryLogs.forEach(log => {
        console.log(log);
        logs.push(log);
      });

      const result = {
        success: true,
        totalCandidates: candidateMemberships.length,
        totalSent,
        totalSkipped,
        totalFailed,
        skipReasons,
        logs
      };

      // Determine response message
      let message = 'Follow-up renewal reminders sent successfully';
      if (totalSent === 0 && candidateMemberships.length === 0) {
        message = 'No memberships found that need follow-up reminders (14 days after last reminder)';
      } else if (totalSent === 0 && totalSkipped > 0) {
        message = `All ${totalSkipped} eligible memberships were skipped (members already renewed or membership frozen)`;
      } else if (totalFailed > 0) {
        message = `Follow-up completed with ${totalFailed} failures. ${totalSent} emails sent successfully.`;
      }

      return await logAndRespond({
        res,
        success: true,
        message,
        data: result,
        logParams: {
          action: 'send_follow_up_email',
          entity: 'membership',
          entity_id: null,
          flag_name: 'send follow-up renewal reminders (14 days)',
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id || null,
          request_body: req.body,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `Follow-up renewal reminders: ${totalSent} sent, ${totalSkipped} skipped, ${totalFailed} failed`,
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
          action: 'send_follow_up_email',
          entity: 'membership',
          entity_id: null,
          flag_name: 'send follow-up renewal reminders failed',
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id || null,
          request_body: req.body,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `Failed to send follow-up renewal reminders: ${err}`,
          error_code: '500',
          error_stack: err.stack,
        },
        statusCode: 500
      });
    }
  },
};
