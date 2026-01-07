import { membershipTransferRepository } from './membershipTransfer.repository.js';
import { membershipRepository } from '../membership/membership.repository.js';
import { userRepository } from '../user/user.repository.js';
import { success, error, cleanPrismaError } from '../../utils/apiResponse.js';
import { logAudit, getClientIp, getUserAgent, logSuccess, logError } from '../../utils/auditLogger.js';
import { logAndRespond } from '../../utils/logAndRespond.js';
import { response } from 'express';

export const membershipTransferController = {
  getAll: async (req, res) => {
    try {
      const { page = 1, limit = 10, status, from_user_id, to_user_id, search } = req.query;
      
      let where = {};
      if (status) {
        where.status = status;
      }
      if (from_user_id) {
        where.from_user_id = Number(from_user_id);
      }
      if (to_user_id) {
        where.to_user_id = Number(to_user_id);
      }
      
      const transfers = await membershipTransferRepository.findAll({ where });
      
      // Filter by search (from_user name, to_user name, status, reason)
      let filtered = transfers;
      if (search && search.trim() !== '') {
        const searchLower = search.toLowerCase();
        filtered = transfers.filter(t => 
          (t.fromMembership?.user?.name || '').toLowerCase().includes(searchLower) ||
          (t.toMembership?.user?.name || '').toLowerCase().includes(searchLower) ||
          (t.fromMembership?.membershipPlan?.name || '').toLowerCase().includes(searchLower) ||
          (t.status || '').toLowerCase().includes(searchLower) ||
          (t.reason || '').toLowerCase().includes(searchLower)
        );
      }
      
      // Pagination
      const startIdx = (page - 1) * limit;
      const endIdx = startIdx + parseInt(limit);
      const paginated = filtered.slice(startIdx, endIdx);

      return await logAndRespond({
        res,
        success: true,
        message: 'Membership transfers fetched successfully',
        data: {
          page: parseInt(page),
          limit: parseInt(limit),
          total: filtered.length,
          transfers: paginated
        },
        logParams: {
          action: 'fetch',
          entity: 'membership_transfer',
          entity_id: null,
          flag_name: 'view membership transfers list',
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id ? String(req.user?.id) : null,
          request_body: req.query,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `Fetched ${paginated.length} of ${filtered.length} membership transfers`,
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
          entity: 'membership_transfer',
          entity_id: null,
          flag_name: 'view membership transfers list',
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id ? String(req.user?.id) : null,
          request_body: req.query,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `Error fetching membership transfers: ${cleanPrismaError(err)}`,
        },
        statusCode: 500
      });
    }
  },
  
  getById: async (req, res) => {
    const auth_user_id = req.user?.id ? String(req.user?.id) : null;
    try {
      const transfer = await membershipTransferRepository.findById(req.params.id);
      if (!transfer) {
        return await logAndRespond({
          res,
          success: false,
          message: 'Membership transfer not found',
          data: null,
          logParams: {
            action: 'fetch',
            entity: 'membership_transfer',
            entity_id: req.params.id,
            flag_name: 'view membership transfer detail',
            user_name: req.user?.name || 'system',
            user_email: req.user?.email || null,
            user_id: auth_user_id,
            request_body: req.params,
            ip_address: getClientIp(req),
            user_agent: getUserAgent(req),
            message: 'Membership transfer not found',
          },
          statusCode: 404
        });
      }

      return await logAndRespond({
        res,
        success: true,
        message: 'Membership transfer fetched successfully',
        data: transfer,
        logParams: {
          action: 'fetch',
          entity: 'membership_transfer',
          entity_id: req.params.id,
          flag_name: 'view membership transfer detail',
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: auth_user_id,
          request_body: req.params,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: 'Fetched membership transfer detail successfully',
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
          entity: 'membership_transfer',
          entity_id: req.params.id,
          flag_name: 'view membership transfer detail',
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: auth_user_id,
          request_body: req.params,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `Error fetching membership transfer detail: ${cleanPrismaError(err)}`,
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
      // Validasi from_membership harus aktif
      const fromMembership = await membershipRepository.findById(data.from_membership_id);
      if (!fromMembership) {
        return await logAndRespond({
          res,
          success: false,
          message: 'Source membership not found',
          data: null,
          logParams: {
            action: 'insert',
            entity: 'membership_transfer',
            entity_id: null,
            flag_name: 'create membership transfer',
            user_name: req.user?.name || 'system',
            user_email: req.user?.email || null,
            user_id: auth_user_id,
            request_body: req.body,
            ip_address: getClientIp(req),
            user_agent: getUserAgent(req),
            message: 'Source membership not found',
          },
          statusCode: 404
        });
      }
      if (fromMembership.status !== 'active') {
        return await logAndRespond({
          res,
          success: false,
          message: 'Can only transfer active membership',
          data: null,
          logParams: {
            action: 'insert',
            entity: 'membership_transfer',
            entity_id: null,
            flag_name: 'create membership transfer',
            user_name: req.user?.name || 'system',
            user_email: req.user?.email || null,
            user_id: auth_user_id,
            request_body: req.body,
            ip_address: getClientIp(req),
            user_agent: getUserAgent(req),
            message: 'Source membership is not active',
          },
          statusCode: 400
        });
      }
      // Validasi to_user harus exist
      const toUser = await userRepository.findById(data.to_user_id);
      if (!toUser) {
        return await logAndRespond({
          res,
          success: false,
          message: 'Target user not found',
          data: null,
          logParams: {
            action: 'insert',
            entity: 'membership_transfer',
            entity_id: null,
            flag_name: 'create membership transfer',
            user_name: req.user?.name || 'system',
            user_email: req.user?.email || null,
            user_id: auth_user_id,
            request_body: req.body,
            ip_address: getClientIp(req),
            user_agent: getUserAgent(req),
            message: 'Target user not found',
          },
          statusCode: 404
        });
      }
      
      // Validasi from_member_id dari membership
      if (fromMembership.user_id !== data.from_user_id) {
        return await logAndRespond({
          res,
          success: false,
          message: 'Source membership does not belong to the specified user',
          data: null,
          logParams: {
            action: 'insert',
            entity: 'membership_transfer',
            entity_id: null,
            flag_name: 'create membership transfer',
            user_name: req.user?.name || 'system',
            user_email: req.user?.email || null,
            user_id: auth_user_id,
            request_body: req.body,
            ip_address: getClientIp(req),
            user_agent: getUserAgent(req),
            message: 'Source membership does not belong to the specified user',
          },
          statusCode: 400
        });
      }
      
      // Set status default
      if (!data.status) {
        data.status = 'pending';
      }
      
      // Set default fee jika tidak ada
      if (!data.fee) {
        data.fee = 0;
      }

      const transfer = await membershipTransferRepository.create(data);
      
      // Enrich response
      const enrichedTransfer = await membershipTransferRepository.findById(transfer.id);
      
      return await logAndRespond({
        res,
        success: true,
        message: 'Membership transfer created successfully',
        data: enrichedTransfer,
        logParams: {
          action: 'insert',
          entity: 'membership_transfer',
          entity_id: transfer.id,
          flag_name: `request membership transfer from user ID: ${data.from_user_id} to user ID: ${data.to_user_id}`,
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: auth_user_id,
          request_body: req.body,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: 'Membership transfer request created successfully',
          response_data: enrichedTransfer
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
          entity: 'membership_transfer',
          entity_id: null,
          flag_name: 'create membership transfer',
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: auth_user_id,
          request_body: req.body,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `Error creating membership transfer: ${err.message}`,
        },
        statusCode: 500
      });
    }
  },
  
  update: async (req, res) => {
    const auth_user_id = req.user?.id ? String(req.user?.id) : null;
    try {
      const nowUtc = new Date();
      const nowWib = new Date(nowUtc.getTime() + 7 * 60 * 60 * 1000);
      const data = { 
        ...req.body, 
        updated_by: auth_user_id,
        updated_at: nowWib 
      };
      
      const transfer = await membershipTransferRepository.findById(req.params.id);
      if (!transfer) {
        return await logAndRespond({
          res,
          success: false,
          message: 'Membership transfer not found',
          data: null,
          logParams: {
            action: 'update',
            entity: 'membership_transfer',
            entity_id: req.params.id,
            flag_name: 'update membership transfer',
            user_name: req.user?.name || 'system',
            user_email: req.user?.email || null,
            user_id: auth_user_id,
            request_body: req.body,
            ip_address: getClientIp(req),
            user_agent: getUserAgent(req),
            message: 'Membership transfer not found',
          },
          statusCode: 404
        });
      }
      
      const updated = await membershipTransferRepository.update(req.params.id, data);
      const enrichedTransfer = await membershipTransferRepository.findById(updated.id);
      const changes = { before: transfer, after: updated };

      return await logAndRespond({
        res,
        success: true,
        message: 'Membership transfer updated successfully',
        data: enrichedTransfer,
        logParams: {
          action: 'update',
          entity: 'membership_transfer',
          entity_id: updated.id,
          flag_name: `update membership transfer status to ${updated.status || transfer.status}`,
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: auth_user_id,
          request_body: req.body,
          changes,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: 'Membership transfer updated successfully',
          response_data: enrichedTransfer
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
          entity: 'membership_transfer',
          entity_id: req.params.id,
          flag_name: 'update membership transfer',
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: auth_user_id,
          request_body: req.body,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `Error updating membership transfer: ${err.message}`,
        },
        statusCode: 500
      });
    }
  },
  
  delete: async (req, res) => {
    try {
      const transfer = await membershipTransferRepository.findById(req.params.id);
      if (!transfer) {
        return await logAndRespond({
          res,
          success: false,
          message: 'Membership transfer not found',
          data: null,
          logParams: {
            action: 'delete',
            entity: 'membership_transfer',
            entity_id: req.params.id,
            flag_name: 'delete membership transfer',
            user_name: req.user?.name || 'system',
            user_email: req.user?.email || null,
            user_id: req.user?.id || null,
            request_body: req.body,
            ip_address: getClientIp(req),
            user_agent: getUserAgent(req),
            message: 'Membership transfer not found',
          },
          statusCode: 404
        });
      }
      
      await membershipTransferRepository.softDelete(req.params.id, req.user?.id || 'system');
      
      return await logAndRespond({
        res,
        success: true,
        message: 'Membership transfer deleted successfully',
        data: null,
        logParams: {
          action: 'delete',
          entity: 'membership_transfer',
          entity_id: req.params.id,
          flag_name: 'delete membership transfer request',
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id || null,
          request_body: { id: req.params.id, deleted_at: new Date(), deleted_by: req.user?.id ? String(req.user?.id) : 'system' },
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: 'Membership transfer soft deleted successfully',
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
          entity: 'membership_transfer',
          entity_id: req.params.id,
          flag_name: 'delete membership transfer',
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id || null,
          request_body: req.body,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `Error deleting membership transfer: ${err.message}`,
        },
        statusCode: 500
      });
    }
  },
  
  // Approve transfer - ini yang akan membuat membership baru untuk to_user
  approve: async (req, res) => {
    try {
      const auth_user_id = req.user?.id ? String(req.user?.id) : null;
      const transfer = await membershipTransferRepository.findById(req.params.id);
      if (!transfer) {
        return await logAndRespond({
          res,
          success: false,
          message: 'Membership transfer not found',
          data: null,
          logParams: {
            action: 'approve',
            entity: 'membership_transfer',
            entity_id: req.params.id,
            flag_name: 'approve membership transfer',
            user_name: req.user?.name || 'system',
            user_email: req.user?.email || null,
            user_id: req.user?.id || null,
            request_body: req.body,
            ip_address: getClientIp(req),
            user_agent: getUserAgent(req),
            message: 'Membership transfer not found',
          },
          statusCode: 404
        });
      }
      
      if (transfer.status !== 'pending') {
        return await logAndRespond({
          res,
          success: false,
          message: 'Transfer is not pending',
          data: null,
          logParams: {
            action: 'approve',
            entity: 'membership_transfer',
            entity_id: req.params.id,
            flag_name: 'approve membership transfer',
            user_name: req.user?.name || 'system',
            user_email: req.user?.email || null,
            user_id: req.user?.id || null,
            request_body: req.body,
            ip_address: getClientIp(req),
            user_agent: getUserAgent(req),
            message: 'Transfer is not pending',
          },
          statusCode: 400
        });
      }
      
      const nowUtc = new Date();
      const nowWib = new Date(nowUtc.getTime() + 7 * 60 * 60 * 1000);
      
      // Get membership & user details for notes
      const fromMembership = transfer.fromMembership;
      const fromUser = transfer.fromUser;
      const toUser = transfer.toUser;
      
      // 1. Nonaktifkan membership lama (from_membership) dengan note
      await membershipRepository.update(transfer.from_membership_id, {
        status: 'expired',
        is_active: false,
        note: `Transferred to ${toUser.name} (ID: ${toUser.id}) on ${nowWib.toLocaleDateString('id-ID')}. Original period: ${new Date(fromMembership.start_date).toLocaleDateString('id-ID')} - ${new Date(fromMembership.end_date).toLocaleDateString('id-ID')}`,
        updated_by: auth_user_id,
        updated_at: nowWib,
        is_transferred: true
      });
      
      // 2. Buat membership baru untuk to_user dengan PERIODE SAMA seperti asli
      // Menggunakan start_date dan end_date yang sama dari membership lama
      const newMembership = await membershipRepository.create({
        user_id: transfer.to_user_id,
        membership_plan_id: fromMembership.membership_plan_id,
        start_date: fromMembership.start_date, // Periode tetap sama
        end_date: fromMembership.end_date,     // Periode tetap sama
        sales_type: 'transfer',
        final_price: transfer.fee || 0,
        status: 'active',
        is_active: true,
        note: `Transferred from ${fromUser.name} (ID: ${fromUser.id}) on ${nowWib.toLocaleDateString('id-ID')}. Original period: ${new Date(fromMembership.start_date).toLocaleDateString('id-ID')} - ${new Date(fromMembership.end_date).toLocaleDateString('id-ID')}. Transfer fee: Rp ${(transfer.fee || 0).toLocaleString('id-ID')}`,
        previous_membership_id: transfer.from_membership_id, // Link ke membership lama
        created_by: auth_user_id,
        updated_by: auth_user_id,
        created_at: nowWib,
        updated_at: nowWib
      });
      
      // 3. Update transfer record
      const updatedTransfer = await membershipTransferRepository.update(req.params.id, {
        status: 'completed',
        to_membership_id: newMembership.id,
        approved_by: auth_user_id,
        approved_at: nowWib,
        updated_by: auth_user_id,
        updated_at: nowWib
      });
      
      // Enrich response
      const enrichedTransfer = await membershipTransferRepository.findById(updatedTransfer.id);
      
      return await logAndRespond({
        res,
        success: true,
        message: 'Membership transfer approved successfully',
        data: enrichedTransfer,
        logParams: {
          action: 'approve',
          entity: 'membership_transfer',
          entity_id: updatedTransfer.id,
          flag_name: `approve membership transfer from ${fromUser.name} to ${toUser.name}`,
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: auth_user_id,
          request_body: { transfer_id: req.params.id, action: 'approve' },
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: 'Membership transfer approved successfully',
          response_data: enrichedTransfer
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
          action: 'approve',
          entity: 'membership_transfer',
          entity_id: req.params.id,
          flag_name: 'approve membership transfer',
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id || null,
          request_body: req.body,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `Error approving membership transfer: ${err.message}`,
        },
        statusCode: 500
      });
    }
  },
  
  // Reject transfer
  reject: async (req, res) => {
    try {
      const auth_user_id = req.user?.id ? String(req.user?.id) : null;
      const transfer = await membershipTransferRepository.findById(req.params.id);
      if (!transfer) {
        return await logAndRespond({
          res,
          success: false,
          message: 'Membership transfer not found',
          data: null,
          logParams: {
            action: 'reject',
            entity: 'membership_transfer',
            entity_id: req.params.id,
            flag_name: 'reject membership transfer',
            user_name: req.user?.name || 'system',
            user_email: req.user?.email || null,
            user_id: req.user?.id || null,
            request_body: req.body,
            ip_address: getClientIp(req),
            user_agent: getUserAgent(req),
            message: 'Membership transfer not found',
          },
          statusCode: 404
        });
      }
      
      if (transfer.status !== 'pending') {
        return await logAndRespond({
          res,
          success: false,
          message: 'Transfer is not pending',
          data: null,
          logParams: {
            action: 'reject',
            entity: 'membership_transfer',
            entity_id: req.params.id,
            flag_name: 'reject membership transfer',
            user_name: req.user?.name || 'system',
            user_email: req.user?.email || null,
            user_id: req.user?.id || null,
            request_body: req.body,
            ip_address: getClientIp(req),
            user_agent: getUserAgent(req),
            message: 'Transfer is not pending',
          },
          statusCode: 400
        });
      }
      
      const nowUtc = new Date();
      const nowWib = new Date(nowUtc.getTime() + 7 * 60 * 60 * 1000);
      
      const updated = await membershipTransferRepository.update(req.params.id, {
        status: 'cancelled',
        updated_by: auth_user_id,
        updated_at: nowWib
      });
      
      // Enrich response
      const enrichedTransfer = await membershipTransferRepository.findById(updated.id);
      
      return await logAndRespond({
        res,
        success: true,
        message: 'Membership transfer rejected successfully',
        data: enrichedTransfer,
        logParams: {
          action: 'reject',
          entity: 'membership_transfer',
          entity_id: updated.id,
          flag_name: `reject membership transfer from ${transfer.from_user_name} to ${transfer.to_user_name}`,
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: auth_user_id,
          request_body: { transfer_id: req.params.id, action: 'reject' },
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: 'Membership transfer rejected successfully',
          response_data: enrichedTransfer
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
          action: 'reject',
          entity: 'membership_transfer',
          entity_id: req.params.id,
          flag_name: 'reject membership transfer',
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id || null,
          request_body: req.body,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `Error rejecting membership transfer: ${err.message}`,
        },
        statusCode: 500
      });
    }
  },
};
