import { membershipFreezeRepository } from './membershipFreeze.repository.js';
import { membershipRepository } from '../membership/membership.repository.js';
import { cleanPrismaError } from '../../utils/apiResponse.js';
import { logAndRespond } from '../../utils/logAndRespond.js';
import { getClientIp, getUserAgent } from '../../utils/auditLogger.js';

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

      return await logAndRespond({
        res,
        success: true,
        message: 'Membership freezes fetched successfully',
        data: {
          page: parseInt(page),
          limit: parseInt(limit),
          total: filtered.length,
          freezes: paginated
        },
        logParams: {
          action: 'fetch',
          entity: 'membership_freeze',
          entity_id: null,
          flag_name: 'fetch membership freezes',
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id ? String(req.user?.id) : null,
          request_body: req.query,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `Fetched ${paginated.length} of ${filtered.length} membership freezes`,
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
          entity: 'membership_freeze',
          entity_id: null,
          flag_name: 'fetch membership freezes',
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id ? String(req.user?.id) : null,
          request_body: req.query,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `Error fetching membership freezes: ${cleanPrismaError(err)}`,
        },
        statusCode: 500
      });
    }
  },
  
  getById: async (req, res) => {
    try {
      const freeze = await membershipFreezeRepository.findById(req.params.id);
      if (!freeze) {
        return await logAndRespond({
          res,
          success: false,
          message: 'Membership freeze not found',
          data: null,
          logParams: {
            action: 'fetch',
            entity: 'membership_freeze',
            entity_id: req.params.id,
            flag_name: 'fetch membership freeze',
            user_name: req.user?.name || 'system',
            user_email: req.user?.email || null,
            user_id: req.user?.id ? String(req.user?.id) : null,
            request_body: req.params,
            ip_address: getClientIp(req),
            user_agent: getUserAgent(req),
            message: 'Membership freeze not found',
          },
          statusCode: 404
        });
      }

      return await logAndRespond({
        res,
        success: true,
        message: 'Membership freeze fetched successfully',
        data: freeze,
        logParams: {
          action: 'fetch',
          entity: 'membership_freeze',
          entity_id: req.params.id,
          flag_name: 'fetch membership freeze',
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id ? String(req.user?.id) : null,
          request_body: req.params,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: 'Fetched membership freeze successfully',
          response_data: freeze,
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
          entity: 'membership_freeze',
          entity_id: req.params.id,
          flag_name: 'fetch membership freeze',
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id ? String(req.user?.id) : null,
          request_body: req.params,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `Error fetching membership freeze: ${cleanPrismaError(err)}`,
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
      
      // Validasi membership harus aktif
      const membership = await membershipRepository.findById(data.membership_id);
      if (!membership) {
        return await logAndRespond({
          res,
          success: false,
          message: 'Membership not found',
          data: null,
          logParams: {
            action: 'insert',
            entity: 'membership_freeze',
            entity_id: null,
            flag_name: 'create membership freeze failed - membership not found',
            user_name: req.user?.name || 'system',
            user_email: req.user?.email || null,
            user_id: auth_user_id,
            request_body: req.body,
            ip_address: getClientIp(req),
            user_agent: getUserAgent(req),
            message: `Membership not found for ID: ${data.membership_id}`,
          },
          statusCode: 404
        });
      }
      if (membership.status !== 'active') {
        return await logAndRespond({
          res,
          success: false,
          message: 'Can only freeze active membership',
          data: null,
          logParams: {
            action: 'insert',
            entity: 'membership_freeze',
            entity_id: null,
            flag_name: 'create membership freeze failed - membership not active',
            user_name: req.user?.name || 'system',
            user_email: req.user?.email || null,
            user_id: auth_user_id,
            request_body: req.body,
            ip_address: getClientIp(req),
            user_agent: getUserAgent(req),
            message: `Membership is not active for ID: ${data.membership_id}`,
          },
          statusCode: 400
        });
      }
      
      // Cek apakah sudah ada freeze aktif
      const existingFreeze = await membershipFreezeRepository.findByMembershipId(data.membership_id);
      if (existingFreeze && existingFreeze.length > 0) {
        return await logAndRespond({
          res,
          success: false,
          message: 'Membership already has an active freeze',
          data: null,
          logParams: {
            action: 'insert',
            entity: 'membership_freeze',
            entity_id: null,
            flag_name: 'create membership freeze failed - active freeze exists',
            user_name: req.user?.name || 'system',
            user_email: req.user?.email || null,
            user_id: auth_user_id,
            request_body: req.body,
            ip_address: getClientIp(req),
            user_agent: getUserAgent(req),
            message: `Active membership freeze already exists for membership ID: ${data.membership_id}`,
          },
          statusCode: 400
        });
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
      
      return await logAndRespond({
        res,
        success: true,
        message: 'Membership freeze created successfully',
        data: enrichedFreeze,
        logParams: {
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
          message: `Membership freeze created successfully`,
          response_data: enrichedFreeze,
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
          entity: 'membership_freeze',
          entity_id: null,
          flag_name: 'create membership freeze failed',
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id ? String(req.user?.id) : null,
          request_body: req.body,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `Error creating membership freeze: ${cleanPrismaError(err)}`,
        },
        statusCode: 500
      });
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
        return await logAndRespond({
          res,
          success: false,
          message: 'Membership freeze not found',
          data: null,
          logParams: {
            action: 'update',
            entity: 'membership_freeze',
            entity_id: req.params.id,
            flag_name: 'update membership freeze failed - not found',
            user_name: req.user?.name || 'system',
            user_email: req.user?.email || null,
            user_id: auth_user_id,
            request_body: req.body,
            ip_address: getClientIp(req),
            user_agent: getUserAgent(req),
            message: `Membership freeze not found for ID: ${req.params.id}`,
          },
          statusCode: 404
        });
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
      
      const changes = {
        before: freeze,
        after: updated,
      };

      return await logAndRespond({
        res,
        success: true,
        message: 'Membership freeze updated successfully',
        data: enrichedFreeze,
        logParams: {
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
          message: `Membership freeze updated successfully`,
          response_data: enrichedFreeze,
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
          entity: 'membership_freeze',
          entity_id: req.params.id,
          flag_name: 'update membership freeze failed',
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id ? String(req.user?.id) : null,
          request_body: req.body,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `Error updating membership freeze: ${cleanPrismaError(err)}`,
        },
        statusCode: 500
      });
    }
  },
  
  delete: async (req, res) => {
    try {
      const existing = await membershipFreezeRepository.findById(req.params.id);
      if (!existing) {
        return await logAndRespond({
          res,
          success: false,
          message: 'Membership freeze not found',
          data: null,
          logParams: {
            action: 'delete',
            entity: 'membership_freeze',
            entity_id: req.params.id,
            flag_name: 'delete membership freeze failed - not found',
            user_name: req.user?.name || 'system',
            user_email: req.user?.email || null,
            user_id: req.user?.id ? String(req.user?.id) : null,
            request_body: { id: req.params.id },
            ip_address: getClientIp(req),
            user_agent: getUserAgent(req),
            message: `Membership freeze not found for ID: ${req.params.id}`,
          },
          statusCode: 404
        });
      }
      
      await membershipFreezeRepository.softDelete(req.params.id, req.user?.id || 'system');
      
      return await logAndRespond({
        res,
        success: true,
        message: 'Membership freeze deleted successfully',
        data: null,
        logParams: {
          action: 'delete',
          entity: 'membership_freeze',
          entity_id: req.params.id,
          flag_name: 'delete membership freeze',
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id ? String(req.user?.id) : null,
          request_body: { id: req.params.id, deleted_at: new Date(), deleted_by: req.user?.id ? String(req.user?.id) : 'system' },
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `Membership freeze soft deleted successfully`,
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
          entity: 'membership_freeze',
          entity_id: req.params.id,
          flag_name: 'delete membership freeze failed',
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id ? String(req.user?.id) : null,
          request_body: { id: req.params.id },
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `Error deleting membership freeze: ${cleanPrismaError(err)}`,
        },
        statusCode: 500
      });
    }
  },
  
  // Unfreeze membership
  unfreeze: async (req, res) => {
    try {
      const auth_user_id = req.user?.id ? String(req.user?.id) : null;
      const freeze = await membershipFreezeRepository.findById(req.params.id);
      if (!freeze) {
        return await logAndRespond({
          res,
          success: false,
          message: 'Membership freeze not found',
          data: null,
          logParams: {
            action: 'unfreeze',
            entity: 'membership_freeze',
            entity_id: req.params.id,
            flag_name: 'unfreeze membership failed - not found',
            user_name: req.user?.name || 'system',
            user_email: req.user?.email || null,
            user_id: auth_user_id,
            request_body: { freeze_id: req.params.id },
            ip_address: getClientIp(req),
            user_agent: getUserAgent(req),
            message: `Membership freeze not found for ID: ${req.params.id}`,
          },
          statusCode: 404
        });
      }
      
      if (freeze.status !== 'active') {
        return await logAndRespond({
          res,
          success: false,
          message: 'Freeze is not active',
          data: null,
          logParams: {
            action: 'unfreeze',
            entity: 'membership_freeze',
            entity_id: req.params.id,
            flag_name: 'unfreeze membership failed - freeze not active',
            user_name: req.user?.name || 'system',
            user_email: req.user?.email || null,
            user_id: auth_user_id,
            request_body: { freeze_id: req.params.id },
            ip_address: getClientIp(req),
            user_agent: getUserAgent(req),
            message: `Membership freeze is not active for ID: ${req.params.id}`,
          },
          statusCode: 400
        });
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
      
      const changes = {
        before: freeze,
        after: updated,
      };

      return await logAndRespond({
        res,
        success: true,
        message: 'Membership unfrozen successfully',
        data: enrichedFreeze,
        logParams: {
          action: 'unfreeze',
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
          message: `Membership unfrozen successfully`,
          response_data: enrichedFreeze,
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
          action: 'unfreeze',
          entity: 'membership_freeze',
          entity_id: req.params.id,
          flag_name: 'unfreeze membership failed',
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id ? String(req.user?.id) : null,
          request_body: { freeze_id: req.params.id, action: 'unfreeze' },
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `Error unfreezing membership: ${cleanPrismaError(err)}`,
        },
        statusCode: 500
      });
    }
  },
};
