import { checkinReportRepository } from './checkinReport.repository.js';
import { Parser } from 'json2csv';
import xlsx from 'xlsx';
import { success, error } from '../../../utils/apiResponse.js';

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

      return success(res, 'Checkin data fetched successfully', {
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

  // Get daily attendance summary
  async getDailySummary(req, res) {
    try {
      const { start_date, end_date } = req.query;
      
      const summary = await checkinReportRepository.getDailyAttendanceSummary({
        start_date,
        end_date
      });
      
      return success(res, 'Daily attendance summary fetched successfully', summary);
    } catch (err) {
      return error(res, err.message, null, 500);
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
      
      return success(res, 'Peak hours analysis fetched successfully', peakHours);
    } catch (err) {
      return error(res, err.message, null, 500);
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
      
      return success(res, 'Member attendance frequency fetched successfully', frequency);
    } catch (err) {
      return error(res, err.message, null, 500);
    }
  },

  // Get inactive members
  async getInactiveMembers(req, res) {
    try {
      const { days = 30 } = req.query;
      
      const inactiveMembers = await checkinReportRepository.getInactiveMembers(Number(days));
      
      return success(res, 'Inactive members fetched successfully', {
        days: Number(days),
        total: inactiveMembers.length,
        members: inactiveMembers
      });
    } catch (err) {
      return error(res, err.message, null, 500);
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
        return error(res, 'No checkin data found for the given filters', null, 404);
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

      // Set headers untuk download
      const filename = `checkin-report-${new Date().toISOString().split('T')[0]}.csv`;
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      
      res.write('\uFEFF');
      res.end(csv);
    } catch (err) {
      return error(res, err.message, null, 500);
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
        return error(res, 'No checkin data found for the given filters', null, 404);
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

      // Set headers untuk download
      const filename = `checkin-report-${new Date().toISOString().split('T')[0]}.xlsx`;
      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      
      res.end(buffer);
    } catch (err) {
      return error(res, err.message, null, 500);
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
        return error(res, 'No membership checkin data found', null, 404);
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

      // Set headers untuk download
      const filename = `membership-checkin-report-${new Date().toISOString().split('T')[0]}.csv`;
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      
      res.write('\uFEFF');
      res.end(csv);
    } catch (err) {
      return error(res, err.message, null, 500);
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
        return error(res, 'No membership checkin data found', null, 404);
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

      // Set headers untuk download
      const filename = `membership-checkin-report-${new Date().toISOString().split('T')[0]}.xlsx`;
      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      
      res.end(buffer);
    } catch (err) {
      return error(res, err.message, null, 500);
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
        return error(res, 'No attendance data found', null, 404);
      }

      // Convert to CSV
      const parser = new Parser();
      const csv = parser.parse(summary);

      // Set headers untuk download
      const filename = `daily-attendance-${new Date().toISOString().split('T')[0]}.csv`;
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      
      res.write('\uFEFF');
      res.end(csv);
    } catch (err) {
      return error(res, err.message, null, 500);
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
        return error(res, 'No attendance data found', null, 404);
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

      // Set headers untuk download
      const filename = `daily-attendance-${new Date().toISOString().split('T')[0]}.xlsx`;
      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      
      res.end(buffer);
    } catch (err) {
      return error(res, err.message, null, 500);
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
        return error(res, 'No member frequency data found', null, 404);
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

      // Set headers untuk download
      const filename = `member-frequency-${new Date().toISOString().split('T')[0]}.csv`;
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      
      res.write('\uFEFF');
      res.end(csv);
    } catch (err) {
      return error(res, err.message, null, 500);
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
        return error(res, 'No member frequency data found', null, 404);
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

      // Set headers untuk download
      const filename = `member-frequency-${new Date().toISOString().split('T')[0]}.xlsx`;
      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      
      res.end(buffer);
    } catch (err) {
      return error(res, err.message, null, 500);
    }
  },

  // Export inactive members to CSV
  async exportInactiveMembersCSV(req, res) {
    try {
      const { days = 30 } = req.query;
      
      const inactiveMembers = await checkinReportRepository.getInactiveMembers(Number(days));

      if (inactiveMembers.length === 0) {
        return error(res, 'No inactive members found', null, 404);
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

      // Set headers untuk download
      const filename = `inactive-members-${days}days-${new Date().toISOString().split('T')[0]}.csv`;
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      
      res.write('\uFEFF');
      res.end(csv);
    } catch (err) {
      return error(res, err.message, null, 500);
    }
  },

  // Export inactive members to Excel
  async exportInactiveMembersExcel(req, res) {
    try {
      const { days = 30 } = req.query;
      
      const inactiveMembers = await checkinReportRepository.getInactiveMembers(Number(days));

      if (inactiveMembers.length === 0) {
        return error(res, 'No inactive members found', null, 404);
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

      // Set headers untuk download
      const filename = `inactive-members-${days}days-${new Date().toISOString().split('T')[0]}.xlsx`;
      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      
      res.end(buffer);
    } catch (err) {
      return error(res, err.message, null, 500);
    }
  }
};
