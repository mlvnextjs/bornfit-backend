import { checkinReportRepository } from './checkinReport.repository.js';
import { Parser } from 'json2csv';
import xlsx from 'xlsx';
import { cleanPrismaError } from '../../../utils/apiResponse.js';
import { getClientIp, getUserAgent } from '../../../utils/auditLogger.js';
import { logAndRespond } from '../../../utils/logAndRespond.js';

export const checkinReportController = {
  // Get checkin data for table display
  async getData(req, res) {
    try {
      const { user_id, start_date, end_date, page = 1, limit = 50, search = '' } = req.query;
      
      const checkins = await checkinReportRepository.getCheckinReport({
        user_id,
        start_date,
        end_date
      });

      // Format data untuk tabel
      let formattedData = checkins.map(c => ({
        id: c.id,
        user_id: c.user.qr_code,
        user_name: c.user.name,
        email: c.user.email,
        phone: c.user.phone,
        role: c.user.role,
        checkin_time: c.checkin_time,
        location: c.location,
        latitude: c.latitude,
        longitude: c.longitude
      }));
      if (search && search.trim() !== '') {
        const searchLower = search.toLowerCase();
        formattedData = formattedData.filter(item =>
          (item.user_name && item.user_name.toLowerCase().includes(searchLower)) ||
          (item.email && item.email.toLowerCase().includes(searchLower)) ||
          (item.phone && item.phone.toLowerCase().includes(searchLower)) ||
          (item.role && item.role.toLowerCase().includes(searchLower)) ||
          (item.location && item.location.toLowerCase().includes(searchLower)) ||
          (item.status && item.status.toLowerCase().includes(searchLower))
        );
      }

      // Simple pagination
      const pageNum = Number(page);
      const limitNum = Number(limit);
      const startIndex = (pageNum - 1) * limitNum;
      const endIndex = startIndex + limitNum;
      const paginatedData = formattedData.slice(startIndex, endIndex);

      return await logAndRespond({
        res,
        success: true,
        message: 'Checkin data fetched successfully',
        data: {
          data: paginatedData,
          pagination: {
            total: formattedData.length,
            page: pageNum,
            limit: limitNum,
            total_pages: Math.ceil(formattedData.length / limitNum)
          }
        },
        logParams: {
          action: 'fetch',
          entity: 'checkin_report',
          entity_id: null,
          flag_name: 'get checkin data for table display',
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id ? String(req.user?.id) : null,
          request_body: req.query,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `Checkin data fetched successfully: ${paginatedData.length} records returned`,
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
          entity: 'checkin_report',
          entity_id: null,
          flag_name: 'get checkin data failed',
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id ? String(req.user?.id) : null,
          request_body: req.query,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `Failed to fetch checkin data: ${err.message}`,
        },
        statusCode: 500
      });
    }
  },

  // Get daily attendance summary
  async getDailySummary(req, res) {
    try {
      const { start_date, end_date } = req.query;
      
      const summary = await checkinReportRepository.getDailyAttendanceSummary({
        start_date,
        end_date
      });
      
      return await logAndRespond({
        res,
        success: true,
        message: 'Daily attendance summary fetched successfully',
        data: summary,
        logParams: {
          action: 'fetch',
          entity: 'checkin_report',
          entity_id: null,
          flag_name: 'get daily attendance summary',
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id ? String(req.user?.id) : null,
          request_body: req.query,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `Daily attendance summary fetched successfully`,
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
          entity: 'checkin_report',
          entity_id: null,
          flag_name: 'get daily attendance summary failed',
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id ? String(req.user?.id) : null,
          request_body: req.query,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `Failed to fetch daily attendance summary: ${err.message}`,
        },
        statusCode: 500
      });
    }
  },

  // Get peak hours analysis
  async getPeakHours(req, res) {
    try {
      const { start_date, end_date } = req.query;
      
      const peakHours = await checkinReportRepository.getPeakHoursAnalysis({
        start_date,
        end_date
      });
      
      return await logAndRespond({
        res,
        success: true,
        message: 'Peak hours analysis fetched successfully',
        data: peakHours,
        logParams: {
          action: 'fetch',
          entity: 'checkin_report',
          entity_id: null,
          flag_name: 'get peak hours analysis',
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id ? String(req.user?.id) : null,
          request_body: req.query,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `Peak hours analysis fetched successfully`,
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
          entity: 'checkin_report',
          entity_id: null,
          flag_name: 'get peak hours analysis failed',
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id ? String(req.user?.id) : null,
          request_body: req.query,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `Failed to fetch peak hours analysis: ${err.message}`,
        },
        statusCode: 500
      });
    }
  },

  // Get member attendance frequency
  async getMemberFrequency(req, res) {
    try {
      const { start_date, end_date, min_visits = 0 } = req.query;
      
      const frequency = await checkinReportRepository.getMemberAttendanceFrequency({
        start_date,
        end_date,
        min_visits: Number(min_visits)
      });
      
      return await logAndRespond({
        res,
        success: true,
        message: 'Member attendance frequency fetched successfully',
        data: frequency,
        logParams: {
          action: 'fetch',
          entity: 'checkin_report',
          entity_id: null,
          flag_name: 'get member attendance frequency',
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id ? String(req.user?.id) : null,
          request_body: req.query,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `Member attendance frequency fetched successfully`,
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
          entity: 'checkin_report',
          entity_id: null,
          flag_name: 'get member attendance frequency failed',
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id ? String(req.user?.id) : null,
          request_body: req.query,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `Failed to fetch member attendance frequency: ${err.message}`,
        },
        statusCode: 500
      });
    }
  },

  // Get inactive members
  async getInactiveMembers(req, res) {
    try {
      const { days = 30 } = req.query;
      
      const inactiveMembers = await checkinReportRepository.getInactiveMembers(Number(days));
      
      return await logAndRespond({
        res,
        success: true,
        message: 'Inactive members fetched successfully',
        data: {
          days: Number(days),
          total: inactiveMembers.length,
          members: inactiveMembers
        },
        logParams: {
          action: 'fetch',
          entity: 'checkin_report',
          entity_id: null,
          flag_name: 'get inactive members',
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id ? String(req.user?.id) : null,
          request_body: req.query,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `Inactive members fetched successfully: ${inactiveMembers.length} members found`,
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
          entity: 'checkin_report',
          entity_id: null,
          flag_name: 'get inactive members failed',
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id ? String(req.user?.id) : null,
          request_body: req.query,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `Failed to fetch inactive members: ${err.message}`,
        },
        statusCode: 500
      });
    }
  },

  // Export all checkins to CSV
  async exportCheckinCSV(req, res) {
    try {
      const { user_id, start_date, end_date } = req.query;
      
      const checkins = await checkinReportRepository.getCheckinReport({
        user_id,
        start_date,
        end_date
      });

      if (checkins.length === 0) {
        return await logAndRespond({
          res,
          success: false,
          message: 'No checkin data found for the given filters',
          data: null,
          logParams: {
            action: 'export',
            entity: 'checkin_report',
            entity_id: null,
            flag_name: 'export checkin CSV - no data found',
            user_name: req.user?.name || 'system',
            user_email: req.user?.email || null,
            user_id: req.user?.id ? String(req.user?.id) : null,
            request_body: req.query,
            ip_address: getClientIp(req),
            user_agent: getUserAgent(req),
            message: 'Export checkin CSV failed: No data found for the given filters',
          },
          statusCode: 404
        });
      }

      // Format data untuk CSV
      const csvData = checkins.map(c => ({
        'Checkin ID': c.id,
        'Member ID': c.user.qr_code,
        'Member Name': c.user.name,
        'Email': c.user.email,
        'Phone': c.user.phone,
        'Role': c.user.role,
        'Checkin Time': c.checkin_time ? new Date(c.checkin_time).toLocaleString('id-ID', { timeZone: 'UTC' }) : '-',
        'Latitude': c.latitude || '-',
        'Longitude': c.longitude || '-',
        'Created At': c.created_at ? new Date(c.created_at).toLocaleString('id-ID', { timeZone: 'UTC' }) : '-',
      }));

      // Convert to CSV
      const parser = new Parser();
      const csv = parser.parse(csvData);

      // Log success
      await logAndRespond({
        res: null, // Don't send response yet
        success: true,
        message: 'Checkin CSV exported successfully',
        data: null,
        logParams: {
          action: 'export',
          entity: 'checkin_report',
          entity_id: null,
          flag_name: 'export checkin CSV',
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id ? String(req.user?.id) : null,
          request_body: req.query,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `Checkin CSV exported successfully: ${checkins.length} records`,
        },
        statusCode: 200
      });

      // Set headers untuk download
      const filename = `checkin-report-${new Date().toISOString().split('T')[0]}.csv`;
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      
      res.write('\uFEFF');
      res.end(csv);
    } catch (err) {
      return await logAndRespond({
        res,
        success: false,
        message: cleanPrismaError(err),
        data: null,
        logParams: {
          action: 'export',
          entity: 'checkin_report',
          entity_id: null,
          flag_name: 'export checkin CSV failed',
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id ? String(req.user?.id) : null,
          request_body: req.query,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `Failed to export checkin CSV: ${err.message}`,
        },
        statusCode: 500
      });
    }
  },

  // Export all checkins to Excel
  async exportCheckinExcel(req, res) {
    try {
      const { user_id, start_date, end_date } = req.query;
      
      const checkins = await checkinReportRepository.getCheckinReport({
        user_id,
        start_date,
        end_date
      });

      if (checkins.length === 0) {
        return await logAndRespond({
          res,
          success: false,
          message: 'No checkin data found for the given filters',
          data: null,
          logParams: {
            action: 'export',
            entity: 'checkin_report',
            entity_id: null,
            flag_name: 'export checkin Excel - no data found',
            user_name: req.user?.name || 'system',
            user_email: req.user?.email || null,
            user_id: req.user?.id ? String(req.user?.id) : null,
            request_body: req.query,
            ip_address: getClientIp(req),
            user_agent: getUserAgent(req),
            message: 'Export checkin Excel failed: No data found for the given filters',
          },
          statusCode: 404
        });
      }

      // Format data untuk Excel
      const excelData = checkins.map(c => ({
        'Checkin ID': c.id,
        'Member ID': c.user.qr_code,
        'Member Name': c.user.name,
        'Email': c.user.email,
        'Phone': c.user.phone,
        'Role': c.user.role,
        'Checkin Time': new Date(c.checkin_time).toLocaleString('id-ID'),
        'Latitude': c.latitude || '-',
        'Longitude': c.longitude || '-',
        'Created At': new Date(c.created_at).toLocaleString('id-ID')
      }));

      // Create workbook dan worksheet
      const wb = xlsx.utils.book_new();
      const ws = xlsx.utils.json_to_sheet(excelData);

      // Set column widths
      const columnWidths = [
        { wch: 12 }, // Checkin ID
        { wch: 38 }, // Member ID (UUID)
        { wch: 25 }, // Member Name
        { wch: 30 }, // Email
        { wch: 15 }, // Phone
        { wch: 10 }, // Role
        { wch: 20 }, // Checkin Time
        { wch: 15 }, // Latitude
        { wch: 15 }, // Longitude
        { wch: 20 }  // Created At
      ];
      ws['!cols'] = columnWidths;

      xlsx.utils.book_append_sheet(wb, ws, 'Checkin Report');

      // Generate buffer
      const buffer = xlsx.write(wb, { type: 'buffer', bookType: 'xlsx' });

      // Log success
      await logAndRespond({
        res: null, // Don't send response yet
        success: true,
        message: 'Checkin Excel exported successfully',
        data: null,
        logParams: {
          action: 'export',
          entity: 'checkin_report',
          entity_id: null,
          flag_name: 'export checkin Excel',
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id ? String(req.user?.id) : null,
          request_body: req.query,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `Checkin Excel exported successfully: ${checkins.length} records`,
        },
        statusCode: 200
      });

      // Set headers untuk download
      const filename = `checkin-report-${new Date().toISOString().split('T')[0]}.xlsx`;
      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      
      res.end(buffer);
    } catch (err) {
      return await logAndRespond({
        res,
        success: false,
        message: cleanPrismaError(err),
        data: null,
        logParams: {
          action: 'export',
          entity: 'checkin_report',
          entity_id: null,
          flag_name: 'export checkin Excel failed',
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id ? String(req.user?.id) : null,
          request_body: req.query,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `Failed to export checkin Excel: ${err.message}`,
        },
        statusCode: 500
      });
    }
  },

  // Export membership checkin logs to CSV
  async exportMembershipCheckinCSV(req, res) {
    try {
      const { user_id, membership_id, start_date, end_date } = req.query;
      
      const checkins = await checkinReportRepository.getMembershipCheckinReport({
        user_id,
        membership_id,
        start_date,
        end_date
      });

      if (checkins.length === 0) {
        return await logAndRespond({
          res,
          success: false,
          message: 'No membership checkin data found',
          data: null,
          logParams: {
            action: 'export',
            entity: 'checkin_report',
            entity_id: null,
            flag_name: 'export membership checkin CSV - no data found',
            user_name: req.user?.name || 'system',
            user_email: req.user?.email || null,
            user_id: req.user?.id ? String(req.user?.id) : null,
            request_body: req.query,
            ip_address: getClientIp(req),
            user_agent: getUserAgent(req),
            message: 'Export membership checkin CSV failed: No data found',
          },
          statusCode: 404
        });
      }

      // Format data untuk CSV
      const csvData = checkins.map(c => ({
        'Checkin ID': c.id,
        'Member ID': c.user.qr_code,
        'Member Name': c.user.name,
        'Email': c.user.email,
        'Phone': c.user.phone,
        'Membership Plan': c.membership.membershipPlan.name,
        'Plan Level': c.membership.membershipPlan.level,
        'Membership Status': c.membership.status,
        'Checkin Time': new Date(c.checkin_time).toLocaleString('id-ID'),
        'Latitude': c.latitude || '-',
        'Longitude': c.longitude || '-'
      }));

      // Convert to CSV
      const parser = new Parser();
      const csv = parser.parse(csvData);

      // Log success
      await logAndRespond({
        res: null, // Don't send response yet
        success: true,
        message: 'Membership checkin CSV exported successfully',
        data: null,
        logParams: {
          action: 'export',
          entity: 'checkin_report',
          entity_id: null,
          flag_name: 'export membership checkin CSV',
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id ? String(req.user?.id) : null,
          request_body: req.query,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `Membership checkin CSV exported successfully: ${checkins.length} records`,
        },
        statusCode: 200
      });

      // Set headers untuk download
      const filename = `membership-checkin-report-${new Date().toISOString().split('T')[0]}.csv`;
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      
      res.write('\uFEFF');
      res.end(csv);
    } catch (err) {
      return await logAndRespond({
        res,
        success: false,
        message: cleanPrismaError(err),
        data: null,
        logParams: {
          action: 'export',
          entity: 'checkin_report',
          entity_id: null,
          flag_name: 'export membership checkin CSV failed',
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id ? String(req.user?.id) : null,
          request_body: req.query,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `Failed to export membership checkin CSV: ${err.message}`,
        },
        statusCode: 500
      });
    }
  },

  // Export membership checkin logs to Excel
  async exportMembershipCheckinExcel(req, res) {
    try {
      const { user_id, membership_id, start_date, end_date } = req.query;
      
      const checkins = await checkinReportRepository.getMembershipCheckinReport({
        user_id,
        membership_id,
        start_date,
        end_date
      });

      if (checkins.length === 0) {
        return await logAndRespond({
          res,
          success: false,
          message: 'No membership checkin data found',
          data: null,
          logParams: {
            action: 'export',
            entity: 'checkin_report',
            entity_id: null,
            flag_name: 'export membership checkin Excel - no data found',
            user_name: req.user?.name || 'system',
            user_email: req.user?.email || null,
            user_id: req.user?.id ? String(req.user?.id) : null,
            request_body: req.query,
            ip_address: getClientIp(req),
            user_agent: getUserAgent(req),
            message: 'Export membership checkin Excel failed: No data found',
          },
          statusCode: 404
        });
      }

      // Format data untuk Excel
      const excelData = checkins.map(c => ({
        'Checkin ID': c.id,
        'Member ID': c.user.qr_code,
        'Member Name': c.user.name,
        'Email': c.user.email,
        'Phone': c.user.phone,
        'Membership Plan': c.membership.membershipPlan.name,
        'Plan Level': c.membership.membershipPlan.level,
        'Membership Status': c.membership.status,
        'Checkin Time': new Date(c.checkin_time).toLocaleString('id-ID'),
        'Latitude': c.latitude || '-',
        'Longitude': c.longitude || '-'
      }));

      // Create workbook dan worksheet
      const wb = xlsx.utils.book_new();
      const ws = xlsx.utils.json_to_sheet(excelData);

      // Set column widths
      const columnWidths = [
        { wch: 12 }, // Checkin ID
        { wch: 38 }, // Member ID (UUID)
        { wch: 25 }, // Member Name
        { wch: 30 }, // Email
        { wch: 15 }, // Phone
        { wch: 20 }, // Membership Plan
        { wch: 12 }, // Plan Level
        { wch: 18 }, // Membership Status
        { wch: 20 }, // Checkin Time
        { wch: 15 }, // Latitude
        { wch: 15 }  // Longitude
      ];
      ws['!cols'] = columnWidths;

      xlsx.utils.book_append_sheet(wb, ws, 'Membership Checkin');

      // Generate buffer
      const buffer = xlsx.write(wb, { type: 'buffer', bookType: 'xlsx' });

      // Log success
      await logAndRespond({
        res: null, // Don't send response yet
        success: true,
        message: 'Membership checkin Excel exported successfully',
        data: null,
        logParams: {
          action: 'export',
          entity: 'checkin_report',
          entity_id: null,
          flag_name: 'export membership checkin Excel',
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id ? String(req.user?.id) : null,
          request_body: req.query,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `Membership checkin Excel exported successfully: ${checkins.length} records`,
        },
        statusCode: 200
      });

      // Set headers untuk download
      const filename = `membership-checkin-report-${new Date().toISOString().split('T')[0]}.xlsx`;
      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      
      res.end(buffer);
    } catch (err) {
      return await logAndRespond({
        res,
        success: false,
        message: err.message,
        data: null,
        logParams: {
          action: 'export',
          entity: 'checkin_report',
          entity_id: null,
          flag_name: 'export membership checkin Excel failed',
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id ? String(req.user?.id) : null,
          request_body: req.query,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `Export membership checkin Excel failed: ${cleanPrismaError(err)}`,
        },
        statusCode: 500
      });
    }
  },

  // Export daily attendance summary to CSV
  async exportDailySummaryCSV(req, res) {
    try {
      const { start_date, end_date } = req.query;
      
      const summary = await checkinReportRepository.getDailyAttendanceSummary({
        start_date,
        end_date
      });

      if (summary.length === 0) {
        return await logAndRespond({
          res,
          success: false,
          message: 'No attendance data found',
          data: null,
          logParams: {
            action: 'export',
            entity: 'daily_attendance_summary',
            entity_id: null,
            flag_name: 'export daily attendance summary CSV failed',
            user_name: req.user?.name || 'system',
            user_email: req.user?.email || null,
            user_id: req.user?.id ? String(req.user?.id) : null,
            request_body: req.query,
            ip_address: getClientIp(req),
            user_agent: getUserAgent(req),
            message: 'No attendance data found for the given date range',
          },
          statusCode: 404
        });
      }

      // Convert to CSV
      const parser = new Parser();
      const csv = parser.parse(summary);

      // Log success
      await logAndRespond({
        res: null, // Don't send response yet
        success: true,
        message: 'Daily attendance summary CSV exported successfully',
        data: null,
        logParams: {
          action: 'export',
          entity: 'daily_attendance_summary',
          entity_id: null,
          flag_name: 'export daily attendance summary CSV',
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id ? String(req.user?.id) : null,
          request_body: req.query,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `Daily attendance summary CSV exported successfully: ${summary.length} records`,
        },
        statusCode: 200
      });

      // Set headers untuk download
      const filename = `daily-attendance-${new Date().toISOString().split('T')[0]}.csv`;
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      
      res.write('\uFEFF');
      res.end(csv);
    } catch (err) {
      return await logAndRespond({
        res,
        success: false,
        message: err.message,
        data: null,
        logParams: {
          action: 'export',
          entity: 'daily_attendance_summary',
          entity_id: null,
          flag_name: 'export daily attendance summary CSV failed',
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id ? String(req.user?.id) : null,
          request_body: req.query,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `Export daily attendance summary CSV failed: ${cleanPrismaError(err)}`,
        },
        statusCode: 500
      });
    }
  },

  // Export daily attendance summary to Excel
  async exportDailySummaryExcel(req, res) {
    try {
      const { start_date, end_date } = req.query;
      
      const summary = await checkinReportRepository.getDailyAttendanceSummary({
        start_date,
        end_date
      });

      if (summary.length === 0) {
        return await logAndRespond({
          res,
          success: false,
          message: 'No attendance data found',
          data: null,
          logParams: {
            action: 'export',
            entity: 'daily_attendance_summary',
            entity_id: null,
            flag_name: 'export daily attendance summary Excel failed',
            user_name: req.user?.name || 'system',
            user_email: req.user?.email || null,
            user_id: req.user?.id ? String(req.user?.id) : null,
            request_body: req.query,
            ip_address: getClientIp(req),
            user_agent: getUserAgent(req),
            message: 'No attendance data found for the given date range',
          },
          statusCode: 404
        });
      }

      // Create workbook dan worksheet
      const wb = xlsx.utils.book_new();
      const ws = xlsx.utils.json_to_sheet(summary);

      // Set column widths
      const columnWidths = [
        { wch: 15 }, // date
        { wch: 15 }, // total_checkins
        { wch: 15 }  // unique_members
      ];
      ws['!cols'] = columnWidths;

      xlsx.utils.book_append_sheet(wb, ws, 'Daily Attendance');

      // Generate buffer
      const buffer = xlsx.write(wb, { type: 'buffer', bookType: 'xlsx' });

      // Log success
      await logAndRespond({
        res: null, // Don't send response yet
        success: true,
        message: 'Daily attendance summary Excel exported successfully',
        data: null,
        logParams: {
          action: 'export',
          entity: 'daily_attendance_summary',
          entity_id: null,
          flag_name: 'export daily attendance summary Excel',
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id ? String(req.user?.id) : null,
          request_body: req.query,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `Daily attendance summary Excel exported successfully: ${summary.length} records`,
        },
        statusCode: 200
      });

      // Set headers untuk download
      const filename = `daily-attendance-${new Date().toISOString().split('T')[0]}.xlsx`;
      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      
      res.end(buffer);
    } catch (err) {
      return await logAndRespond({
        res,
        success: false,
        message: err.message,
        data: null,
        logParams: {
          action: 'export',
          entity: 'daily_attendance_summary',
          entity_id: null,
          flag_name: 'export daily attendance summary Excel failed',
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id ? String(req.user?.id) : null,
          request_body: req.query,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `Export daily attendance summary Excel failed: ${cleanPrismaError(err)}`,
        },
        statusCode: 500
      });
    }
  },

  // Export member frequency to CSV
  async exportMemberFrequencyCSV(req, res) {
    try {
      const { start_date, end_date, min_visits = 0 } = req.query;
      
      const frequency = await checkinReportRepository.getMemberAttendanceFrequency({
        start_date,
        end_date,
        min_visits: Number(min_visits)
      });

      if (frequency.length === 0) {
        return await logAndRespond({
          res,
          success: false,
          message: 'No member frequency data found',
          data: null,
          logParams: {
            action: 'export',
            entity: 'member_frequency',
            entity_id: null,
            flag_name: 'export member frequency CSV failed',
            user_name: req.user?.name || 'system',
            user_email: req.user?.email || null,
            user_id: req.user?.id ? String(req.user?.id) : null,
            request_body: req.query,
            ip_address: getClientIp(req),
            user_agent: getUserAgent(req),
            message: 'No member frequency data found for the given filters',
          },
          statusCode: 404
        });
      }

      // Format data
      const csvData = frequency.map(f => ({
        'Member ID': f.member_id,
        'Member Name': f.member_name,
        'Email': f.email,
        'Phone': f.phone,
        'Total Visits': f.total_visits,
        'First Visit': new Date(f.first_visit).toLocaleString('id-ID'),
        'Last Visit': new Date(f.last_visit).toLocaleString('id-ID')
      }));

      // Convert to CSV
      const parser = new Parser();
      const csv = parser.parse(csvData);

      // Log success
      await logAndRespond({
        res: null, // Don't send response yet
        success: true,
        message: 'Member frequency CSV exported successfully',
        data: null,
        logParams: {
          action: 'export',
          entity: 'member_frequency',
          entity_id: null,
          flag_name: 'export member frequency CSV',
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id ? String(req.user?.id) : null,
          request_body: req.query,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `Member frequency CSV exported successfully: ${frequency.length} records`,
        },
        statusCode: 200
      });

      // Set headers untuk download
      const filename = `member-frequency-${new Date().toISOString().split('T')[0]}.csv`;
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      
      res.write('\uFEFF');
      res.end(csv);
    } catch (err) {
      return await logAndRespond({
        res,
        success: false,
        message: err.message,
        data: null,
        logParams: {
          action: 'export',
          entity: 'member_frequency',
          entity_id: null,
          flag_name: 'export member frequency CSV failed',
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id ? String(req.user?.id) : null,
          request_body: req.query,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `Export member frequency CSV failed: ${cleanPrismaError(err)}`,
        },
        statusCode: 500
      });
    }
  },

  // Export member frequency to Excel
  async exportMemberFrequencyExcel(req, res) {
    try {
      const { start_date, end_date, min_visits = 0 } = req.query;
      
      const frequency = await checkinReportRepository.getMemberAttendanceFrequency({
        start_date,
        end_date,
        min_visits: Number(min_visits)
      });

      if (frequency.length === 0) {
        return await logAndRespond({
          res,
          success: false,
          message: 'No member frequency data found',
          data: null,
          logParams: {
            action: 'export',
            entity: 'member_frequency',
            entity_id: null,
            flag_name: 'export member frequency Excel failed',
            user_name: req.user?.name || 'system',
            user_email: req.user?.email || null,
            user_id: req.user?.id ? String(req.user?.id) : null,
            request_body: req.query,
            ip_address: getClientIp(req),
            user_agent: getUserAgent(req),
            message: 'No member frequency data found for the given filters',
          },
          statusCode: 404
        });
      }

      // Format data
      const excelData = frequency.map(f => ({
        'Member ID': f.member_id,
        'Member Name': f.member_name,
        'Email': f.email,
        'Phone': f.phone,
        'Total Visits': f.total_visits,
        'First Visit': new Date(f.first_visit).toLocaleString('id-ID'),
        'Last Visit': new Date(f.last_visit).toLocaleString('id-ID')
      }));

      // Create workbook dan worksheet
      const wb = xlsx.utils.book_new();
      const ws = xlsx.utils.json_to_sheet(excelData);

      // Set column widths
      const columnWidths = [
        { wch: 38 }, // Member ID (UUID)
        { wch: 25 }, // Member Name
        { wch: 30 }, // Email
        { wch: 15 }, // Phone
        { wch: 12 }, // Total Visits
        { wch: 20 }, // First Visit
        { wch: 20 }  // Last Visit
      ];
      ws['!cols'] = columnWidths;

      xlsx.utils.book_append_sheet(wb, ws, 'Member Frequency');

      // Generate buffer
      const buffer = xlsx.write(wb, { type: 'buffer', bookType: 'xlsx' });

      // Log success
      await logAndRespond({
        res: null, // Don't send response yet
        success: true,
        message: 'Member frequency Excel exported successfully',
        data: null,
        logParams: {
          action: 'export',
          entity: 'member_frequency',
          entity_id: null,
          flag_name: 'export member frequency Excel',
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id ? String(req.user?.id) : null,
          request_body: req.query,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `Member frequency Excel exported successfully: ${frequency.length} records`,
        },
        statusCode: 200
      });

      // Set headers untuk download
      const filename = `member-frequency-${new Date().toISOString().split('T')[0]}.xlsx`;
      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      
      res.end(buffer);
    } catch (err) {
      return await logAndRespond({
        res,
        success: false,
        message: cleanPrismaError(err),
        data: null,
        logParams: {
          action: 'export',
          entity: 'member_frequency',
          entity_id: null,
          flag_name: 'export member frequency Excel failed',
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id ? String(req.user?.id) : null,
          request_body: req.query,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `Export member frequency Excel failed: ${cleanPrismaError(err)}`,
        },
        statusCode: 500
      });
    }
  },

  // Export inactive members to CSV
  async exportInactiveMembersCSV(req, res) {
    try {
      const { days = 30 } = req.query;
      
      const inactiveMembers = await checkinReportRepository.getInactiveMembers(Number(days));

      if (inactiveMembers.length === 0) {
        return await logAndRespond({
          res,
          success: false,
          message: 'No inactive members found',
          data: null,
          logParams: {
            action: 'export',
            entity: 'inactive_members',
            entity_id: null,
            flag_name: 'export inactive members CSV failed',
            user_name: req.user?.name || 'system',
            user_email: req.user?.email || null,
            user_id: req.user?.id ? String(req.user?.id) : null,
            request_body: req.query,
            ip_address: getClientIp(req),
            user_agent: getUserAgent(req),
            message: 'No inactive members found for the given filters',
          },
          statusCode: 404
        });
      }

      // Format data
      const csvData = inactiveMembers.map(m => ({
        'Member ID': m.member_id,
        'Member Name': m.member_name,
        'Email': m.email,
        'Phone': m.phone,
        'Membership Plan': m.membership_plan,
        'Membership End Date': new Date(m.membership_end_date).toLocaleDateString('id-ID'),
        'Last Checkin': m.last_checkin ? new Date(m.last_checkin).toLocaleString('id-ID') : 'Never',
        'Days Inactive': m.days_inactive
      }));

      // Convert to CSV
      const parser = new Parser();
      const csv = parser.parse(csvData);

      // Log success
      await logAndRespond({
        res: null, // Don't send response yet
        success: true,
        message: 'Inactive members CSV exported successfully',
        data: null,
        logParams: {
          action: 'export',
          entity: 'inactive_members',
          entity_id: null,
          flag_name: 'export inactive members CSV',
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id ? String(req.user?.id) : null,
          request_body: req.query,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `Inactive members CSV exported successfully: ${inactiveMembers.length} records`,
        },
        statusCode: 200
      });

      // Set headers untuk download
      const filename = `inactive-members-${days}days-${new Date().toISOString().split('T')[0]}.csv`;
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      
      res.write('\uFEFF');
      res.end(csv);
    } catch (err) {
      return await logAndRespond({
        res,
        success: false,
        message: cleanPrismaError(err),
        data: null,
        logParams: {
          action: 'export',
          entity: 'inactive_members',
          entity_id: null,
          flag_name: 'export inactive members CSV failed',
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id ? String(req.user?.id) : null,
          request_body: req.query,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `Export inactive members CSV failed: ${cleanPrismaError(err)}`,
        },
        statusCode: 500
      });
    }
  },

  // Export inactive members to Excel
  async exportInactiveMembersExcel(req, res) {
    try {
      const { days = 30 } = req.query;
      
      const inactiveMembers = await checkinReportRepository.getInactiveMembers(Number(days));

      if (inactiveMembers.length === 0) {
        return await logAndRespond({
          res,
          success: false,
          message: 'No inactive members found',
          data: null,
          logParams: {
            action: 'export',
            entity: 'inactive_members',
            entity_id: null,
            flag_name: 'export inactive members Excel failed',
            user_name: req.user?.name || 'system',
            user_email: req.user?.email || null,
            user_id: req.user?.id ? String(req.user?.id) : null,
            request_body: req.query,
            ip_address: getClientIp(req),
            user_agent: getUserAgent(req),
            message: 'No inactive members found for the given filters',
          },
          statusCode: 404
        });
      }

      // Format data
      const excelData = inactiveMembers.map(m => ({
        'Member ID': m.member_id,
        'Member Name': m.member_name,
        'Email': m.email,
        'Phone': m.phone,
        'Membership Plan': m.membership_plan,
        'Membership End Date': new Date(m.membership_end_date).toLocaleDateString('id-ID'),
        'Last Checkin': m.last_checkin ? new Date(m.last_checkin).toLocaleString('id-ID') : 'Never',
        'Days Inactive': m.days_inactive
      }));

      // Create workbook dan worksheet
      const wb = xlsx.utils.book_new();
      const ws = xlsx.utils.json_to_sheet(excelData);

      // Set column widths
      const columnWidths = [
        { wch: 38 }, // Member ID (UUID)
        { wch: 25 }, // Member Name
        { wch: 30 }, // Email
        { wch: 15 }, // Phone
        { wch: 20 }, // Membership Plan
        { wch: 20 }, // Membership End Date
        { wch: 20 }, // Last Checkin
        { wch: 15 }  // Days Inactive
      ];
      ws['!cols'] = columnWidths;

      xlsx.utils.book_append_sheet(wb, ws, 'Inactive Members');

      // Generate buffer
      const buffer = xlsx.write(wb, { type: 'buffer', bookType: 'xlsx' });

      // Log success
      await logAndRespond({
        res: null, // Don't send response yet
        success: true,
        message: 'Inactive members Excel exported successfully',
        data: null,
        logParams: {
          action: 'export',
          entity: 'inactive_members',
          entity_id: null,
          flag_name: 'export inactive members Excel',
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id ? String(req.user?.id) : null,
          request_body: req.query,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `Inactive members Excel exported successfully: ${inactiveMembers.length} records`,
        },
        statusCode: 200
      });

      // Set headers untuk download
      const filename = `inactive-members-${days}days-${new Date().toISOString().split('T')[0]}.xlsx`;
      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      
      res.end(buffer);
    } catch (err) {
      return await logAndRespond({
        res,
        success: false,
        message: err.message,
        data: null,
        logParams: {
          action: 'export',
          entity: 'inactive_members',
          entity_id: null,
          flag_name: 'export inactive members Excel failed',
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id ? String(req.user?.id) : null,
          request_body: req.query,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `Export inactive members Excel failed: ${cleanPrismaError(err)}`,
        },
        statusCode: 500
      });
    }
  }
};
