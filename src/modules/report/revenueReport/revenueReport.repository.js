import prisma from '../../../config/database.js';

export const revenueReportRepository = {
  // Get membership revenue
  async getMembershipRevenue(filters = {}) {
    const {
      start_date,
      end_date,
      membership_plan_id,
      sales_type
    } = filters;

    let where = {};

    if (membership_plan_id) {
      where.membership_plan_id = Number(membership_plan_id);
    }

    if (sales_type) {
      where.sales_type = sales_type;
    }

    // Filter by start_date
    if (start_date) {
      where.created_at = {
        ...where.created_at,
        gte: new Date(start_date)
      };
    }

    // Filter by end_date
    if (end_date) {
      const endDateTime = new Date(end_date);
      endDateTime.setHours(23, 59, 59, 999);
      where.created_at = {
        ...where.created_at,
        lte: endDateTime
      };
    }

    const memberships = await prisma.membership.findMany({
      where,
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            qr_code: true
          }
        },
        membershipPlan: {
          select: {
            id: true,
            name: true,
            level: true,
            price: true
          }
        }
      },
      orderBy: {
        created_at: 'desc'
      }
    });

    return memberships;
  },

  // Get freeze fees revenue
  async getFreezeFeesRevenue(filters = {}) {
    const {
      start_date,
      end_date,
      status
    } = filters;

    let where = {};

    if (status) {
      where.status = status;
    }

    // Filter by start_date
    if (start_date) {
      where.created_at = {
        ...where.created_at,
        gte: new Date(start_date)
      };
    }

    // Filter by end_date
    if (end_date) {
      const endDateTime = new Date(end_date);
      endDateTime.setHours(23, 59, 59, 999);
      where.created_at = {
        ...where.created_at,
        lte: endDateTime
      };
    }

    const freezes = await prisma.membershipFreeze.findMany({
      where,
      include: {
        membership: {
          include: {
            user: {
              select: {
                id: true,
                name: true,
                email: true,
                qr_code: true
              }
            },
            membershipPlan: {
              select: {
                id: true,
                name: true
              }
            }
          }
        }
      },
      orderBy: {
        created_at: 'desc'
      }
    });

    return freezes;
  },

  // Get transfer fees revenue
  async getTransferFeesRevenue(filters = {}) {
    const {
      start_date,
      end_date,
      status
    } = filters;

    let where = {};

    if (status) {
      where.status = status;
    }

    // Filter by start_date
    if (start_date) {
      where.created_at = {
        ...where.created_at,
        gte: new Date(start_date)
      };
    }

    // Filter by end_date
    if (end_date) {
      const endDateTime = new Date(end_date);
      endDateTime.setHours(23, 59, 59, 999);
      where.created_at = {
        ...where.created_at,
        lte: endDateTime
      };
    }

    const transfers = await prisma.membershipTransfer.findMany({
      where,
      include: {
        fromUser: {
          select: {
            id: true,
            name: true,
            email: true,
            qr_code: true
          }
        },
        toUser: {
          select: {
            id: true,
            name: true,
            email: true,
            qr_code: true
          }
        },
        fromMembership: {
          include: {
            membershipPlan: {
              select: {
                id: true,
                name: true
              }
            }
          }
        }
      },
      orderBy: {
        created_at: 'desc'
      }
    });

    return transfers;
  },

  // Get class purchase revenue
  async getClassPurchaseRevenue(filters = {}) {
    const {
      start_date,
      end_date,
      class_id
    } = filters;

    let where = {};

    if (class_id) {
      where.class_id = Number(class_id);
    }

    // Filter by start_date
    if (start_date) {
      where.purchase_date = {
        ...where.purchase_date,
        gte: new Date(start_date)
      };
    }

    // Filter by end_date
    if (end_date) {
      const endDateTime = new Date(end_date);
      endDateTime.setHours(23, 59, 59, 999);
      where.purchase_date = {
        ...where.purchase_date,
        lte: endDateTime
      };
    }

    const purchases = await prisma.classPurchase.findMany({
      where,
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            qr_code: true
          }
        },
        class: {
          include: {
            event_plan: {
              select: {
                id: true,
                name: true
              }
            }
          }
        }
      },
      orderBy: {
        purchase_date: 'desc'
      }
    });

    return purchases;
  },

  // Get PT session revenue
  async getPTSessionRevenue(filters = {}) {
    const {
      start_date,
      end_date,
      pt_session_plan_id
    } = filters;

    let where = {};

    if (pt_session_plan_id) {
      where.pt_session_plan_id = Number(pt_session_plan_id);
    }

    // Filter by start_date
    if (start_date) {
      where.created_at = {
        ...where.created_at,
        gte: new Date(start_date)
      };
    }

    // Filter by end_date
    if (end_date) {
      const endDateTime = new Date(end_date);
      endDateTime.setHours(23, 59, 59, 999);
      where.created_at = {
        ...where.created_at,
        lte: endDateTime
      };
    }

    const ptSessions = await prisma.personalTrainerSession.findMany({
      where,
      include: {
        user_member: {
          select: {
            id: true,
            name: true,
            email: true,
            qr_code: true
          }
        },
        user_pt: {
          select: {
            id: true,
            name: true,
            email: true,
            qr_code: true
          }
        },
        pt_session_plan: {
          select: {
            id: true,
            name: true,
            price: true,
            max_session: true
          }
        }
      },
      orderBy: {
        created_at: 'desc'
      }
    });

    return ptSessions;
  },

  // Get overall revenue summary
  async getRevenueSummary(filters = {}) {
    const {
      start_date,
      end_date
    } = filters;

    let membershipWhere = {};
    let freezeWhere = {};
    let transferWhere = {};
    let classPurchaseWhere = {};

    // Membership revenue
    if (start_date) {
      membershipWhere.created_at = {
        ...membershipWhere.created_at,
        gte: new Date(start_date)
      };
    }
    if (end_date) {
      const endDateTime = new Date(end_date);
      endDateTime.setHours(23, 59, 59, 999);
      membershipWhere.created_at = {
        ...membershipWhere.created_at,
        lte: endDateTime
      };
    }

    const membershipRevenue = await prisma.membership.aggregate({
      where: membershipWhere,
      _sum: {
        final_price: true
      },
      _count: {
        id: true
      }
    });

    // Freeze fees revenue
    freezeWhere = { ...membershipWhere };
    const freezeRevenue = await prisma.membershipFreeze.aggregate({
      where: freezeWhere,
      _sum: {
        fee: true
      },
      _count: {
        id: true
      }
    });

    // Transfer fees revenue
    transferWhere = { ...membershipWhere };
    const transferRevenue = await prisma.membershipTransfer.aggregate({
      where: transferWhere,
      _sum: {
        fee: true
      },
      _count: {
        id: true
      }
    });

    // Class purchase revenue
    if (start_date) {
      classPurchaseWhere.purchase_date = {
        ...classPurchaseWhere.purchase_date,
        gte: new Date(start_date)
      };
    }
    if (end_date) {
      const endDateTime = new Date(end_date);
      endDateTime.setHours(23, 59, 59, 999);
      classPurchaseWhere.purchase_date = {
        ...classPurchaseWhere.purchase_date,
        lte: endDateTime
      };
    }

    const classPurchaseRevenue = await prisma.classPurchase.aggregate({
      where: classPurchaseWhere,
      _sum: {
        price: true
      },
      _count: {
        id: true
      }
    });

    // PT Session revenue
    let ptSessionWhere = { ...membershipWhere };
    const ptSessionRevenue = await prisma.personalTrainerSession.aggregate({
      where: ptSessionWhere,
      _count: {
        id: true
      }
    });

    // Get total PT session revenue by summing up plan prices
    const ptSessions = await prisma.personalTrainerSession.findMany({
      where: ptSessionWhere,
      include: {
        pt_session_plan: {
          select: {
            price: true
          }
        }
      }
    });
    const ptSessionTotal = ptSessions.reduce((sum, session) => sum + (session.pt_session_plan?.price || 0), 0);

    // Calculate totals
    const totalRevenue = 
      (membershipRevenue._sum.final_price || 0) +
      (freezeRevenue._sum.fee || 0) +
      (transferRevenue._sum.fee || 0) +
      (classPurchaseRevenue._sum.price || 0) +
      ptSessionTotal;

    return {
      total_revenue: totalRevenue,
      membership_revenue: {
        total: membershipRevenue._sum.final_price || 0,
        count: membershipRevenue._count.id
      },
      freeze_fees: {
        total: freezeRevenue._sum.fee || 0,
        count: freezeRevenue._count.id
      },
      transfer_fees: {
        total: transferRevenue._sum.fee || 0,
        count: transferRevenue._count.id
      },
      class_purchases: {
        total: classPurchaseRevenue._sum.price || 0,
        count: classPurchaseRevenue._count.id
      },
      pt_sessions: {
        total: ptSessionTotal,
        count: ptSessionRevenue._count.id
      }
    };
  },

  // Get daily revenue breakdown
  async getDailyRevenue(filters = {}) {
    const {
      start_date,
      end_date
    } = filters;

    let where = {};

    if (start_date) {
      where.created_at = {
        ...where.created_at,
        gte: new Date(start_date)
      };
    }

    if (end_date) {
      const endDateTime = new Date(end_date);
      endDateTime.setHours(23, 59, 59, 999);
      where.created_at = {
        ...where.created_at,
        lte: endDateTime
      };
    }

    // Get all memberships
    const memberships = await prisma.membership.findMany({
      where,
      select: {
        id: true,
        final_price: true,
        created_at: true,
        sales_type: true
      }
    });

    // Get all freezes
    const freezes = await prisma.membershipFreeze.findMany({
      where,
      select: {
        id: true,
        fee: true,
        created_at: true
      }
    });

    // Get all transfers
    const transfers = await prisma.membershipTransfer.findMany({
      where,
      select: {
        id: true,
        fee: true,
        created_at: true
      }
    });

    // Get all class purchases
    let classPurchaseWhere = {};
    if (start_date) {
      classPurchaseWhere.purchase_date = {
        ...classPurchaseWhere.purchase_date,
        gte: new Date(start_date)
      };
    }
    if (end_date) {
      const endDateTime = new Date(end_date);
      endDateTime.setHours(23, 59, 59, 999);
      classPurchaseWhere.purchase_date = {
        ...classPurchaseWhere.purchase_date,
        lte: endDateTime
      };
    }

    const classPurchases = await prisma.classPurchase.findMany({
      where: classPurchaseWhere,
      select: {
        id: true,
        price: true,
        purchase_date: true
      }
    });

    // Get all PT sessions
    const ptSessions = await prisma.personalTrainerSession.findMany({
      where,
      select: {
        id: true,
        created_at: true,
        pt_session_plan: true
      }
    });

    // Group by date
    const dailyData = {};

    // Process memberships
    memberships.forEach(m => {
      const date = new Date(m.created_at).toLocaleDateString('id-ID');
      if (!dailyData[date]) {
        dailyData[date] = {
          date,
          membership_revenue: 0,
          freeze_fees: 0,
          transfer_fees: 0,
          class_revenue: 0,
          pt_session_revenue: 0,
          total: 0
        };
      }
      dailyData[date].membership_revenue += m.final_price;
      dailyData[date].total += m.final_price;
    });

    // Process freezes
    freezes.forEach(f => {
      const date = new Date(f.created_at).toLocaleDateString('id-ID');
      if (!dailyData[date]) {
        dailyData[date] = {
          date,
          membership_revenue: 0,
          freeze_fees: 0,
          transfer_fees: 0,
          class_revenue: 0,
          pt_session_revenue: 0,
          total: 0
        };
      }
      dailyData[date].freeze_fees += f.fee;
      dailyData[date].total += f.fee;
    });

    // Process transfers
    transfers.forEach(t => {
      const date = new Date(t.created_at).toLocaleDateString('id-ID');
      if (!dailyData[date]) {
        dailyData[date] = {
          date,
          membership_revenue: 0,
          freeze_fees: 0,
          transfer_fees: 0,
          class_revenue: 0,
          pt_session_revenue: 0,
          total: 0
        };
      }
      dailyData[date].transfer_fees += t.fee;
      dailyData[date].total += t.fee;
    });

    // Process class purchases
    classPurchases.forEach(c => {
      const date = new Date(c.purchase_date).toLocaleDateString('id-ID');
      if (!dailyData[date]) {
        dailyData[date] = {
          date,
          membership_revenue: 0,
          freeze_fees: 0,
          transfer_fees: 0,
          class_revenue: 0,
          pt_session_revenue: 0,
          total: 0
        };
      }
      dailyData[date].class_revenue += c.price;
      dailyData[date].total += c.price;
    });

    // Process PT sessions
    ptSessions.forEach(pts => {
      const date = new Date(pts.created_at).toLocaleDateString('id-ID');
      if (!dailyData[date]) {
        dailyData[date] = {
          date,
          membership_revenue: 0,
          freeze_fees: 0,
          transfer_fees: 0,
          class_revenue: 0,
          pt_session_revenue: 0,
          total: 0
        };
      }
      const ptPrice = pts.pt_session_plan?.price || 0;
      dailyData[date].pt_session_revenue += ptPrice;
      dailyData[date].total += ptPrice;
    });

    // Convert to array
    const result = Object.values(dailyData).sort((a, b) => new Date(a.date) - new Date(b.date));

    return result;
  },

  // Get revenue by membership plan
  async getRevenueByMembershipPlan(filters = {}) {
    const {
      start_date,
      end_date
    } = filters;

    let where = {};

    if (start_date) {
      where.created_at = {
        ...where.created_at,
        gte: new Date(start_date)
      };
    }

    if (end_date) {
      const endDateTime = new Date(end_date);
      endDateTime.setHours(23, 59, 59, 999);
      where.created_at = {
        ...where.created_at,
        lte: endDateTime
      };
    }

    const revenueByPlan = await prisma.membership.groupBy({
      by: ['membership_plan_id'],
      where,
      _sum: {
        final_price: true
      },
      _count: {
        id: true
      }
    });

    // Get plan details
    const planIds = revenueByPlan.map(item => item.membership_plan_id);
    const plans = await prisma.membershipPlan.findMany({
      where: {
        id: {
          in: planIds
        }
      },
      select: {
        id: true,
        name: true,
        level: true,
        price: true
      }
    });

    const result = revenueByPlan.map(item => {
      const plan = plans.find(p => p.id === item.membership_plan_id);
      return {
        plan_id: item.membership_plan_id,
        plan_name: plan?.name || 'Unknown',
        plan_level: plan?.level || 0,
        plan_price: plan?.price || 0,
        total_sold: item._count.id,
        total_revenue: item._sum.final_price || 0,
        average_price: item._count.id > 0 ? (item._sum.final_price || 0) / item._count.id : 0
      };
    });

    return result.sort((a, b) => b.total_revenue - a.total_revenue);
  },

  async getAllPayments({ start_date, end_date } = {}) {
    // Membership payments
    const memberships = await prisma.membership.findMany({
      where: {
        ...(start_date && { created_at: { gte: new Date(start_date) } }),
        ...(end_date && { created_at: { lte: new Date(new Date(end_date).setHours(23,59,59,999)) } })
      },
      include: {
        user: true,
        membershipPlan: true
      }
    });

    // Freeze payments
    const freezes = await prisma.membershipFreeze.findMany({
      where: {
        ...(start_date && { created_at: { gte: new Date(start_date) } }),
        ...(end_date && { created_at: { lte: new Date(new Date(end_date).setHours(23,59,59,999)) } })
      },
      include: {
        membership: { include: { user: true, membershipPlan: true } }
      }
    });

    // Transfer payments
    const transfers = await prisma.membershipTransfer.findMany({
      where: {
        ...(start_date && { created_at: { gte: new Date(start_date) } }),
        ...(end_date && { created_at: { lte: new Date(new Date(end_date).setHours(23,59,59,999)) } })
      },
      include: {
        fromUser: true,
        toUser: true,
        fromMembership: { include: { membershipPlan: true } },
        // created_by: true
      }
    });

    // Class purchase payments
    const classPurchases = await prisma.classPurchase.findMany({
      where: {
        ...(start_date && { purchase_date: { gte: new Date(start_date) } }),
        ...(end_date && { purchase_date: { lte: new Date(new Date(end_date).setHours(23,59,59,999)) } })
      },
      include: {
        user: true,
        class: { include: { event_plan: true, instructor: true } },
        // created_by: true
      }
    });

    // PT session payments
    const ptSessions = await prisma.personalTrainerSession.findMany({
      where: {
        ...(start_date && { created_at: { gte: new Date(start_date) } }),
        ...(end_date && { created_at: { lte: new Date(new Date(end_date).setHours(23,59,59,999)) } })
      },
      include: {
        user_member: true,
        user_pt: true,
        pt_session_plan: true,
        // created_by: true
      }
    });

    // Map all to payment.json format
    const payments = [];

    // Membership
    memberships.forEach(m => {
      payments.push({
        'Sale Date': m.created_at ? m.created_at.toISOString().split('T')[0] : '',
        'Payment Date': m.created_at ? m.created_at.toISOString().split('T')[0] : '',
        "Member's Most Recent Membership ID": m.id,
        "Member Club Name": '',
        "Member ID": m.user?.id || '',
        "Name": m.user?.name || '',
        "Membership Type Category Name": m.membershipPlan?.name || '',
        "Membership-Type Name": m.membershipPlan?.name || '',
        "Payment Origin": 'Membership',
        "Payment Details": `Membership Category: ${m.membershipPlan?.name || ''}`,
        "Payment Method": m.payment_method || '',
        "Payment Staff Name": m.created_by || '',
        "Sales Rep": m.sales_rep || '',
        "Personal Trainer": '',
        "Payment Amount (Rp)": m.final_price || 0,
        "Tax Paid (Rp)": m.tax_paid || 0,
        "Is New Member": m.is_new_member ? 'True' : 'False',
        "First Ongoing Membership's End Date": '',
        "Member's Most Recent Membership Expiry Date": '',
        "Member's Most Recent Membership Start Date": ''
      });
    });

    // Freeze
    freezes.forEach(f => {
      payments.push({
        'Sale Date': f.created_at ? f.created_at.toISOString().split('T')[0] : '',
        'Payment Date': f.created_at ? f.created_at.toISOString().split('T')[0] : '',
        "Member's Most Recent Membership ID": f.membership?.id || '',
        "Member Club Name": '',
        "Member ID": f.membership?.user?.id || '',
        "Name": f.membership?.user?.name || '',
        "Membership Type Category Name": f.membership?.membershipPlan?.name || '',
        "Membership-Type Name": f.membership?.membershipPlan?.name || '',
        "Payment Origin": 'Freeze',
        "Payment Details": `Freeze Fee`,
        "Payment Method": f.payment_method || '',
        "Payment Staff Name": f.created_by || '',
        "Sales Rep": '',
        "Personal Trainer": '',
        "Payment Amount (Rp)": f.fee || 0,
        "Tax Paid (Rp)": 0,
        "Is New Member": '',
        "First Ongoing Membership's End Date": '',
        "Member's Most Recent Membership Expiry Date": '',
        "Member's Most Recent Membership Start Date": ''
      });
    });

    // Transfer
    transfers.forEach(t => {
      payments.push({
        'Sale Date': t.created_at ? t.created_at.toISOString().split('T')[0] : '',
        'Payment Date': t.created_at ? t.created_at.toISOString().split('T')[0] : '',
        "Member's Most Recent Membership ID": t.fromMembership?.id || '',
        "Member Club Name": '',
        "Member ID": t.fromUser?.id || '',
        "Name": t.fromUser?.name || '',
        "Membership Type Category Name": t.fromMembership?.membershipPlan?.name || '',
        "Membership-Type Name": t.fromMembership?.membershipPlan?.name || '',
        "Payment Origin": 'Transfer',
        "Payment Details": `Transfer Fee`,
        "Payment Method": t.payment_method || '',
        "Payment Staff Name": t.created_by?.name || '',
        "Sales Rep": '',
        "Personal Trainer": '',
        "Payment Amount (Rp)": t.fee || 0,
        "Tax Paid (Rp)": 0,
        "Is New Member": '',
        "First Ongoing Membership's End Date": '',
        "Member's Most Recent Membership Expiry Date": '',
        "Member's Most Recent Membership Start Date": ''
      });
    });

    // Class Purchase
    classPurchases.forEach(cp => {
      payments.push({
        'Sale Date': cp.purchase_date ? cp.purchase_date.toISOString().split('T')[0] : '',
        'Payment Date': cp.purchase_date ? cp.purchase_date.toISOString().split('T')[0] : '',
        "Member's Most Recent Membership ID": '',
        "Member Club Name": '',
        "Member ID": cp.user?.id || '',
        "Name": cp.user?.name || '',
        "Membership Type Category Name": '',
        "Membership-Type Name": '',
        "Payment Origin": 'Class Purchase',
        "Payment Details": cp.class?.event_plan?.name || '',
        "Payment Method": cp.payment_method || '',
        "Payment Staff Name": cp.created_by?.name || '',
        "Sales Rep": '',
        "Personal Trainer": cp.class?.instructor?.name || '',
        "Payment Amount (Rp)": cp.price || 0,
        "Tax Paid (Rp)": 0,
        "Is New Member": '',
        "First Ongoing Membership's End Date": '',
        "Member's Most Recent Membership Expiry Date": '',
        "Member's Most Recent Membership Start Date": ''
      });
    });

    // PT Session
    ptSessions.forEach(pts => {
      payments.push({
        'Sale Date': pts.created_at ? pts.created_at.toISOString().split('T')[0] : '',
        'Payment Date': pts.created_at ? pts.created_at.toISOString().split('T')[0] : '',
        "Member's Most Recent Membership ID": '',
        "Member Club Name": '',
        "Member ID": pts.user_member?.id || '',
        "Name": pts.user_member?.name || '',
        "Membership Type Category Name": '',
        "Membership-Type Name": pts.pt_session_plan?.name || '',
        "Payment Origin": 'PT Session',
        "Payment Details": pts.pt_session_plan?.name || '',
        "Payment Method": pts.payment_method || '',
        "Payment Staff Name": pts.created_by?.name || '',
        "Sales Rep": '',
        "Personal Trainer": pts.user_pt?.name || '',
        "Payment Amount (Rp)": pts.pt_session_plan?.price || 0,
        "Tax Paid (Rp)": 0,
        "Is New Member": '',
        "First Ongoing Membership's End Date": '',
        "Member's Most Recent Membership Expiry Date": '',
        "Member's Most Recent Membership Start Date": ''
      });
    });

    return payments;
  }
};
