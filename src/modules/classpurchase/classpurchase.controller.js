import { classPurchaseRepository } from './classpurchase.repository.js';
import { success, error, cleanPrismaError } from '../../utils/apiResponse.js';
import { transactionRepository } from '../transaction/transaction.repository.js';
import { logAudit, getClientIp, getUserAgent, logSuccess, logError } from '../../utils/auditLogger.js';
import { logAndRespond } from '../../utils/logAndRespond.js';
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
      const user_id = req.query.user_id;
      const class_id = req.query.class_id;
      let result;
      
      // Check if filtering by user_id and class_id
      if (user_id && class_id) {
        const purchases = await classPurchaseRepository.findByUserAndClass(user_id, class_id);
        return await logAndRespond({
          res,
          success: true,
          message: 'Class purchases filtered by user and class',
          data: purchases,
          logParams: {
            action: 'fetch',
            entity: 'class_purchase',
            entity_id: null,
            flag_name: `fetched class purchases by user and class`,
            user_name: req.user?.name || 'system',
            user_email: req.user?.email || null,
            user_id: req.user?.id ? String(req.user?.id) : null,
            request_body: req.query,
            ip_address: getClientIp(req),
            user_agent: getUserAgent(req),
            message: `Fetched class purchases by user_id: ${user_id}, class_id: ${class_id}`,
          },
          statusCode: 200
        });
      } else if (user_id) {
        result = await classPurchaseRepository.findByUserPaginated(user_id, { page, limit });
      } else if (search) {
        result = await classPurchaseRepository.findBySearchPaginated(search, { page, limit });
      } else {
        result = await classPurchaseRepository.findAllPaginated({ page, limit });
      }

      return await logAndRespond({
        res,
        success: true,
        message: 'Class purchases paginated fetched',
        data: result,
        logParams: {
          action: 'fetch',
          entity: 'class_purchase',
          entity_id: null,
          flag_name: `fetched class purchases paginated`,
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id ? String(req.user?.id) : null,
          request_body: req.query,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `Fetched class purchases paginated successfully - page: ${page}, limit: ${limit}, search: ${search || 'N/A'}`,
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
          entity: 'class_purchase',
          entity_id: null,
          flag_name: `fetch class purchases paginated failed`,
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id ? String(req.user?.id) : null,
          request_body: req.query,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `Error fetching class purchases paginated: ${cleanPrismaError(err)}`,
        },
        statusCode: 500
      });
    }
  },
  getById: async (req, res) => {
    try {
      const purchase = await classPurchaseRepository.findById(req.params.id);
      if (!purchase) {
        return await logAndRespond({
          res,
          success: false,
          message: 'Class purchase not found',
          data: null,
          logParams: {
            action: 'fetch',
            entity: 'class_purchase',
            entity_id: req.params.id,
            flag_name: `fetch class purchase detail failed`,
            user_name: req.user?.name || 'system',
            user_email: req.user?.email || null,
            user_id: req.user?.id ? String(req.user?.id) : null,
            request_body: req.params,
            ip_address: getClientIp(req),
            user_agent: getUserAgent(req),
            message: `Class purchase not found`,
          },
          statusCode: 404
        });
      }

      return await logAndRespond({
        res,
        success: true,
        message: 'Class purchase fetched',
        data: purchase,
        logParams: {
          action: 'fetch',
          entity: 'class_purchase',
          entity_id: req.params.id,
          flag_name: `fetch class purchase detail`,
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id ? String(req.user?.id) : null,
          request_body: req.params,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `Class purchase fetched successfully`,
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
          entity: 'class_purchase',
          entity_id: req.params.id,
          flag_name: `fetch class purchase detail failed`,
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id ? String(req.user?.id) : null,
          request_body: req.params,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `Error fetching class purchase detail: ${cleanPrismaError(err)}`,
        },
        statusCode: 500
      });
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
      
      // Get full user data for use in invoice and logging
      const purchaseUser = await import('../user/user.repository.js').then(mod => mod.userRepository.findById(user_id));
      
      // Auto-generate Invoice and send via email
      try {
        // Get class and event plan data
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
        
        await logSuccess({
          action: 'insert',
          entity: 'class_purchase',
          entity_id: transaction.id,
          flag_name: `create class purchase transaction for user: ${purchaseUser?.name || purchaseUser.id}`,
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: auth_user_id,
          request_body: req.body,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `Class Purchase Invoice sent successfully`,
        });

        console.log('Class Purchase Invoice sent successfully');
      } catch (emailError) {
        await logError({
          action: 'insert',
          entity: 'class_purchase',
          entity_id: newPurchase.id,
          flag_name: `error sending class purchase invoice for user: ${purchaseUser?.name || purchaseUser.id}`,
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: auth_user_id,
          request_body: req.body,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `Error generating/sending class purchase invoice: ${cleanPrismaError(emailError)}`,
        });

        console.error('Error generating/sending class purchase invoice:', emailError);
        // Don't fail the class purchase creation if email fails
      }
      
      return await logAndRespond({
        res,
        success: true,
        message: 'Class purchase created successfully',
        data: newPurchase,
        logParams: {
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
          message: `Class purchase created successfully`,
          response_data: newPurchase,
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
          action: 'insert',
          entity: 'class_purchase',
          entity_id: null,
          flag_name: `error creating class purchase for user: ${req.user?.name || req.user?.id}`,
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id || null,
          request_body: req.body,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `Error creating class purchase: ${cleanPrismaError(err)}`,
        },
        statusCode: 500
      });
    }
  },
  update: async (req, res) => {
    try {
      const existing = await classPurchaseRepository.findById(req.params.id);
      if (!existing) {
        return await logAndRespond({
          res,
          success: false,
          message: 'Class purchase not found',
          data: null,
          logParams: {
            action: 'update',
            entity: 'class_purchase',
            entity_id: req.params.id,
            flag_name: `update class purchase failed - not found`,
            user_name: req.user?.name || 'system',
            user_email: req.user?.email || null,
            user_id: req.user?.id ? String(req.user?.id) : null,
            request_body: req.body,
            ip_address: getClientIp(req),
            user_agent: getUserAgent(req),
            message: `Class purchase not found`,
          },
          statusCode: 404
        });
      }
      
      const user = req.user;
      const auth_user_id = req.user?.id ? String(req.user?.id) : null;
      const nowUtc = new Date();
      const nowWib = new Date(nowUtc.getTime() + 7 * 60 * 60 * 1000);

      const data = { ...req.body, updated_by: auth_user_id, updated_at: nowWib };
      const updated = await classPurchaseRepository.update(req.params.id, data);
      
      const changes = {
        before: existing,
        after: updated,
      };
      const purchaseUser = await import('../user/user.repository.js').then(mod => mod.userRepository.findById(updated.user_id));
      return await logAndRespond({
        res,
        success: true,
        message: 'Class purchase updated successfully',
        data: updated,
        logParams: {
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
          message: `Class purchase updated successfully`,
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
          entity: 'class_purchase',
          entity_id: req.params.id,
          flag_name: `error updating class purchase for user: ${req.user?.name || req.user?.id}`,
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id ? String(req.user?.id) : null,
          request_body: req.body,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `Error updating class purchase: ${cleanPrismaError(err)}`,
        },
        statusCode: 500
      });
    }
  },
  delete: async (req, res) => {
    try {
      const existing = await classPurchaseRepository.findById(req.params.id);
      if (!existing) {
        return await logAndRespond({
          res,
          success: false,
          message: 'Class purchase not found',
          data: null,
          logParams: {
            action: 'delete',
            entity: 'class_purchase',
            entity_id: req.params.id,
            flag_name: `delete class purchase failed - not found`,
            user_name: req.user?.name || 'system',
            user_email: req.user?.email || null,
            user_id: req.user?.id || null,
            request_body: { id: req.params.id },
            ip_address: getClientIp(req),
            user_agent: getUserAgent(req),
            message: `Class purchase not found`,
          },
          statusCode: 404
        });
      }
      
      await classPurchaseRepository.softDelete(req.params.id, req.user?.id || 'system');
      const purchaseUser = await import('../user/user.repository.js').then(mod => mod.userRepository.findById(existing.user_id));
      
      return await logAndRespond({
        res,
        success: true,
        message: 'Class purchase deleted',
        data: null,
        logParams: {
          action: 'delete',
          entity: 'class_purchase',
          entity_id: req.params.id,
          flag_name: `delete class purchase for user: ${purchaseUser?.name || existing.user_id}`,
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id || null,
          request_body: { id: req.params.id, deleted_at: new Date(), deleted_by: req.user?.id ? String(req.user?.id) : 'system' },
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `Class purchase soft deleted successfully`,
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
          entity: 'class_purchase',
          entity_id: req.params.id,
          flag_name: `error deleting class purchase for user: ${req.user?.name || req.user?.id}`,
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id || null,
          request_body: { id: req.params.id },
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `Error deleting class purchase: ${cleanPrismaError(err)}`,
        },
        statusCode: 500
      });
    }
  }
};
