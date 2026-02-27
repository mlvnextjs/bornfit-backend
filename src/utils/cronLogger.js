import { logSuccess, logError } from './auditLogger.js';

export const logCronToAudit = async ({
  jobName,
  action,
  entity,
  entity_id = null,
  success,
  message,
  responseData = null,
  changes = null,
  errorDetails = null,
  duration = null
}) => {
  const logParams = {
    action: action,
    entity: entity,
    entity_id: entity_id ? Number(entity_id) : null,
    flag_name: jobName,
    user_name: 'system',
    user_email: null,
    user_id: null,
    request_body: null,
    changes: changes,
    ip_address: 'cron-scheduler',
    user_agent: 'cron-job',
    message: message,
    status: success ? 'success' : 'error',
    response_data: responseData ? (duration ? {
      ...responseData,
      duration_ms: duration
    } : responseData) : (duration ? { duration_ms: duration } : null),
    error_code: success ? null : 'CRON_ERROR',
    error_stack: errorDetails?.stack || null
  };

  try {
    if (success) {
      await logSuccess(logParams);
    } else {
      await logError(logParams);
    }
  } catch (err) {
    console.error('[CRON] Failed to log to audit:', err);
  }
};
