import { membershipReportRepository } from './membershipReport.repository.js';
import { Parser } from 'json2csv';
import xlsx from 'xlsx';
import { success, error, cleanPrismaError } from '../../../utils/apiResponse.js';
import { getClientIp, getUserAgent } from '../../../utils/auditLogger.js';
import { logAndRespond } from '../../../utils/logAndRespond.js';

export const membershipReportController = {
  // Get membership data for table display
  async getData(req, res) {
    try {
      const { status, membership_plan_id, start_date, end_date, page = 1, limit = 50, search = '' } = req.query;
      
      const memberships = await membershipReportRepository.getMembershipReport({
        status,
        membership_plan_id,
        start_date,
        end_date
      });

      // Format data untuk tabel
      let formattedData = memberships.map(m => ({
        id: m.id,
        member_id: m.user.qr_code,
        member_name: m.user.name,
        email: m.user.email,
        phone: m.user.phone,
        membership_plan: m.membershipPlan.name,
        plan_level: m.membershipPlan.level,
        price: m.final_price,
        duration: `${m.membershipPlan.duration_value} ${m.membershipPlan.duration_unit}`,
        start_date: m.start_date,
        end_date: m.end_date,
        status: m.status,
        is_active: m.is_active,
        created_at: m.created_at,
        created_by: m.created_by
      }));

      if (search && search.trim() !== '') {
        const searchLower = search.toLowerCase();
        formattedData = formattedData.filter(item =>
          (item.member_name && item.member_name.toLowerCase().includes(searchLower)) ||
          (item.email && item.email.toLowerCase().includes(searchLower)) ||
          (item.membership_plan && item.membership_plan.toLowerCase().includes(searchLower)) ||
          (item.phone && item.phone.toLowerCase().includes(searchLower)) ||
          (item.plan_level && item.plan_level.toLowerCase().includes(searchLower))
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
        message: 'Membership data fetched successfully',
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
          entity: 'membership_report',
          entity_id: null,
          flag_name: 'get membership data for table display',
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id ? String(req.user?.id) : null,
          request_body: req.query,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `Membership data fetched successfully: ${paginatedData.length} records returned`,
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
          entity: 'membership_report',
          entity_id: null,
          flag_name: 'get membership data failed',
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id ? String(req.user?.id) : null,
          request_body: req.query,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `Failed to fetch membership data: ${err.message}`,
        },
        statusCode: 500
      });
    }
  },

  // Get membership summary statistics
  async getSummary(req, res) {
    try {
      const { start_date, end_date } = req.query;
      
      const summary = await membershipReportRepository.getMembershipSummary({
        start_date,
        end_date
      });
      
      return await logAndRespond({
        res,
        success: true,
        message: 'Membership summary fetched successfully',
        data: summary,
        logParams: {
          action: 'fetch',
          entity: 'membership_report',
          entity_id: null,
          flag_name: 'get membership summary',
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id ? String(req.user?.id) : null,
          request_body: req.query,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `Membership summary fetched successfully`,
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
          entity: 'membership_report',
          entity_id: null,
          flag_name: 'get membership summary failed',
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id ? String(req.user?.id) : null,
          request_body: req.query,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `Failed to fetch membership summary: ${err.message}`,
        },
        statusCode: 500
      });
    }
  },

  // Export membership report to CSV
  async exportCSV(req, res) {
    try {
      const { status, membership_plan_id, start_date, end_date } = req.query;
      
      const memberships = await membershipReportRepository.getMembershipReport({
        status,
        membership_plan_id,
        start_date,
        end_date
      });

      if (memberships.length === 0) {
        return await logAndRespond({
          res,
          success: false,
          message: 'No data found for the given filters',
          data: null,
          logParams: {
            action: 'export',
            entity: 'membership_report',
            entity_id: null,
            flag_name: 'export membership CSV - no data found',
            user_name: req.user?.name || 'system',
            user_email: req.user?.email || null,
            user_id: req.user?.id ? String(req.user?.id) : null,
            request_body: req.query,
            ip_address: getClientIp(req),
            user_agent: getUserAgent(req),
            message: 'Export membership CSV failed: No data found for the given filters',
          },
          statusCode: 404
        });
      }

      // Format data untuk CSV
      const csvData = memberships.map(m => ({
        'Member ID': m.user.qr_code,
        'Member Name': m.user.name,
        'Email': m.user.email,
        'Phone': m.user.phone,
        'Membership Plan': m.membershipPlan.name,
        'Plan Level': m.membershipPlan.level,
        'Price': m.final_price,
        'Duration': `${m.membershipPlan.duration_value} ${m.membershipPlan.duration_unit}`,
        'Start Date': new Date(m.start_date).toLocaleDateString('id-ID'),
        'End Date': new Date(m.end_date).toLocaleDateString('id-ID'),
        'Status': m.status,
        'Is Active': m.is_active ? 'Yes' : 'No',
        'Created At': new Date(m.created_at).toLocaleString('id-ID'),
        'Created By': m.created_by || '-'
      }));

      // Convert to CSV
      const parser = new Parser();
      const csv = parser.parse(csvData);

      // Log success
      await logAndRespond({
        res: null, // Don't send response yet
        success: true,
        message: 'Membership CSV exported successfully',
        data: null,
        logParams: {
          action: 'export',
          entity: 'membership_report',
          entity_id: null,
          flag_name: 'export membership CSV',
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id ? String(req.user?.id) : null,
          request_body: req.query,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `Membership CSV exported successfully: ${memberships.length} records`,
        },
        statusCode: 200
      });

      // Set headers untuk download
      const filename = `membership-report-${new Date().toISOString().split('T')[0]}.csv`;
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      
      // Add BOM for Excel to recognize UTF-8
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
          entity: 'membership_report',
          entity_id: null,
          flag_name: 'export membership CSV failed',
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id ? String(req.user?.id) : null,
          request_body: req.query,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `Failed to export membership CSV: ${err.message}`,
        },
        statusCode: 500
      });
    }
  },

  // Export membership report to Excel
  async exportExcel(req, res) {
    try {
      const { status, membership_plan_id, start_date, end_date } = req.query;
      
      const memberships = await membershipReportRepository.getMembershipReport({
        status,
        membership_plan_id,
        start_date,
        end_date
      });

      if (memberships.length === 0) {
        return await logAndRespond({
          res,
          success: false,
          message: 'No data found for the given filters',
          data: null,
          logParams: {
            action: 'export',
            entity: 'membership_report',
            entity_id: null,
            flag_name: 'export membership Excel - no data found',
            user_name: req.user?.name || 'system',
            user_email: req.user?.email || null,
            user_id: req.user?.id ? String(req.user?.id) : null,
            request_body: req.query,
            ip_address: getClientIp(req),
            user_agent: getUserAgent(req),
            message: 'Export membership Excel failed: No data found for the given filters',
          },
          statusCode: 404
        });
      }

      // Format data untuk Excel
      const excelData = memberships.map(m => ({
        'Member ID': m.user.qr_code,
        'Member Name': m.user.name,
        'Email': m.user.email,
        'Phone': m.user.phone,
        'Membership Plan': m.membershipPlan.name,
        'Plan Level': m.membershipPlan.level,
        'Price': m.final_price,
        'Duration': `${m.membershipPlan.duration_value} ${m.membershipPlan.duration_unit}`,
        'Start Date': new Date(m.start_date).toLocaleDateString('id-ID'),
        'End Date': new Date(m.end_date).toLocaleDateString('id-ID'),
        'Status': m.status,
        'Is Active': m.is_active ? 'Yes' : 'No',
        'Created At': new Date(m.created_at).toLocaleString('id-ID'),
        'Created By': m.created_by || '-'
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
        { wch: 12 }, // Plan Level
        { wch: 12 }, // Price
        { wch: 15 }, // Duration
        { wch: 15 }, // Start Date
        { wch: 15 }, // End Date
        { wch: 12 }, // Status
        { wch: 10 }, // Is Active
        { wch: 20 }, // Created At
        { wch: 15 }  // Created By
      ];
      ws['!cols'] = columnWidths;

      xlsx.utils.book_append_sheet(wb, ws, 'Membership Report');

      // Generate buffer
      const buffer = xlsx.write(wb, { type: 'buffer', bookType: 'xlsx' });

      // Log success
      await logAndRespond({
        res: null, // Don't send response yet
        success: true,
        message: 'Membership Excel exported successfully',
        data: null,
        logParams: {
          action: 'export',
          entity: 'membership_report',
          entity_id: null,
          flag_name: 'export membership Excel',
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id ? String(req.user?.id) : null,
          request_body: req.query,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `Membership Excel exported successfully: ${memberships.length} records`,
        },
        statusCode: 200
      });

      // Set headers untuk download
      const filename = `membership-report-${new Date().toISOString().split('T')[0]}.xlsx`;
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
          entity: 'membership_report',
          entity_id: null,
          flag_name: 'export membership Excel failed',
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id ? String(req.user?.id) : null,
          request_body: req.query,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `Failed to export membership Excel: ${err.message}`,
        },
        statusCode: 500
      });
    }
  },

  // Export expiring memberships to CSV
  async exportExpiringCSV(req, res) {
    try {
      const { days = 30 } = req.query;
      
      const memberships = await membershipReportRepository.getExpiringMemberships(
        Number(days),
        {}
      );

      if (memberships.length === 0) {
        return await logAndRespond({
          res,
          success: false,
          message: 'No expiring memberships found',
          data: null,
          logParams: {
            action: 'export',
            entity: 'membership_report',
            entity_id: null,
            flag_name: 'export expiring memberships CSV - no data found',
            user_name: req.user?.name || 'system',
            user_email: req.user?.email || null,
            user_id: req.user?.id ? String(req.user?.id) : null,
            request_body: req.query,
            ip_address: getClientIp(req),
            user_agent: getUserAgent(req),
            message: `Export expiring memberships CSV failed: No expiring memberships found within ${days} days`,
          },
          statusCode: 404
        });
      }

      // Format data untuk CSV
      const csvData = memberships.map(m => {
        const daysUntilExpiry = Math.ceil((new Date(m.end_date) - new Date()) / (1000 * 60 * 60 * 24));
        return {
          'Member ID': m.user.qr_code,
          'Member Name': m.user.name,
          'Email': m.user.email,
          'Phone': m.user.phone,
          'Membership Plan': m.membershipPlan.name,
          'Plan Level': m.membershipPlan.level,
          'End Date': new Date(m.end_date).toLocaleDateString('id-ID'),
          'Days Until Expiry': daysUntilExpiry
        };
      });

      // Convert to CSV
      const parser = new Parser();
      const csv = parser.parse(csvData);

      // Log success
      await logAndRespond({
        res: null, // Don't send response yet
        success: true,
        message: 'Expiring memberships CSV exported successfully',
        data: null,
        logParams: {
          action: 'export',
          entity: 'membership_report',
          entity_id: null,
          flag_name: 'export expiring memberships CSV',
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id ? String(req.user?.id) : null,
          request_body: req.query,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `Expiring memberships CSV exported successfully: ${memberships.length} records within ${days} days`,
        },
        statusCode: 200
      });

      // Set headers untuk download
      const filename = `expiring-memberships-${days}days-${new Date().toISOString().split('T')[0]}.csv`;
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
          entity: 'membership_report',
          entity_id: null,
          flag_name: 'export expiring memberships CSV failed',
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id ? String(req.user?.id) : null,
          request_body: req.query,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `Failed to export expiring memberships CSV: ${err.message}`,
        },
        statusCode: 500
      });
    }
  },

  // Export expiring memberships to Excel
  async exportExpiringExcel(req, res) {
    try {
      const { days = 30 } = req.query;
      
      const memberships = await membershipReportRepository.getExpiringMemberships(
        Number(days),
        {}
      );

      if (memberships.length === 0) {
        return await logAndRespond({
          res,
          success: false,
          message: 'No expiring memberships found',
          data: null,
          logParams: {
            action: 'export',
            entity: 'membership_report',
            entity_id: null,
            flag_name: 'export expiring memberships Excel - no data found',
            user_name: req.user?.name || 'system',
            user_email: req.user?.email || null,
            user_id: req.user?.id ? String(req.user?.id) : null,
            request_body: req.query,
            ip_address: getClientIp(req),
            user_agent: getUserAgent(req),
            message: `Export expiring memberships Excel failed: No expiring memberships found within ${days} days`,
          },
          statusCode: 404
        });
      }

      // Format data untuk Excel
      const excelData = memberships.map(m => {
        const daysUntilExpiry = Math.ceil((new Date(m.end_date) - new Date()) / (1000 * 60 * 60 * 24));
        return {
          'Member ID': m.user.qr_code,
          'Member Name': m.user.name,
          'Email': m.user.email,
          'Phone': m.user.phone,
          'Membership Plan': m.membershipPlan.name,
          'Plan Level': m.membershipPlan.level,
          'End Date': new Date(m.end_date).toLocaleDateString('id-ID'),
          'Days Until Expiry': daysUntilExpiry
        };
      });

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
        { wch: 12 }, // Plan Level
        { wch: 15 }, // End Date
        { wch: 18 }  // Days Until Expiry
      ];
      ws['!cols'] = columnWidths;

      xlsx.utils.book_append_sheet(wb, ws, 'Expiring Memberships');

      // Generate buffer
      const buffer = xlsx.write(wb, { type: 'buffer', bookType: 'xlsx' });

      // Log success
      await logAndRespond({
        res: null, // Don't send response yet
        success: true,
        message: 'Expiring memberships Excel exported successfully',
        data: null,
        logParams: {
          action: 'export',
          entity: 'membership_report',
          entity_id: null,
          flag_name: 'export expiring memberships Excel',
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id ? String(req.user?.id) : null,
          request_body: req.query,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `Expiring memberships Excel exported successfully: ${memberships.length} records within ${days} days`,
        },
        statusCode: 200
      });

      // Set headers untuk download
      const filename = `expiring-memberships-${days}days-${new Date().toISOString().split('T')[0]}.xlsx`;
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
          entity: 'membership_report',
          entity_id: null,
          flag_name: 'export expiring memberships Excel failed',
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id ? String(req.user?.id) : null,
          request_body: req.query,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `Failed to export expiring memberships Excel: ${err.message}`,
        },
        statusCode: 500
      });
    }
  },

  // Export new members report to CSV
  async exportNewMembersCSV(req, res) {
    try {
      const { start_date, end_date } = req.query;
      
      const memberships = await membershipReportRepository.getNewMembersReport({
        start_date,
        end_date
      });

      if (memberships.length === 0) {
        return await logAndRespond({
          res,
          success: false,
          message: 'No new members found for the given period',
          data: null,
          logParams: {
            action: 'export',
            entity: 'membership_report',
            entity_id: null,
            flag_name: 'export new members CSV - no data found',
            user_name: req.user?.name || 'system',
            user_email: req.user?.email || null,
            user_id: req.user?.id ? String(req.user?.id) : null,
            request_body: req.query,
            ip_address: getClientIp(req),
            user_agent: getUserAgent(req),
            message: 'Export new members CSV failed: No new members found for the given period',
          },
          statusCode: 404
        });
      }

      // Format data untuk CSV
      const csvData = memberships.map(m => ({
        'Member ID': m.user.qr_code,
        'Member Name': m.user.name,
        'Email': m.user.email,
        'Phone': m.user.phone,
        'Membership Plan': m.membershipPlan.name,
        'Plan Level': m.membershipPlan.level,
        'Price': m.final_price,
        'Join Date': new Date(m.created_at).toLocaleDateString('id-ID'),
        'Start Date': new Date(m.start_date).toLocaleDateString('id-ID'),
        'End Date': new Date(m.end_date).toLocaleDateString('id-ID'),
        'Status': m.status
      }));

      // Convert to CSV
      const parser = new Parser();
      const csv = parser.parse(csvData);

      // Log success
      await logAndRespond({
        res: null, // Don't send response yet
        success: true,
        message: 'New members CSV exported successfully',
        data: null,
        logParams: {
          action: 'export',
          entity: 'membership_report',
          entity_id: null,
          flag_name: 'export new members CSV',
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id ? String(req.user?.id) : null,
          request_body: req.query,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `New members CSV exported successfully: ${memberships.length} records`,
        },
        statusCode: 200
      });

      // Set headers untuk download
      const filename = `new-members-report-${new Date().toISOString().split('T')[0]}.csv`;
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
          entity: 'membership_report',
          entity_id: null,
          flag_name: 'export new members CSV failed',
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id ? String(req.user?.id) : null,
          request_body: req.query,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `Failed to export new members CSV: ${err.message}`,
        },
        statusCode: 500
      });
    }
  },

  // Export new members report to Excel
  async exportNewMembersExcel(req, res) {
    try {
      const { start_date, end_date } = req.query;
      
      const memberships = await membershipReportRepository.getNewMembersReport({
        start_date,
        end_date
      });

      if (memberships.length === 0) {
        return await logAndRespond({
          res,
          success: false,
          message: 'No new members found for the given period',
          data: null,
          logParams: {
            action: 'export',
            entity: 'membership_report',
            entity_id: null,
            flag_name: 'export new members Excel - no data found',
            user_name: req.user?.name || 'system',
            user_email: req.user?.email || null,
            user_id: req.user?.id ? String(req.user?.id) : null,
            request_body: req.query,
            ip_address: getClientIp(req),
            user_agent: getUserAgent(req),
            message: 'Export new members Excel failed: No new members found for the given period',
          },
          statusCode: 404
        });
      }

      // Format data untuk Excel
      const excelData = memberships.map(m => ({
        'Member ID': m.user.qr_code,
        'Member Name': m.user.name,
        'Email': m.user.email,
        'Phone': m.user.phone,
        'Membership Plan': m.membershipPlan.name,
        'Plan Level': m.membershipPlan.level,
        'Price': m.final_price,
        'Join Date': new Date(m.created_at).toLocaleDateString('id-ID'),
        'Start Date': new Date(m.start_date).toLocaleDateString('id-ID'),
        'End Date': new Date(m.end_date).toLocaleDateString('id-ID'),
        'Status': m.status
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
        { wch: 12 }, // Plan Level
        { wch: 12 }, // Price
        { wch: 15 }, // Join Date
        { wch: 15 }, // Start Date
        { wch: 15 }, // End Date
        { wch: 12 }  // Status
      ];
      ws['!cols'] = columnWidths;

      xlsx.utils.book_append_sheet(wb, ws, 'New Members Report');

      // Generate buffer
      const buffer = xlsx.write(wb, { type: 'buffer', bookType: 'xlsx' });

      // Log success
      await logAndRespond({
        res: null, // Don't send response yet
        success: true,
        message: 'New members Excel exported successfully',
        data: null,
        logParams: {
          action: 'export',
          entity: 'membership_report',
          entity_id: null,
          flag_name: 'export new members Excel',
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id ? String(req.user?.id) : null,
          request_body: req.query,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `New members Excel exported successfully: ${memberships.length} records`,
        },
        statusCode: 200
      });

      // Set headers untuk download
      const filename = `new-members-report-${new Date().toISOString().split('T')[0]}.xlsx`;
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
          entity: 'membership_report',
          entity_id: null,
          flag_name: 'export new members Excel failed',
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id ? String(req.user?.id) : null,
          request_body: req.query,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `Failed to export new members Excel: ${err.message}`,
        },
        statusCode: 500
      });
    }
  }
};
