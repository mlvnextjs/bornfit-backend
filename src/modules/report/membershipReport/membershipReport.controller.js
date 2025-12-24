import { membershipReportRepository } from './membershipReport.repository.js';
import { Parser } from 'json2csv';
import xlsx from 'xlsx';
import { success, error } from '../../../utils/apiResponse.js';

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

      return success(res, 'Membership data fetched successfully', {
        data: paginatedData,
        pagination: {
          total: formattedData.length,
          page: pageNum,
          limit: limitNum,
          total_pages: Math.ceil(formattedData.length / limitNum)
        }
      });
    } catch (err) {
      return error(res, err.message, null, 500);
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
      
      return success(res, 'Membership summary fetched successfully', summary);
    } catch (err) {
      return error(res, err.message, null, 500);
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
        return error(res, 'No data found for the given filters', null, 404);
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

      // Set headers untuk download
      const filename = `membership-report-${new Date().toISOString().split('T')[0]}.csv`;
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      
      // Add BOM for Excel to recognize UTF-8
      res.write('\uFEFF');
      res.end(csv);
    } catch (err) {
      return error(res, err.message, null, 500);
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
        return error(res, 'No data found for the given filters', null, 404);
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

      // Set headers untuk download
      const filename = `membership-report-${new Date().toISOString().split('T')[0]}.xlsx`;
      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      
      res.end(buffer);
    } catch (err) {
      return error(res, err.message, null, 500);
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
        return error(res, 'No expiring memberships found', null, 404);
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

      // Set headers untuk download
      const filename = `expiring-memberships-${days}days-${new Date().toISOString().split('T')[0]}.csv`;
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      
      res.write('\uFEFF');
      res.end(csv);
    } catch (err) {
      return error(res, err.message, null, 500);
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
        return error(res, 'No expiring memberships found', null, 404);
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

      // Set headers untuk download
      const filename = `expiring-memberships-${days}days-${new Date().toISOString().split('T')[0]}.xlsx`;
      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      
      res.end(buffer);
    } catch (err) {
      return error(res, err.message, null, 500);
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
        return error(res, 'No new members found for the given period', null, 404);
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

      // Set headers untuk download
      const filename = `new-members-report-${new Date().toISOString().split('T')[0]}.csv`;
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      
      res.write('\uFEFF');
      res.end(csv);
    } catch (err) {
      return error(res, err.message, null, 500);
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
        return error(res, 'No new members found for the given period', null, 404);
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

      // Set headers untuk download
      const filename = `new-members-report-${new Date().toISOString().split('T')[0]}.xlsx`;
      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      
      res.end(buffer);
    } catch (err) {
      return error(res, err.message, null, 500);
    }
  }
};
