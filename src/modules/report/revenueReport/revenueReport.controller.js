import { revenueReportRepository } from './revenueReport.repository.js';
import { Parser } from 'json2csv';
import xlsx from 'xlsx';
import { success, error } from '../../../utils/apiResponse.js';

export const revenueReportController = {
  // Get revenue data for table display (combined all revenue sources)
  async getData(req, res) {
    try {
      const { start_date, end_date, page = 1, limit = 50, search = '' } = req.query;

      // Get all revenue sources
      const [memberships, freezes, transfers, classPurchases, ptSessions] = await Promise.all([
        revenueReportRepository.getMembershipRevenue({ start_date, end_date }),
        revenueReportRepository.getFreezeFeesRevenue({ start_date, end_date }),
        revenueReportRepository.getTransferFeesRevenue({ start_date, end_date }),
        revenueReportRepository.getClassPurchaseRevenue({ start_date, end_date }),
        revenueReportRepository.getPTSessionRevenue({ start_date, end_date })
      ]);

      // Format and combine all revenue data
      let formattedData = [
        ...memberships.filter(m => m.user).map(m => ({
          id: `M-${m.id}`,
          type: 'Membership',
          description: `${m.membershipPlan?.name || 'N/A'} - ${m.user.name}`,
          customer_name: m.user.name,
          customer_email: m.user.email,
          amount: m.final_price,
          date: m.created_at,
          details: {
            plan: m.membershipPlan?.name || 'N/A',
            level: m.membershipPlan?.level || 'N/A'
          }
        })),
        ...freezes.filter(f => f.membership?.user).map(f => ({
          id: `F-${f.id}`,
          type: 'Freeze Fee',
          description: `Freeze Fee - ${f.membership.user.name}`,
          customer_name: f.membership.user.name,
          customer_email: f.membership.user.email,
          amount: f.fee,
          date: f.created_at,
          details: {
            status: f.status,
            freeze_date: f.freeze_at
          }
        })),
        ...transfers.filter(t => t.fromUser).map(t => ({
          id: `T-${t.id}`,
          type: 'Transfer Fee',
          description: `Transfer Fee - ${t.fromUser.name}`,
          customer_name: t.fromUser.name,
          customer_email: t.fromUser.email,
          amount: t.fee,
          date: t.created_at,
          details: {
            status: t.status,
            transferred_to: t.toUser?.name || 'N/A'
          }
        })),
        ...classPurchases.filter(cp => cp.user && cp.class?.event_plan).map(cp => ({
          id: `CP-${cp.id}`,
          type: 'Class Purchase',
          description: `${cp.class.event_plan.name} - ${cp.user.name}`,
          customer_name: cp.user.name,
          customer_email: cp.user.email,
          amount: cp.price,
          date: cp.purchase_date,
          details: {
            class_name: cp.class.name || 'N/A',
            event_plan: cp.class.event_plan.name,
            instructor: cp.class.instructor?.name || 'N/A'
          }
        })),
        ...ptSessions.filter(pts => pts.user_member && pts.pt_session_plan).map(pts => ({
          id: `PTS-${pts.id}`,
          type: 'PT Session',
          description: `${pts.pt_session_plan.name} - ${pts.user_member.name}`,
          customer_name: pts.user_member.name,
          customer_email: pts.user_member.email,
          amount: pts.pt_session_plan.price,
          date: pts.created_at,
          details: {
            plan_name: pts.pt_session_plan.name,
            trainer: pts.user_pt?.name || 'N/A',
            max_sessions: pts.pt_session_plan.max_session,
            status: pts.status
          }
        }))
      ];

      // Filter by search if provided
      if (search && search.trim() !== '') {
        const searchLower = search.toLowerCase();
        formattedData = formattedData.filter(item =>
          (item.customer_name && item.customer_name.toLowerCase().includes(searchLower)) ||
          (item.customer_email && item.customer_email.toLowerCase().includes(searchLower)) ||
          (item.type && item.type.toLowerCase().includes(searchLower)) ||
          (item.description && item.description.toLowerCase().includes(searchLower))
        );
      }

      // Sort by date descending
      formattedData.sort((a, b) => new Date(b.date) - new Date(a.date));

      // Simple pagination
      const pageNum = Number(page);
      const limitNum = Number(limit);
      const startIndex = (pageNum - 1) * limitNum;
      const endIndex = startIndex + limitNum;
      const paginatedData = formattedData.slice(startIndex, endIndex);

      return success(res, 'Revenue data fetched successfully', {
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

  // Get revenue summary
  async getSummary(req, res) {
    try {
      const { start_date, end_date } = req.query;
      
      const summary = await revenueReportRepository.getRevenueSummary({
        start_date,
        end_date
      });
      
      return success(res, 'Revenue summary fetched successfully', summary);
    } catch (err) {
      return error(res, err.message, null, 500);
    }
  },

  // Get daily revenue
  async getDailyRevenue(req, res) {
    try {
      const { start_date, end_date } = req.query;
      
      const dailyRevenue = await revenueReportRepository.getDailyRevenue({
        start_date,
        end_date
      });
      
      return success(res, 'Daily revenue fetched successfully', dailyRevenue);
    } catch (err) {
      return error(res, err.message, null, 500);
    }
  },

  // Get revenue by membership plan
  async getRevenueByPlan(req, res) {
    try {
      const { start_date, end_date } = req.query;
      
      const revenueByPlan = await revenueReportRepository.getRevenueByMembershipPlan({
        start_date,
        end_date
      });
      
      return success(res, 'Revenue by membership plan fetched successfully', revenueByPlan);
    } catch (err) {
      return error(res, err.message, null, 500);
    }
  },

  // Export membership revenue to CSV
  async exportMembershipRevenueCSV(req, res) {
    try {
      const { start_date, end_date, membership_plan_id, sales_type } = req.query;
      
      const memberships = await revenueReportRepository.getMembershipRevenue({
        start_date,
        end_date,
        membership_plan_id,
        sales_type
      });

      if (memberships.length === 0) {
        return error(res, 'No membership revenue data found', null, 404);
      }

      // Format data untuk CSV
      const csvData = memberships.map(m => ({
        'Transaction Date': new Date(m.created_at).toLocaleDateString('id-ID'),
        'Member ID': m.user.qr_code,
        'Member Name': m.user.name,
        'Email': m.user.email,
        'Membership Plan': m.membershipPlan.name,
        'Plan Level': m.membershipPlan.level,
        'Sales Type': m.sales_type,
        'Base Price': m.membershipPlan.price,
        'Additional Fee': m.additional_fee || 0,
        'Discount Amount': m.discount_amount || 0,
        'Discount Percent': m.discount_percent || 0,
        'Final Price': m.final_price,
        'Created By': m.created_by || '-'
      }));

      // Convert to CSV
      const parser = new Parser();
      const csv = parser.parse(csvData);

      // Set headers untuk download
      const filename = `membership-revenue-${new Date().toISOString().split('T')[0]}.csv`;
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      
      res.write('\uFEFF');
      res.end(csv);
    } catch (err) {
      return error(res, err.message, null, 500);
    }
  },

  // Export membership revenue to Excel
  async exportMembershipRevenueExcel(req, res) {
    try {
      const { start_date, end_date, membership_plan_id, sales_type } = req.query;
      
      const memberships = await revenueReportRepository.getMembershipRevenue({
        start_date,
        end_date,
        membership_plan_id,
        sales_type
      });

      if (memberships.length === 0) {
        return error(res, 'No membership revenue data found', null, 404);
      }

      // Format data untuk Excel
      const excelData = memberships.map(m => ({
        'Transaction Date': new Date(m.created_at).toLocaleDateString('id-ID'),
        'Member ID': m.user.qr_code,
        'Member Name': m.user.name,
        'Email': m.user.email,
        'Membership Plan': m.membershipPlan.name,
        'Plan Level': m.membershipPlan.level,
        'Sales Type': m.sales_type,
        'Base Price': m.membershipPlan.price,
        'Additional Fee': m.additional_fee || 0,
        'Discount Amount': m.discount_amount || 0,
        'Discount Percent': m.discount_percent || 0,
        'Final Price': m.final_price,
        'Created By': m.created_by || '-'
      }));

      // Create workbook dan worksheet
      const wb = xlsx.utils.book_new();
      const ws = xlsx.utils.json_to_sheet(excelData);

      // Set column widths
      const columnWidths = [
        { wch: 15 }, // Transaction Date
        { wch: 38 }, // Member ID
        { wch: 25 }, // Member Name
        { wch: 30 }, // Email
        { wch: 20 }, // Membership Plan
        { wch: 12 }, // Plan Level
        { wch: 12 }, // Sales Type
        { wch: 12 }, // Base Price
        { wch: 15 }, // Additional Fee
        { wch: 15 }, // Discount Amount
        { wch: 15 }, // Discount Percent
        { wch: 12 }, // Final Price
        { wch: 15 }  // Created By
      ];
      ws['!cols'] = columnWidths;

      xlsx.utils.book_append_sheet(wb, ws, 'Membership Revenue');

      // Generate buffer
      const buffer = xlsx.write(wb, { type: 'buffer', bookType: 'xlsx' });

      // Set headers untuk download
      const filename = `membership-revenue-${new Date().toISOString().split('T')[0]}.xlsx`;
      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      
      res.end(buffer);
    } catch (err) {
      return error(res, err.message, null, 500);
    }
  },

  // Export freeze fees to CSV
  async exportFreezeFeesCSV(req, res) {
    try {
      const { start_date, end_date, status } = req.query;
      
      const freezes = await revenueReportRepository.getFreezeFeesRevenue({
        start_date,
        end_date,
        status
      });

      if (freezes.length === 0) {
        return error(res, 'No freeze fees data found', null, 404);
      }

      // Format data untuk CSV
      const csvData = freezes.map(f => ({
        'Transaction Date': new Date(f.created_at).toLocaleDateString('id-ID'),
        'Member ID': f.membership.user.qr_code,
        'Member Name': f.membership.user.name,
        'Email': f.membership.user.email,
        'Membership Plan': f.membership.membershipPlan.name,
        'Freeze From': new Date(f.freeze_at).toLocaleDateString('id-ID'),
        'Freeze To': f.unfreeze_at ? new Date(f.unfreeze_at).toLocaleDateString('id-ID') : '-',
        'Status': f.status,
        'Fee': f.fee,
        'Reason': f.reason || '-',
        'Created By': f.created_by || '-'
      }));

      // Convert to CSV
      const parser = new Parser();
      const csv = parser.parse(csvData);

      // Set headers untuk download
      const filename = `freeze-fees-${new Date().toISOString().split('T')[0]}.csv`;
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      
      res.write('\uFEFF');
      res.end(csv);
    } catch (err) {
      return error(res, err.message, null, 500);
    }
  },

  // Export freeze fees to Excel
  async exportFreezeFeesExcel(req, res) {
    try {
      const { start_date, end_date, status } = req.query;
      
      const freezes = await revenueReportRepository.getFreezeFeesRevenue({
        start_date,
        end_date,
        status
      });

      if (freezes.length === 0) {
        return error(res, 'No freeze fees data found', null, 404);
      }

      // Format data untuk Excel
      const excelData = freezes.map(f => ({
        'Transaction Date': new Date(f.created_at).toLocaleDateString('id-ID'),
        'Member ID': f.membership.user.qr_code,
        'Member Name': f.membership.user.name,
        'Email': f.membership.user.email,
        'Membership Plan': f.membership.membershipPlan.name,
        'Freeze From': new Date(f.freeze_at).toLocaleDateString('id-ID'),
        'Freeze To': f.unfreeze_at ? new Date(f.unfreeze_at).toLocaleDateString('id-ID') : '-',
        'Status': f.status,
        'Fee': f.fee,
        'Reason': f.reason || '-',
        'Created By': f.created_by || '-'
      }));

      // Create workbook dan worksheet
      const wb = xlsx.utils.book_new();
      const ws = xlsx.utils.json_to_sheet(excelData);

      // Set column widths
      const columnWidths = [
        { wch: 15 }, // Transaction Date
        { wch: 38 }, // Member ID
        { wch: 25 }, // Member Name
        { wch: 30 }, // Email
        { wch: 20 }, // Membership Plan
        { wch: 15 }, // Freeze From
        { wch: 15 }, // Freeze To
        { wch: 12 }, // Status
        { wch: 12 }, // Fee
        { wch: 30 }, // Reason
        { wch: 15 }  // Created By
      ];
      ws['!cols'] = columnWidths;

      xlsx.utils.book_append_sheet(wb, ws, 'Freeze Fees');

      // Generate buffer
      const buffer = xlsx.write(wb, { type: 'buffer', bookType: 'xlsx' });

      // Set headers untuk download
      const filename = `freeze-fees-${new Date().toISOString().split('T')[0]}.xlsx`;
      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      
      res.end(buffer);
    } catch (err) {
      return error(res, err.message, null, 500);
    }
  },

  // Export transfer fees to CSV
  async exportTransferFeesCSV(req, res) {
    try {
      const { start_date, end_date, status } = req.query;
      
      const transfers = await revenueReportRepository.getTransferFeesRevenue({
        start_date,
        end_date,
        status
      });

      if (transfers.length === 0) {
        return error(res, 'No transfer fees data found', null, 404);
      }

      // Format data untuk CSV
      const csvData = transfers.map(t => ({
        'Transaction Date': new Date(t.created_at).toLocaleDateString('id-ID'),
        'From Member ID': t.fromUser.qr_code,
        'From Member': t.fromUser.name,
        'To Member ID': t.toUser.qr_code,
        'To Member': t.toUser.name,
        'Membership Plan': t.fromMembership.membershipPlan.name,
        'Transfer Date': new Date(t.transfer_date).toLocaleDateString('id-ID'),
        'Status': t.status,
        'Fee': t.fee,
        'Reason': t.reason || '-',
        'Approved By': t.approved_by || '-',
        'Created By': t.created_by || '-'
      }));

      // Convert to CSV
      const parser = new Parser();
      const csv = parser.parse(csvData);

      // Set headers untuk download
      const filename = `transfer-fees-${new Date().toISOString().split('T')[0]}.csv`;
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      
      res.write('\uFEFF');
      res.end(csv);
    } catch (err) {
      return error(res, err.message, null, 500);
    }
  },

  // Export transfer fees to Excel
  async exportTransferFeesExcel(req, res) {
    try {
      const { start_date, end_date, status } = req.query;
      
      const transfers = await revenueReportRepository.getTransferFeesRevenue({
        start_date,
        end_date,
        status
      });

      if (transfers.length === 0) {
        return error(res, 'No transfer fees data found', null, 404);
      }

      // Format data untuk Excel
      const excelData = transfers.map(t => ({
        'Transaction Date': new Date(t.created_at).toLocaleDateString('id-ID'),
        'From Member ID': t.fromUser.qr_code,
        'From Member': t.fromUser.name,
        'To Member ID': t.toUser.qr_code,
        'To Member': t.toUser.name,
        'Membership Plan': t.fromMembership.membershipPlan.name,
        'Transfer Date': new Date(t.transfer_date).toLocaleDateString('id-ID'),
        'Status': t.status,
        'Fee': t.fee,
        'Reason': t.reason || '-',
        'Approved By': t.approved_by || '-',
        'Created By': t.created_by || '-'
      }));

      // Create workbook dan worksheet
      const wb = xlsx.utils.book_new();
      const ws = xlsx.utils.json_to_sheet(excelData);

      // Set column widths
      const columnWidths = [
        { wch: 15 }, // Transaction Date
        { wch: 38 }, // From Member ID
        { wch: 25 }, // From Member
        { wch: 38 }, // To Member ID
        { wch: 25 }, // To Member
        { wch: 20 }, // Membership Plan
        { wch: 15 }, // Transfer Date
        { wch: 12 }, // Status
        { wch: 12 }, // Fee
        { wch: 30 }, // Reason
        { wch: 15 }, // Approved By
        { wch: 15 }  // Created By
      ];
      ws['!cols'] = columnWidths;

      xlsx.utils.book_append_sheet(wb, ws, 'Transfer Fees');

      // Generate buffer
      const buffer = xlsx.write(wb, { type: 'buffer', bookType: 'xlsx' });

      // Set headers untuk download
      const filename = `transfer-fees-${new Date().toISOString().split('T')[0]}.xlsx`;
      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      
      res.end(buffer);
    } catch (err) {
      return error(res, err.message, null, 500);
    }
  },

  // Export class purchase revenue to CSV
  async exportClassPurchaseCSV(req, res) {
    try {
      const { start_date, end_date, class_id } = req.query;
      
      const purchases = await revenueReportRepository.getClassPurchaseRevenue({
        start_date,
        end_date,
        class_id
      });

      if (purchases.length === 0) {
        return error(res, 'No class purchase data found', null, 404);
      }

      // Format data untuk CSV
      const csvData = purchases.map(p => ({
        'Purchase Date': new Date(p.purchase_date).toLocaleDateString('id-ID'),
        'Member ID': p.user.qr_code,
        'Member Name': p.user.name,
        'Email': p.user.email,
        'Event Plan': p.class.event_plan.name,
        'Class Name': p.class.name || '-',
        'Class Date': new Date(p.class.class_date).toLocaleDateString('id-ID'),
        'Class Type': p.class.class_type,
        'Price': p.price,
        'Created By': p.created_by || '-'
      }));

      // Convert to CSV
      const parser = new Parser();
      const csv = parser.parse(csvData);

      // Set headers untuk download
      const filename = `class-purchase-revenue-${new Date().toISOString().split('T')[0]}.csv`;
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      
      res.write('\uFEFF');
      res.end(csv);
    } catch (err) {
      return error(res, err.message, null, 500);
    }
  },

  // Export class purchase revenue to Excel
  async exportClassPurchaseExcel(req, res) {
    try {
      const { start_date, end_date, class_id } = req.query;
      
      const purchases = await revenueReportRepository.getClassPurchaseRevenue({
        start_date,
        end_date,
        class_id
      });

      if (purchases.length === 0) {
        return error(res, 'No class purchase data found', null, 404);
      }

      // Format data untuk Excel
      const excelData = purchases.map(p => ({
        'Purchase Date': new Date(p.purchase_date).toLocaleDateString('id-ID'),
        'Member ID': p.user.qr_code,
        'Member Name': p.user.name,
        'Email': p.user.email,
        'Event Plan': p.class.event_plan.name,
        'Class Name': p.class.name || '-',
        'Class Date': new Date(p.class.class_date).toLocaleDateString('id-ID'),
        'Class Type': p.class.class_type,
        'Price': p.price,
        'Created By': p.created_by || '-'
      }));

      // Create workbook dan worksheet
      const wb = xlsx.utils.book_new();
      const ws = xlsx.utils.json_to_sheet(excelData);

      // Set column widths
      const columnWidths = [
        { wch: 15 }, // Purchase Date
        { wch: 38 }, // Member ID
        { wch: 25 }, // Member Name
        { wch: 30 }, // Email
        { wch: 20 }, // Event Plan
        { wch: 20 }, // Class Name
        { wch: 15 }, // Class Date
        { wch: 15 }, // Class Type
        { wch: 12 }, // Price
        { wch: 15 }  // Created By
      ];
      ws['!cols'] = columnWidths;

      xlsx.utils.book_append_sheet(wb, ws, 'Class Purchase Revenue');

      // Generate buffer
      const buffer = xlsx.write(wb, { type: 'buffer', bookType: 'xlsx' });

      // Set headers untuk download
      const filename = `class-purchase-revenue-${new Date().toISOString().split('T')[0]}.xlsx`;
      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      
      res.end(buffer);
    } catch (err) {
      return error(res, err.message, null, 500);
    }
  },

  // Export PT session revenue to CSV
  async exportPTSessionRevenueCSV(req, res) {
    try {
      const { start_date, end_date, pt_session_plan_id } = req.query;
      
      const ptSessions = await revenueReportRepository.getPTSessionRevenue({
        start_date,
        end_date,
        pt_session_plan_id
      });

      if (ptSessions.length === 0) {
        return error(res, 'No PT session revenue data found', null, 404);
      }

      // Format data untuk CSV
      const csvData = ptSessions.map(pts => ({
        'Transaction Date': new Date(pts.created_at).toLocaleDateString('id-ID'),
        'Member ID': pts.user_member.qr_code,
        'Member Name': pts.user_member.name,
        'Email': pts.user_member.email,
        'Trainer': pts.user_pt?.name || '-',
        'Plan Name': pts.pt_session_plan.name,
        'Max Sessions': pts.pt_session_plan.max_session,
        'Price': pts.pt_session_plan.price,
        'Status': pts.status,
        'Created By': pts.created_by || '-'
      }));

      // Convert to CSV
      const parser = new Parser();
      const csv = parser.parse(csvData);

      // Set headers untuk download
      const filename = `pt-session-revenue-${new Date().toISOString().split('T')[0]}.csv`;
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      
      res.write('\uFEFF');
      res.end(csv);
    } catch (err) {
      return error(res, err.message, null, 500);
    }
  },

  // Export PT session revenue to Excel
  async exportPTSessionRevenueExcel(req, res) {
    try {
      const { start_date, end_date, pt_session_plan_id } = req.query;
      
      const ptSessions = await revenueReportRepository.getPTSessionRevenue({
        start_date,
        end_date,
        pt_session_plan_id
      });

      if (ptSessions.length === 0) {
        return error(res, 'No PT session revenue data found', null, 404);
      }

      // Format data untuk Excel
      const excelData = ptSessions.map(pts => ({
        'Transaction Date': new Date(pts.created_at).toLocaleDateString('id-ID'),
        'Member ID': pts.user_member.qr_code,
        'Member Name': pts.user_member.name,
        'Email': pts.user_member.email,
        'Trainer': pts.user_pt?.name || '-',
        'Plan Name': pts.pt_session_plan.name,
        'Max Sessions': pts.pt_session_plan.max_session,
        'Price': pts.pt_session_plan.price,
        'Status': pts.status,
        'Created By': pts.created_by || '-'
      }));

      // Create workbook dan worksheet
      const wb = xlsx.utils.book_new();
      const ws = xlsx.utils.json_to_sheet(excelData);

      // Set column widths
      const columnWidths = [
        { wch: 15 }, // Transaction Date
        { wch: 38 }, // Member ID
        { wch: 25 }, // Member Name
        { wch: 30 }, // Email
        { wch: 25 }, // Trainer
        { wch: 20 }, // Plan Name
        { wch: 12 }, // Max Sessions
        { wch: 12 }, // Price
        { wch: 12 }, // Status
        { wch: 15 }  // Created By
      ];
      ws['!cols'] = columnWidths;

      xlsx.utils.book_append_sheet(wb, ws, 'PT Session Revenue');

      // Generate buffer
      const buffer = xlsx.write(wb, { type: 'buffer', bookType: 'xlsx' });

      // Set headers untuk download
      const filename = `pt-session-revenue-${new Date().toISOString().split('T')[0]}.xlsx`;
      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      
      res.end(buffer);
    } catch (err) {
      return error(res, err.message, null, 500);
    }
  },

  // Export daily revenue to CSV
  async exportDailyRevenueCSV(req, res) {
    try {
      const { start_date, end_date } = req.query;
      
      const dailyRevenue = await revenueReportRepository.getDailyRevenue({
        start_date,
        end_date
      });

      if (dailyRevenue.length === 0) {
        return error(res, 'No daily revenue data found', null, 404);
      }

      // Convert to CSV
      const parser = new Parser();
      const csv = parser.parse(dailyRevenue);

      // Set headers untuk download
      const filename = `daily-revenue-${new Date().toISOString().split('T')[0]}.csv`;
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      
      res.write('\uFEFF');
      res.end(csv);
    } catch (err) {
      return error(res, err.message, null, 500);
    }
  },

  // Export daily revenue to Excel
  async exportDailyRevenueExcel(req, res) {
    try {
      const { start_date, end_date } = req.query;
      
      const dailyRevenue = await revenueReportRepository.getDailyRevenue({
        start_date,
        end_date
      });

      if (dailyRevenue.length === 0) {
        return error(res, 'No daily revenue data found', null, 404);
      }

      // Create workbook dan worksheet
      const wb = xlsx.utils.book_new();
      const ws = xlsx.utils.json_to_sheet(dailyRevenue);

      // Set column widths
      const columnWidths = [
        { wch: 15 }, // date
        { wch: 18 }, // membership_revenue
        { wch: 12 }, // freeze_fees
        { wch: 15 }, // transfer_fees
        { wch: 15 }, // class_revenue
        { wch: 15 }  // total
      ];
      ws['!cols'] = columnWidths;

      xlsx.utils.book_append_sheet(wb, ws, 'Daily Revenue');

      // Generate buffer
      const buffer = xlsx.write(wb, { type: 'buffer', bookType: 'xlsx' });

      // Set headers untuk download
      const filename = `daily-revenue-${new Date().toISOString().split('T')[0]}.xlsx`;
      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      
      res.end(buffer);
    } catch (err) {
      return error(res, err.message, null, 500);
    }
  },

  // Export revenue by membership plan to CSV
  async exportRevenueByPlanCSV(req, res) {
    try {
      const { start_date, end_date } = req.query;
      
      const revenueByPlan = await revenueReportRepository.getRevenueByMembershipPlan({
        start_date,
        end_date
      });

      if (revenueByPlan.length === 0) {
        return error(res, 'No revenue by plan data found', null, 404);
      }

      // Convert to CSV
      const parser = new Parser();
      const csv = parser.parse(revenueByPlan);

      // Set headers untuk download
      const filename = `revenue-by-plan-${new Date().toISOString().split('T')[0]}.csv`;
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      
      res.write('\uFEFF');
      res.end(csv);
    } catch (err) {
      return error(res, err.message, null, 500);
    }
  },

  // Export revenue by membership plan to Excel
  async exportRevenueByPlanExcel(req, res) {
    try {
      const { start_date, end_date } = req.query;
      
      const revenueByPlan = await revenueReportRepository.getRevenueByMembershipPlan({
        start_date,
        end_date
      });

      if (revenueByPlan.length === 0) {
        return error(res, 'No revenue by plan data found', null, 404);
      }

      // Create workbook dan worksheet
      const wb = xlsx.utils.book_new();
      const ws = xlsx.utils.json_to_sheet(revenueByPlan);

      // Set column widths
      const columnWidths = [
        { wch: 10 }, // plan_id
        { wch: 25 }, // plan_name
        { wch: 12 }, // plan_level
        { wch: 12 }, // plan_price
        { wch: 12 }, // total_sold
        { wch: 15 }, // total_revenue
        { wch: 15 }  // average_price
      ];
      ws['!cols'] = columnWidths;

      xlsx.utils.book_append_sheet(wb, ws, 'Revenue by Plan');

      // Generate buffer
      const buffer = xlsx.write(wb, { type: 'buffer', bookType: 'xlsx' });

      // Set headers untuk download
      const filename = `revenue-by-plan-${new Date().toISOString().split('T')[0]}.xlsx`;
      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      
      res.end(buffer);
    } catch (err) {
      return error(res, err.message, null, 500);
    }
  },

  async exportPaymentAllCSV(req, res) {
    try {
      const { start_date, end_date } = req.query;
      const data = await revenueReportRepository.getAllPayments({ start_date, end_date });
      if (!data || !Array.isArray(data) || data.length === 0) {
        return error(res, 'No payment data found', null, 404);
      }
      // Convert to CSV
      const parser = new Parser();
      const csv = parser.parse(data);
      // Set headers untuk download
      const filename = `all-payment-${new Date().toISOString().split('T')[0]}.csv`;
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      res.write('\uFEFF');
      res.end(csv);
    } catch (err) {
      return error(res, err.message, null, 500);
    }
  },

  async exportPaymentAllExcel(req, res) {
    try {
      const { start_date, end_date } = req.query;
      const data = await revenueReportRepository.getAllPayments({ start_date, end_date });
      if (!data || !Array.isArray(data) || data.length === 0) {
        return error(res, 'No payment data found', null, 404);
      }
      // Create workbook dan worksheet
      const wb = xlsx.utils.book_new();
      const ws = xlsx.utils.json_to_sheet(data);

      // Optionally set column widths (auto or custom)
      if (data.length > 0) {
        ws['!cols'] = Object.keys(data[0]).map(() => ({ wch: 20 }));
      }

      xlsx.utils.book_append_sheet(wb, ws, 'All Payments');

      // Generate buffer
      const buffer = xlsx.write(wb, { type: 'buffer', bookType: 'xlsx' });

      // Set headers untuk download
      const filename = `all-payment-${new Date().toISOString().split('T')[0]}.xlsx`;
      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      res.end(buffer);
    } catch (err) {
      return error(res, err.message, null, 500);
    }
  }
};
