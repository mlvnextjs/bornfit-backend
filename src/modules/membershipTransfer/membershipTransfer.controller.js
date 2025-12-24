import { membershipTransferRepository } from './membershipTransfer.repository.js';
import { membershipRepository } from '../membership/membership.repository.js';
import { userRepository } from '../user/user.repository.js';
import { success, error, cleanPrismaError } from '../../utils/apiResponse.js';
import { logAudit, getClientIp, getUserAgent } from '../../utils/auditLogger.js';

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
      
      return success(res, 'Membership transfers fetched successfully', {
        page: parseInt(page),
        limit: parseInt(limit),
        total: filtered.length,
        transfers: paginated
      });
    } catch (err) {
      return error(res, cleanPrismaError(err), null, 500);
    }
  },
  
  getById: async (req, res) => {
    try {
      const transfer = await membershipTransferRepository.findById(req.params.id);
      if (!transfer) {
        return error(res, 'Membership transfer not found', null, 404);
      }
      return success(res, 'Membership transfer fetched successfully', transfer);
    } catch (err) {
      return error(res, cleanPrismaError(err), null, 500);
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
        return error(res, 'Source membership not found', null, 404);
      }
      if (fromMembership.status !== 'active') {
        return error(res, 'Can only transfer active membership', null, 400);
      }
      // Validasi to_user harus exist
      const toUser = await userRepository.findById(data.to_user_id);
      if (!toUser) {
        return error(res, 'Target user not found', null, 404);
      }
      
      // Validasi from_member_id dari membership
      if (fromMembership.user_id !== data.from_user_id) {
        return error(res, 'Source membership does not belong to the specified user', null, 400);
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
      
      // Log audit
      await logAudit({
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
      });
      
      return success(res, 'Membership transfer created successfully', enrichedTransfer, 201);
    } catch (err) {
      return error(res, cleanPrismaError(err), null, 500);
    }
  },
  
  update: async (req, res) => {
    try {
      const auth_user_id = req.user?.id ? String(req.user?.id) : null;
      const nowUtc = new Date();
      const nowWib = new Date(nowUtc.getTime() + 7 * 60 * 60 * 1000);
      const data = { 
        ...req.body, 
        updated_by: auth_user_id,
        updated_at: nowWib 
      };
      
      const transfer = await membershipTransferRepository.findById(req.params.id);
      if (!transfer) {
        return error(res, 'Membership transfer not found', null, 404);
      }
      
      const updated = await membershipTransferRepository.update(req.params.id, data);
      
      // Enrich response
      const enrichedTransfer = await membershipTransferRepository.findById(updated.id);
      
      // Log audit
      const changes = { before: transfer, after: updated };
      await logAudit({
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
      });
      
      return success(res, 'Membership transfer updated successfully', enrichedTransfer);
    } catch (err) {
      return error(res, cleanPrismaError(err), null, 500);
    }
  },
  
  delete: async (req, res) => {
    try {
      const transfer = await membershipTransferRepository.findById(req.params.id);
      if (!transfer) {
        return error(res, 'Membership transfer not found', null, 404);
      }
      
      await membershipTransferRepository.delete(req.params.id);
      
      // Log audit
      await logAudit({
        action: 'delete',
        entity: 'membership_transfer',
        entity_id: req.params.id,
        flag_name: `delete membership transfer request`,
        user_name: req.user?.name || 'system',
        user_email: req.user?.email || null,
        user_id: req.user?.id || null,
        request_body: { id: req.params.id },
        ip_address: getClientIp(req),
        user_agent: getUserAgent(req),
      });
      
      return success(res, 'Membership transfer deleted successfully', null);
    } catch (err) {
      return error(res, cleanPrismaError(err), null, 500);
    }
  },
  
  // Approve transfer - ini yang akan membuat membership baru untuk to_user
  approve: async (req, res) => {
    try {
      const auth_user_id = req.user?.id ? String(req.user?.id) : null;
      const transfer = await membershipTransferRepository.findById(req.params.id);
      if (!transfer) {
        return error(res, 'Membership transfer not found', null, 404);
      }
      
      if (transfer.status !== 'pending') {
        return error(res, 'Transfer is not pending', null, 400);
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
        updated_at: nowWib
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
      
      // Log audit
      await logAudit({
        action: 'update',
        entity: 'membership_transfer',
        entity_id: updatedTransfer.id,
        flag_name: `approve membership transfer from ${fromUser.name} to ${toUser.name}`,
        user_name: req.user?.name || 'system',
        user_email: req.user?.email || null,
        user_id: auth_user_id,
        request_body: { transfer_id: req.params.id, action: 'approve' },
        changes: { before: transfer, after: updatedTransfer },
        ip_address: getClientIp(req),
        user_agent: getUserAgent(req),
      });
      
      return success(res, 'Membership transfer approved successfully', enrichedTransfer);
    } catch (err) {
      return error(res, cleanPrismaError(err), null, 500);
    }
  },
  
  // Reject transfer
  reject: async (req, res) => {
    try {
      const auth_user_id = req.user?.id ? String(req.user?.id) : null;
      const transfer = await membershipTransferRepository.findById(req.params.id);
      if (!transfer) {
        return error(res, 'Membership transfer not found', null, 404);
      }
      
      if (transfer.status !== 'pending') {
        return error(res, 'Transfer is not pending', null, 400);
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
      
      // Log audit
      await logAudit({
        action: 'update',
        entity: 'membership_transfer',
        entity_id: updated.id,
        flag_name: `reject membership transfer request`,
        user_name: req.user?.name || 'system',
        user_email: req.user?.email || null,
        user_id: auth_user_id,
        request_body: { transfer_id: req.params.id, action: 'reject' },
        changes: { before: transfer, after: updated },
        ip_address: getClientIp(req),
        user_agent: getUserAgent(req),
      });
      
      return success(res, 'Membership transfer rejected successfully', enrichedTransfer);
    } catch (err) {
      return error(res, cleanPrismaError(err), null, 500);
    }
  },
};
