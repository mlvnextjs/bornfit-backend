import { success, error } from './apiResponse.js';
import { logSuccess, logError } from './auditLogger.js';

// Helper untuk logging dan response sekaligus
export async function logAndRespond({
  res,
  success: isSuccess,
  message,
  data = null,
  logParams,
  statusCode,
  sendResponse = true
}) {
    const finalStatusCode = statusCode ?? (isSuccess ? 200 : 400);
    if (isSuccess) {
        await logSuccess(logParams);
        if (sendResponse && res) {
            return success(res, message, data, finalStatusCode);
        }
    } else {
        await logError(logParams);
        if (sendResponse && res) {
            return error(res, message, data, finalStatusCode);
        }
    }
}