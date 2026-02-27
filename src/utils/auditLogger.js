import { auditLogRepository } from '../modules/auditlog/auditlog.repository.js';
import { sendTelegramErrorAlert } from './telegramNotifier.js';

/**
 * Main audit logging function with success/error tracking
 * @param {Object} params - Audit log parameters
 * @param {string} params.action - Action type: insert, update, delete, read, login, logout
 * @param {string} params.entity - Entity name: users, membership, pt_session, etc
 * @param {number} params.entity_id - ID of affected record
 * @param {string} params.flag_name - Description of action
 * @param {string} params.user_name - Name of user performing action
 * @param {string} params.user_email - Email of user
 * @param {number} params.user_id - ID of user
 * @param {Object} params.request_body - Request body
 * @param {Object} params.changes - Before/after changes
 * @param {string} params.ip_address - Client IP
 * @param {string} params.user_agent - User agent string
 * @param {string} params.status - Status: success, error, warning (default: success)
 * @param {string} params.message - Success or error message
 * @param {string} params.error_code - HTTP status code or custom error code
 * @param {string} params.error_stack - Error stack trace (for debugging)
 * @param {Object} params.response_data - Response data (optional)
 */
export const logAudit = async ({
  action,
  entity,
  entity_id = null,
  flag_name,
  user_name = 'system',
  user_email = null,
  user_id = null,
  request_body = null,
  changes = null,
  ip_address = null,
  user_agent = null,
  status = 'success',
  message = null,
  error_code = null,
  error_stack = null,
  response_data = null,
}) => {
  try {
    const nowUtc = new Date();
    const nowWib = new Date(nowUtc.getTime() + 7 * 60 * 60 * 1000);
    const timestamp = nowWib;
    const created_at = nowWib;
    let sanitizedRequestBody = request_body;
    if (request_body && typeof request_body === 'object') {
      sanitizedRequestBody = { ...request_body };
      const sensitiveFields = ['password', 'token', 'secret', 'api_key', 'credit_card'];
      sensitiveFields.forEach(field => {
        if (sanitizedRequestBody[field]) {
          sanitizedRequestBody[field] = '***REDACTED***';
        }
      });
    }

    const auditData = {
      timestamp,
      created_at,
      action,
      entity,
      entity_id: entity_id ? Number(entity_id) : null,
      flag_name,
      user_name,
      user_email,
      user_id: user_id ? Number(user_id) : null,
      request_body: sanitizedRequestBody ? JSON.stringify(sanitizedRequestBody) : null,
      changes: changes ? JSON.stringify(changes) : null,
      ip_address,
      user_agent,
      status,
      message,
      error_code: error_code?.toString() || null,
      error_stack: process.env.NODE_ENV === 'production' ? null : error_stack, // Only log stack in development
      response_data: response_data ? JSON.stringify(response_data) : null,
    };

    const createdLog = await auditLogRepository.create(auditData);
    
    // Log to console in development
    if (process.env.NODE_ENV !== 'production') {
      console.log(`[AUDIT ${status.toUpperCase()}]`, {
        action,
        entity,
        entity_id,
        user: user_name,
        message: message || flag_name,
      });
    }

    return createdLog; // Return the created log with ID
  } catch (err) {
    // Don't throw error, just log it - audit logging should not break the main flow
    console.error('Failed to create audit log:', err);
    return null;
  }
};

export const logSuccess = async (params) => {
  return logAudit({
    ...params,
    status: 'success',
  });
};

export const logError = async (params) => {
  const errorLog = await logAudit({
    ...params,
    status: 'error',
  });

  // Auto-send Telegram alert for errors
  if (errorLog) {
    // Send telegram notification asynchronously (don't wait for it)
    sendTelegramErrorAlert({
      action: params.action,
      entity: params.entity,
      entity_id: params.entity_id,
      flag_name: params.flag_name,
      message: params.message,
      user_name: params.user_name,
      error_code: params.error_code,
      error_stack: params.error_stack,
      ip_address: params.ip_address,
      timestamp: errorLog.timestamp || errorLog.created_at
    }).catch(err => {
      // Silently fail - telegram notification should not break the flow
      console.error('[TELEGRAM] Failed to send error alert:', err.message);
    });
  }

  return errorLog;
};

export const logWarning = async (params) => {
  return logAudit({
    ...params,
    status: 'warning',
  });
};

