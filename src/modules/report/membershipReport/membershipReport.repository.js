import prisma from '../../../config/database.js';

export const membershipReportRepository = {
  // Get all memberships dengan filter untuk report
  async getMembershipReport(filters = {}) {
    const {
      status,
      membership_plan_id,
      start_date,
      end_date
    } = filters;

    let where = {};

    if (status) {
      where.status = status;
    }

    if (membership_plan_id) {
      where.membership_plan_id = Number(membership_plan_id);
    }

    // Filter by start_date (created_at >= start_date)
    if (start_date) {
      where.created_at = {
        ...where.created_at,
        gte: new Date(start_date)
      };
    }

    // Filter by end_date (created_at <= end_date)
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
            phone: true,
            qr_code: true
          }
        },
        membershipPlan: {
          select: {
            id: true,
            name: true,
            price: true,
            duration_value: true,
            duration_unit: true,
            level: true
          }
        }
      },
      orderBy: {
        created_at: 'desc'
      }
    });

    return memberships;
  },

  // Get membership summary (count by status, revenue, etc)
  async getMembershipSummary(filters = {}) {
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

    // Count by status
    const statusCounts = await prisma.membership.groupBy({
      by: ['status'],
      where,
      _count: {
        id: true
      }
    });

    // Total revenue
    const revenueData = await prisma.membership.aggregate({
      where,
      _sum: {
        final_price: true
      },
      _count: {
        id: true
      }
    });

    // Revenue by membership plan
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

    // Get plan details for revenue by plan
    const planIds = revenueByPlan.map(item => item.membership_plan_id);
    const plans = await prisma.membershipPlan.findMany({
      where: {
        id: {
          in: planIds
        }
      },
      select: {
        id: true,
        name: true
      }
    });

    const revenueByPlanWithDetails = revenueByPlan.map(item => {
      const plan = plans.find(p => p.id === item.membership_plan_id);
      return {
        membership_plan_id: item.membership_plan_id,
        membership_plan_name: plan?.name || 'Unknown',
        total_memberships: item._count.id,
        total_revenue: item._sum.final_price || 0
      };
    });

    // Expiring soon (within 30 days)
    const thirtyDaysFromNow = new Date();
    thirtyDaysFromNow.setDate(thirtyDaysFromNow.getDate() + 30);

    const expiringSoon = await prisma.membership.count({
      where: {
        ...where,
        status: 'active',
        end_date: {
          lte: thirtyDaysFromNow,
          gte: new Date()
        }
      }
    });

    return {
      status_counts: statusCounts,
      total_memberships: revenueData._count.id,
      total_revenue: revenueData._sum.final_price || 0,
      revenue_by_plan: revenueByPlanWithDetails,
      expiring_soon_30_days: expiringSoon
    };
  },

  // Get expiring memberships (for specific days ahead)
  async getExpiringMemberships(days = 30, filters = {}) {
    let where = {
      status: 'active'
    };

    const daysFromNow = new Date();
    daysFromNow.setDate(daysFromNow.getDate() + days);

    where.end_date = {
      lte: daysFromNow,
      gte: new Date()
    };

    const memberships = await prisma.membership.findMany({
      where,
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            phone: true,
            qr_code: true
          }
        },
        membershipPlan: {
          select: {
            id: true,
            name: true,
            price: true,
            duration_value: true,
            duration_unit: true,
            level: true
          }
        }
      },
      orderBy: {
        end_date: 'asc'
      }
    });

    return memberships;
  },

  // Get new members report (by period)
  async getNewMembersReport(filters = {}) {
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

    const memberships = await prisma.membership.findMany({
      where,
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            phone: true,
            qr_code: true
          }
        },
        membershipPlan: {
          select: {
            id: true,
            name: true,
            price: true,
            duration_value: true,
            duration_unit: true,
            level: true
          }
        }
      },
      orderBy: {
        created_at: 'desc'
      }
    });

    return memberships;
  }
};
