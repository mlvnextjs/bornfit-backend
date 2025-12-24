import { membershipFreezeRepository } from './membershipFreeze.repository.js';
import { membershipRepository } from '../membership/membership.repository.js';
import { success, error, cleanPrismaError } from '../../utils/apiResponse.js';
import { logAudit, getClientIp, getUserAgent } from '../../utils/auditLogger.js';

export const membershipFreezeController = {
  getAll: async (req, res) => {
    try {
      const { page = 1, limit = 10, membership_id, status, search } = req.query;
      
      let where = {};
      if (membership_id) {
        where.membership_id = Number(membership_id);
      }
      if (status) {
        where.status = status;
      }
      
      const freezes = await membershipFreezeRepository.findAll({ where });
      
      // Filter by search (user name, reason, status)
      let filtered = freezes;
      if (search && search.trim() !== '') {
        const searchLower = search.toLowerCase();
        filtered = freezes.filter(f => 
          (f.membership?.user?.name || '').toLowerCase().includes(searchLower) ||
          (f.membership?.membershipPlan?.name || '').toLowerCase().includes(searchLower) ||
          (f.reason || '').toLowerCase().includes(searchLower) ||
          (f.status || '').toLowerCase().includes(searchLower)
        );
      }
      
      // Pagination
      const startIdx = (page - 1) * limit;
      const endIdx = startIdx + parseInt(limit);
      const paginated = filtered.slice(startIdx, endIdx);
      
      return success(res, 'Membership freezes fetched successfully', {
        page: parseInt(page),
        limit: parseInt(limit),
        total: filtered.length,
        freezes: paginated
      });
    } catch (err) {
      return error(res, cleanPrismaError(err), null, 500);
    }
  },
  
  getById: async (req, res) => {
    try {
      const freeze = await membershipFreezeRepository.findById(req.params.id);
      if (!freeze) {
        return error(res, 'Membership freeze not found', null, 404);
      }
      return success(res, 'Membership freeze fetched successfully', freeze);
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
      
      // Validasi membership harus aktif
      const membership = await membershipRepository.findById(data.membership_id);
      if (!membership) {
        return error(res, 'Membership not found', null, 404);
      }
      if (membership.status !== 'active') {
        return error(res, 'Can only freeze active membership', null, 400);
      }
      
      // Cek apakah sudah ada freeze aktif
      const existingFreeze = await membershipFreezeRepository.findByMembershipId(data.membership_id);
      if (existingFreeze && existingFreeze.length > 0) {
        return error(res, 'Membership already has an active freeze', null, 400);
      }
      
      // Set status default
      if (!data.status) {
        data.status = 'active';
      }
      
      // Set default fee jika tidak ada
      if (!data.fee) {
        data.fee = 0;
      }
      
      const freeze = await membershipFreezeRepository.create(data);
      
      // Set membership status to frozen if freeze is active
      if (data.status === 'active') {
        const freezeNote = `Frozen from ${new Date(data.freeze_at).toLocaleDateString('id-ID')} to ${data.unfreeze_at ? new Date(data.unfreeze_at).toLocaleDateString('id-ID') : 'TBD'}. Reason: ${data.reason || 'Not specified'}. Fee: Rp ${(data.fee || 0).toLocaleString('id-ID')}`;
        
        await membershipRepository.update(membership.id, {
          status: 'frozen',
          note: freezeNote,
          updated_by: auth_user_id,
        });
      }
      
      // Enrich response
      const enrichedFreeze = await membershipFreezeRepository.findById(freeze.id);
      
      // Log audit trail
      await logAudit({
        action: 'insert',
        entity: 'membership_freeze',
        entity_id: freeze.id,
        flag_name: `freeze membership for user: ${membership.user?.name || data.membership_id}`,
        user_name: req.user?.name || 'system',
        user_email: req.user?.email || null,
        user_id: auth_user_id,
        request_body: req.body,
        ip_address: getClientIp(req),
        user_agent: getUserAgent(req),
      });
      
      return success(res, 'Membership freeze created successfully', enrichedFreeze, 201);
    } catch (err) {
      return error(res, cleanPrismaError(err), null, 500);
    }
  },
  
  update: async (req, res) => {
    try {
      const nowUtc = new Date();
      const nowWib = new Date(nowUtc.getTime() + 7 * 60 * 60 * 1000);
      const auth_user_id = req.user?.id ? String(req.user?.id) : null;
      const data = { 
        ...req.body, 
        updated_by: auth_user_id,
        updated_at: nowWib 
      };
      
      const freeze = await membershipFreezeRepository.findById(req.params.id);
      if (!freeze) {
        return error(res, 'Membership freeze not found', null, 404);
      }
      
      // Jika status berubah menjadi completed, set unfreeze_at dan kembalikan membership ke active
      if (data.status === 'completed' && !data.unfreeze_at) {
        data.unfreeze_at = nowWib;
      }
      
      // Update membership status based on freeze status
      if (data.status === 'completed' || data.status === 'cancelled') {
        // Hitung durasi freeze dan perpanjang end_date
        const freezeDuration = new Date(freeze.unfreeze_at || nowWib) - new Date(freeze.freeze_at);
        const freezeDays = Math.ceil(freezeDuration / (1000 * 60 * 60 * 24));
        
        const membership = await membershipRepository.findById(freeze.membership_id);
        const oldEndDate = new Date(membership.end_date);
        const newEndDate = new Date(membership.end_date);
        newEndDate.setDate(newEndDate.getDate() + freezeDays);
        
        const unfreezeNote = `Unfrozen on ${nowWib.toLocaleDateString('id-ID')}. Freeze duration: ${freezeDays} days (${new Date(freeze.freeze_at).toLocaleDateString('id-ID')} - ${new Date(freeze.unfreeze_at || nowWib).toLocaleDateString('id-ID')}). End date extended from ${oldEndDate.toLocaleDateString('id-ID')} to ${newEndDate.toLocaleDateString('id-ID')}`;
        
        // Kembalikan membership ke active dan perpanjang end_date
        await membershipRepository.update(freeze.membership_id, {
          status: 'active',
          end_date: newEndDate,
          note: unfreezeNote,
          updated_by: auth_user_id,
        });
      } else if (data.status === 'active') {
        // Set membership ke frozen
        const freezeNote = `Frozen from ${new Date(freeze.freeze_at).toLocaleDateString('id-ID')} to ${freeze.unfreeze_at ? new Date(freeze.unfreeze_at).toLocaleDateString('id-ID') : 'TBD'}. Reason: ${freeze.reason || 'Not specified'}. Fee: Rp ${(freeze.fee || 0).toLocaleString('id-ID')}`;
        
        await membershipRepository.update(freeze.membership_id, {
          status: 'frozen',
          note: freezeNote,
          updated_by: auth_user_id,
        });
      }
      
      const updated = await membershipFreezeRepository.update(req.params.id, data);
      
      // Enrich response
      const enrichedFreeze = await membershipFreezeRepository.findById(updated.id);
      
      // Log audit trail
      const changes = {
        before: freeze,
        after: updated,
      };
      await logAudit({
        action: 'update',
        entity: 'membership_freeze',
        entity_id: updated.id,
        flag_name: `update freeze status to ${updated.status}`,
        user_name: req.user?.name || 'system',
        user_email: req.user?.email || null,
        user_id: auth_user_id,
        request_body: req.body,
        changes,
        ip_address: getClientIp(req),
        user_agent: getUserAgent(req),
      });
      
      return success(res, 'Membership freeze updated successfully', enrichedFreeze);
    } catch (err) {
      return error(res, cleanPrismaError(err), null, 500);
    }
  },
  
  delete: async (req, res) => {
    try {
      const existing = await membershipFreezeRepository.findById(req.params.id);
      if (!existing) {
        return error(res, 'Membership freeze not found', null, 404);
      }
      
      await membershipFreezeRepository.delete(req.params.id);
      
      // Log audit trail
      await logAudit({
        action: 'delete',
        entity: 'membership_freeze',
        entity_id: req.params.id,
        flag_name: `delete membership freeze`,
        user_name: req.user?.name || 'system',
        user_email: req.user?.email || null,
        user_id: req.user?.id || null,
        request_body: { id: req.params.id },
        ip_address: getClientIp(req),
        user_agent: getUserAgent(req),
      });
      
      return success(res, 'Membership freeze deleted successfully', null);
    } catch (err) {
      return error(res, cleanPrismaError(err), null, 500);
    }
  },
  
  // Unfreeze membership
  unfreeze: async (req, res) => {
    try {
      const auth_user_id = req.user?.id ? String(req.user?.id) : null;
      const freeze = await membershipFreezeRepository.findById(req.params.id);
      if (!freeze) {
        return error(res, 'Membership freeze not found', null, 404);
      }
      
      if (freeze.status !== 'active') {
        return error(res, 'Freeze is not active', null, 400);
      }
      
      const nowUtc = new Date();
      const nowWib = new Date(nowUtc.getTime() + 7 * 60 * 60 * 1000);
      
      const updated = await membershipFreezeRepository.update(req.params.id, {
        status: 'completed',
        unfreeze_at: nowWib,
        updated_by: auth_user_id,
        updated_at: nowWib
      });
      
      // Hitung durasi freeze dan perpanjang end_date
      const freezeDuration = nowWib - new Date(freeze.freeze_at);
      const freezeDays = Math.ceil(freezeDuration / (1000 * 60 * 60 * 24));
      
      const membership = await membershipRepository.findById(freeze.membership_id);
      const oldEndDate = new Date(membership.end_date);
      const newEndDate = new Date(membership.end_date);
      newEndDate.setDate(newEndDate.getDate() + freezeDays);
      
      const unfreezeNote = `Unfrozen on ${nowWib.toLocaleDateString('id-ID')}. Freeze duration: ${freezeDays} days (${new Date(freeze.freeze_at).toLocaleDateString('id-ID')} - ${nowWib.toLocaleDateString('id-ID')}). End date extended from ${oldEndDate.toLocaleDateString('id-ID')} to ${newEndDate.toLocaleDateString('id-ID')}. Reason: ${freeze.reason || 'Not specified'}`;
      
      // Kembalikan membership status ke active dan perpanjang end_date
      await membershipRepository.update(freeze.membership_id, {
        status: 'active',
        end_date: newEndDate,
        note: unfreezeNote,
        updated_by: auth_user_id,
      });
      
      // Enrich response
      const enrichedFreeze = await membershipFreezeRepository.findById(updated.id);
      
      // Log audit trail
      const changes = {
        before: freeze,
        after: updated,
      };
      await logAudit({
        action: 'update',
        entity: 'membership_freeze',
        entity_id: updated.id,
        flag_name: `unfreeze membership for user: ${membership.user?.name || freeze.membership_id}`,
        user_name: req.user?.name || 'system',
        user_email: req.user?.email || null,
        user_id: auth_user_id,
        request_body: { freeze_id: req.params.id, action: 'unfreeze' },
        changes,
        ip_address: getClientIp(req),
        user_agent: getUserAgent(req),
      });
      
      return success(res, 'Membership unfrozen successfully', enrichedFreeze);
    } catch (err) {
      return error(res, cleanPrismaError(err), null, 500);
    }
  },
};
