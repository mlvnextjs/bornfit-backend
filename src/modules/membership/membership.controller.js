import { updateMembershipStatusCron } from '../../cron/updateMembershipStatus.js';
import { membershipRepository } from './membership.repository.js';
import { userRepository } from '../user/user.repository.js';
import { membershipPlanRepository } from '../membershipPlan/membershipPlan.repository.js';
import { success, error, cleanPrismaError } from '../../utils/apiResponse.js';
import { logAndRespond } from '../../utils/logAndRespond.js';
import { transactionRepository } from '../transaction/transaction.repository.js';
import { generateInvoicePDF } from '../../utils/invoiceGenerator.js';
import { generateAgreementPDF } from '../../utils/agreementGenerator.js';
import { emailService } from '../../utils/emailService.js';
import { getClientIp, getUserAgent, logSuccess, logError } from '../../utils/auditLogger.js';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const membershipController = {    
  getAll: async (req, res) => {
    try {
      const { page = 1, limit = 10, membership, role, search } = req.query;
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
          flag_name: 'get all memberships',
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
          flag_name: 'get all memberships failed',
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
    try {
      // Ambil semua membership user dengan status pending atau active
      const memberships = await membershipRepository.findAll({
        where: {
          user_id: userId,
          status: { in: ['pending', 'active'] }
        },
        orderBy: { start_date: 'asc' }
      });
      // Enrich dengan membershipPlan dan user
      const enriched = await Promise.all(memberships.map(async (membership) => {
        membership.user = await userRepository.findById(membership.user_id);
        membership.membershipPlan = await membershipPlanRepository.findById(membership.membership_plan_id);
        return membership;
      }));

      await logSuccess({
        action: 'fetch',
        entity: 'membership',
        entity_id: null,
        flag_name: `get membership by member ID`,
        user_name: req.user?.name || 'system',
        user_email: req.user?.email || null,
        user_id: userId || null,
        request_body: req.body || null,
        ip_address: getClientIp(req),
        user_agent: getUserAgent(req),
        message: `Get membership by member ID successfully`,
        response_data: enriched,
      });

      return await logAndRespond({
        res,
        success: true,
        message: 'Memberships (pending & active) fetched',
        data: enriched,
        logParams: {
          action: 'fetch',
          entity: 'membership',
          entity_id: null,
          flag_name: 'get membership by member ID',
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: userId || null,
          request_body: req.params,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: 'Get membership by member ID successfully',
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
  }
};
