import { 
  getSecurityStats, 
  unblockIP, 
  unlockAccount 
} from '../../utils/bruteForceProtection.js';
import { logAndRespond } from '../../utils/logAndRespond.js';
import { getClientIp, getUserAgent } from '../../utils/auditLogger.js';

export const securityController = {
  // Dapatkan statistik keamanan
  getStats: async (req, res) => {
    try {
      const stats = await getSecurityStats();
      
      return await logAndRespond({
        res,
        success: true,
        message: 'Security statistics retrieved successfully',
        data: stats,
        logParams: {
          action: 'security_stats_view',
          entity: 'security',
          entity_id: null,
          flag_name: 'security stats viewed',
          user_name: req.user?.name,
          user_email: req.user?.email,
          user_id: req.user?.id ? String(req.user.id) : null,
          request_body: null,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `Admin ${req.user?.name} viewed security statistics`,
        },
        statusCode: 200
      });
    } catch (err) {
      return await logAndRespond({
        res,
        success: false,
        message: 'Failed to retrieve security statistics',
        data: null,
        logParams: {
          action: 'security_stats_view',
          entity: 'security',
          entity_id: null,
          flag_name: 'security stats view failed',
          user_name: req.user?.name,
          user_email: req.user?.email,
          user_id: req.user?.id ? String(req.user.id) : null,
          request_body: null,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `Failed to retrieve security statistics: ${err.message}`,
          error_stack: err.stack,
        },
        statusCode: 500
      });
    }
  },

  // Unblock IP address
  unblockIP: async (req, res) => {
    try {
      const { ip } = req.body;
      
      if (!ip) {
        return res.status(400).json({
          success: false,
          message: 'IP address is required',
          data: null
        });
      }

      const result = unblockIP(ip);
      
      return await logAndRespond({
        res,
        success: true,
        message: `IP ${ip} has been unblocked`,
        data: { ip, unblocked: result },
        logParams: {
          action: 'ip_unblock',
          entity: 'security',
          entity_id: ip,
          flag_name: 'IP unblocked',
          user_name: req.user?.name,
          user_email: req.user?.email,
          user_id: req.user?.id ? String(req.user.id) : null,
          request_body: { ip },
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `Admin ${req.user?.name} unblocked IP: ${ip}`,
        },
        statusCode: 200
      });
    } catch (err) {
      return await logAndRespond({
        res,
        success: false,
        message: 'Failed to unblock IP',
        data: null,
        logParams: {
          action: 'ip_unblock',
          entity: 'security',
          entity_id: null,
          flag_name: 'IP unblock failed',
          user_name: req.user?.name,
          user_email: req.user?.email,
          user_id: req.user?.id ? String(req.user.id) : null,
          request_body: req.body,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `Failed to unblock IP: ${err.message}`,
          error_stack: err.stack,
        },
        statusCode: 500
      });
    }
  },

  // Unlock account
  unlockAccount: async (req, res) => {
    try {
      const { email } = req.body;
      
      if (!email) {
        return res.status(400).json({
          success: false,
          message: 'Email is required',
          data: null
        });
      }

      const result = unlockAccount(email);
      
      return await logAndRespond({
        res,
        success: true,
        message: `Account ${email} has been unlocked`,
        data: { email, unlocked: result },
        logParams: {
          action: 'account_unlock',
          entity: 'security',
          entity_id: email,
          flag_name: 'account unlocked',
          user_name: req.user?.name,
          user_email: req.user?.email,
          user_id: req.user?.id ? String(req.user.id) : null,
          request_body: { email },
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `Admin ${req.user?.name} unlocked account: ${email}`,
        },
        statusCode: 200
      });
    } catch (err) {
      return await logAndRespond({
        res,
        success: false,
        message: 'Failed to unlock account',
        data: null,
        logParams: {
          action: 'account_unlock',
          entity: 'security',
          entity_id: null,
          flag_name: 'account unlock failed',
          user_name: req.user?.name,
          user_email: req.user?.email,
          user_id: req.user?.id ? String(req.user.id) : null,
          request_body: req.body,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `Failed to unlock account: ${err.message}`,
          error_stack: err.stack,
        },
        statusCode: 500
      });
    }
  }
};
