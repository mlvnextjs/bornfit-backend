import { classPurchaseRepository } from './classpurchase.repository.js';
import { success, error, cleanPrismaError } from '../../utils/apiResponse.js';
import { transactionRepository } from '../transaction/transaction.repository.js';
import { logAudit, getClientIp, getUserAgent } from '../../utils/auditLogger.js';
import { generateInvoicePDF } from '../../utils/invoiceGenerator.js';
import { emailService } from '../../utils/emailService.js';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const classPurchaseController = {
  getAll: async (req, res) => {
    try {
      const page = parseInt(req.query.page) || 1;
      const limit = parseInt(req.query.limit) || 10;
      const search = req.query.search;
      let result;
      if (search) {
        result = await classPurchaseRepository.findBySearchPaginated(search, { page, limit });
      } else {
        result = await classPurchaseRepository.findAllPaginated({ page, limit });
      }
      return success(res, 'Class purchases paginated fetched', result);
    } catch (err) {
      return error(res, cleanPrismaError(err), null, 500);
    }
  },
  getById: async (req, res) => {
    try {
      const purchase = await classPurchaseRepository.findById(req.params.id);
      if (!purchase) return error(res, 'Class purchase not found', null, 404);
      return success(res, 'Class purchase fetched', purchase);
    } catch (err) {
      return error(res, cleanPrismaError(err), null, 500);
    }
  },
  create: async (req, res) => {
    try {
      const { user_id, class_id, price } = req.body;
      const user = req.user;
      const auth_user_id = req.user?.id ? String(req.user?.id) : null;
      const nowUtc = new Date();
      const nowWib = new Date(nowUtc.getTime() + 7 * 60 * 60 * 1000);
      
      // Prepare data - only send required fields
      const purchaseData = {
        user_id: Number(user_id),
        class_id: Number(class_id),
        price: Number(price),
        created_by: auth_user_id,
        updated_by: auth_user_id,
        created_at: nowWib,
        updated_at: nowWib,
      };
      
      // purchase_date has @default(now()) in schema, so don't send it
      
      const newPurchase = await classPurchaseRepository.create(purchaseData);
      
      // Auto-generate Invoice and send via email
      try {
        // Get full user, class, and event plan data
        const purchaseUser = await import('../user/user.repository.js').then(mod => mod.userRepository.findById(user_id));
        const classData = await import('../class/class.repository.js').then(mod => mod.classRepository.findById(class_id));
        const eventPlan = classData?.event_plan_id ? await import('../eventplan/eventplan.repository.js').then(mod => mod.eventPlanRepository.findById(classData.event_plan_id)) : null;
        
        // Create transaction record
        const transaction = await transactionRepository.createClassPurchaseTransaction({
          classPurchase: newPurchase,
          classData: classData,
          eventPlan: eventPlan || { name: 'Class', minutes_per_session: 60 },
          user: purchaseUser,
          adminName: user?.name || 'Admin',
          adminEmail: user?.email || process.env.ADMIN_EMAIL || 'admin@bornfitgym.com',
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
        await generateInvoicePDF(transaction, purchaseUser, invoicePath);
        
        // Send to member if email exists
        if (purchaseUser.email) {
          await emailService.sendInvoice({
            email: purchaseUser.email,
            userName: purchaseUser.name,
            invoicePath: invoicePath,
            invoiceNumber: transaction.invoice_number,
          });
        }
        
        // Send to admin (hardcoded + current logged-in admin)
        const adminEmails = [
          process.env.ADMIN_EMAIL || 'admin@bornfitgym.com',
        ];
        
        if (user?.email && !adminEmails.includes(user.email)) {
          adminEmails.push(user.email);
        }
        
        for (const adminEmail of adminEmails) {
          await emailService.sendInvoice({
            email: adminEmail,
            userName: 'Admin',
            memberName: purchaseUser.name,
            invoicePath: invoicePath,
            invoiceNumber: transaction.invoice_number,
            includeDocx: true,
            isAdminCopy: true,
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
        
        console.log('Class Purchase Invoice sent successfully');
      } catch (emailError) {
        console.error('Error generating/sending class purchase invoice:', emailError);
        // Don't fail the class purchase creation if email fails
      }
      
      // Log audit trail
      const purchaseUser = await import('../user/user.repository.js').then(mod => mod.userRepository.findById(user_id));
      await logAudit({
        action: 'insert',
        entity: 'class_purchase',
        entity_id: newPurchase.id,
        flag_name: `create class purchase for user: ${purchaseUser?.name || user_id}`,
        user_name: req.user?.name || 'system',
        user_email: req.user?.email || null,
        user_id: auth_user_id,
        request_body: req.body,
        ip_address: getClientIp(req),
        user_agent: getUserAgent(req),
      });
      
      return success(res, 'Class purchase created successfully', newPurchase, 201);
    } catch (err) {
      return error(res, cleanPrismaError(err), null, 500);
    }
  },
  update: async (req, res) => {
    try {
      const existing = await classPurchaseRepository.findById(req.params.id);
      if (!existing) {
        return error(res, 'Class purchase not found', null, 404);
      }
      
      const user = req.user;
      const auth_user_id = req.user?.id ? String(req.user?.id) : null;
      const nowUtc = new Date();
      const nowWib = new Date(nowUtc.getTime() + 7 * 60 * 60 * 1000);

      const data = { ...req.body, updated_by: auth_user_id, updated_at: nowWib };
      const updated = await classPurchaseRepository.update(req.params.id, data);
      
      // Log audit trail
      const changes = {
        before: existing,
        after: updated,
      };
      const purchaseUser = await import('../user/user.repository.js').then(mod => mod.userRepository.findById(updated.user_id));
      await logAudit({
        action: 'update',
        entity: 'class_purchase',
        entity_id: updated.id,
        flag_name: `update class purchase for user: ${purchaseUser?.name || updated.user_id}`,
        user_name: req.user?.name || 'system',
        user_email: req.user?.email || null,
        user_id: auth_user_id,
        request_body: req.body,
        changes,
        ip_address: getClientIp(req),
        user_agent: getUserAgent(req),
      });
      
      return success(res, 'Class purchase updated successfully', updated);
    } catch (err) {
      return error(res, cleanPrismaError(err), null, 500);
    }
  },
  delete: async (req, res) => {
    try {
      const existing = await classPurchaseRepository.findById(req.params.id);
      if (!existing) {
        return error(res, 'Class purchase not found', null, 404);
      }
      
      await classPurchaseRepository.delete(req.params.id);
      
      // Log audit trail
      const purchaseUser = await import('../user/user.repository.js').then(mod => mod.userRepository.findById(existing.user_id));
      await logAudit({
        action: 'delete',
        entity: 'class_purchase',
        entity_id: req.params.id,
        flag_name: `delete class purchase for user: ${purchaseUser?.name || existing.user_id}`,
        user_name: req.user?.name || 'system',
        user_email: req.user?.email || null,
        user_id: req.user?.id || null,
        request_body: { id: req.params.id },
        ip_address: getClientIp(req),
        user_agent: getUserAgent(req),
      });
      
      return success(res, 'Class purchase deleted', null);
    } catch (err) {
      return error(res, cleanPrismaError(err), null, 500);
    }
  }
};