/**
 * Update existing audit log entry
 * @param {number} logId - ID of audit log to update
 * @param {Object} updates - Fields to update
 * @param {string} updatedBy - Name of user updating the log
 */
export const updateAuditLog = async (logId, updates, updatedBy = 'system') => {
  try {
    console.log('[UPDATE AUDIT LOG] Attempting to update:', {
      logId,
      updatedBy,
      status: updates.status,
      message: updates.message?.substring(0, 50)
    });
    
    const nowUtc = new Date();
    const nowWib = new Date(nowUtc.getTime() + 7 * 60 * 60 * 1000);
    
    const updateData = {
      ...updates,
      updated_at: nowWib,
      updated_by: updatedBy
    };

    // Sanitize request_body if present
    if (updateData.request_body && typeof updateData.request_body === 'object') {
      const sanitized = { ...updateData.request_body };
      const sensitiveFields = ['password', 'token', 'secret', 'api_key', 'credit_card'];
      sensitiveFields.forEach(field => {
        if (sanitized[field]) {
          sanitized[field] = '***REDACTED***';
        }
      });
      updateData.request_body = JSON.stringify(sanitized);
    }

    // Stringify JSON fields
    if (updateData.changes && typeof updateData.changes === 'object') {
      updateData.changes = JSON.stringify(updateData.changes);
    }
    if (updateData.response_data && typeof updateData.response_data === 'object') {
      updateData.response_data = JSON.stringify(updateData.response_data);
    }

    const updatedLog = await auditLogRepository.update(logId, updateData);

    console.log('[UPDATE AUDIT LOG] Successfully updated audit log:', logId);

    if (process.env.NODE_ENV !== 'production') {
      console.log(`[AUDIT UPDATE]`, {
        logId,
        status: updateData.status,
        message: updateData.message,
      });
    }

    // Auto-send Telegram alert if status changed to error
    if (updateData.status === 'error' && updatedLog) {
      sendTelegramErrorAlert({
        action: updatedLog.action,
        entity: updatedLog.entity,
        entity_id: updatedLog.entity_id,
        flag_name: updatedLog.flag_name,
        message: updateData.message || updatedLog.message,
        user_name: updatedLog.user_name,
        error_code: updateData.error_code || updatedLog.error_code,
        error_stack: updateData.error_stack || updatedLog.error_stack,
        ip_address: updatedLog.ip_address,
        timestamp: updatedLog.timestamp || updatedLog.created_at
      }).catch(err => {
        console.error('[TELEGRAM] Failed to send error alert on update:', err.message);
      });
    }

    return updatedLog;
  } catch (err) {
    console.error('Failed to update audit log:', err);
  }
};

export const getClientIp = (req) => {
  return req.headers['x-forwarded-for']?.split(',')[0].trim() ||
         req.headers['x-real-ip'] ||
         req.socket?.remoteAddress ||
         req.connection?.remoteAddress ||
         req.ip ||
         'unknown';
};

export const getUserAgent = (req) => {
  return req.headers['user-agent'] || 'unknown';
};

export const auditMiddleware = (options = {}) => {
  return async (req, res, next) => {
    const originalSend = res.send;
    
    const startTime = Date.now();
    
    res.send = function (data) {
      res.send = originalSend; 
      
      let responseData;
      try {
        responseData = typeof data === 'string' ? JSON.parse(data) : data;
      } catch {
        responseData = data;
      }
      
      const status = res.statusCode >= 400 ? 'error' : 
                     res.statusCode >= 300 ? 'warning' : 'success';
      
      if (options.logAllRequests || status === 'error') {
        logAudit({
          action: req.method.toLowerCase(),
          entity: req.baseUrl?.split('/').pop() || 'unknown',
          flag_name: `${req.method} ${req.originalUrl}`,
          user_name: req.user?.name || 'anonymous',
          user_email: req.user?.email || null,
          user_id: req.user?.id || null,
          request_body: req.body,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          status,
          message: responseData?.message || null,
          error_code: res.statusCode.toString(),
          response_data: options.logResponseData ? responseData : null,
        }).catch(err => console.error('Audit middleware error:', err));
      }
      
      return originalSend.call(this, data);
    };
    
    next();
  };
};

export default {
  logAudit,
  logSuccess,
  logError,
  logWarning,
  auditMiddleware,
  getClientIp,
  getUserAgent,
};