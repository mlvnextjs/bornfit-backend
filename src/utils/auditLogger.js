import { auditLogRepository } from '../modules/auditlog/auditlog.repository.js';

/**
 * Utility function to log audit trail
 * @param {Object} params - Audit log parameters
 * @param {string} params.action - Action type: 'insert', 'update', 'delete'
 * @param {string} params.entity - Entity name: 'users', 'membership', 'pt_session', etc
 * @param {number} params.entity_id - ID of the affected record
 * @param {string} params.flag_name - Descriptive flag name
 * @param {string} params.user_name - Name of user who made the change or 'system'
 * @param {string} params.user_email - Email of user who made the change
 * @param {number} params.user_id - ID of user who made the change
 * @param {Object} params.request_body - Request body object
 * @param {Object} params.changes - Before/after changes object
 * @param {string} params.ip_address - IP address of the request
 * @param {string} params.user_agent - User agent of the request
 */
export const logAudit = async (params) => {
  try {
    const {
      action,
      entity,
      entity_id,
      flag_name,
      user_name = 'system',
      user_email,
      user_id,
      request_body,
      changes,
      ip_address,
      user_agent,
    } = params;

    const auditData = {
      action,
      entity,
      entity_id: entity_id ? Number(entity_id) : null,
      flag_name,
      user_name,
      user_email: user_email || null,
      user_id: user_id ? Number(user_id) : null,
      request_body: request_body ? JSON.stringify(request_body) : null,
      changes: changes ? JSON.stringify(changes) : null,
      ip_address: ip_address || null,
      user_agent: user_agent || null,
    };

    await auditLogRepository.create(auditData);
  } catch (err) {
    console.error('Failed to create audit log:', err);
    // Don't throw error to prevent blocking the main operation
  }
};

/**
 * Helper to extract IP address from request
 */
export const getClientIp = (req) => {
  return req.headers['x-forwarded-for']?.split(',')[0] || 
         req.headers['x-real-ip'] || 
         req.connection?.remoteAddress || 
         req.socket?.remoteAddress || 
         null;
};

/**
 * Helper to extract User Agent from request
 */
export const getUserAgent = (req) => {
  return req.headers['user-agent'] || null;
};
