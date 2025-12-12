import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  console.log('Start seeding ...');

  // Clean up database in order of dependencies
  await prisma.checkinPTSession.deleteMany({});
  await prisma.checkin.deleteMany({});
  await prisma.pTSessionBooking.deleteMany({});
  await prisma.personalTrainerSession.deleteMany({});
  await prisma.pTSessionPlan.deleteMany({});
  await prisma.classAttendance.deleteMany({});
  await prisma.classPurchase.deleteMany({});
  await prisma.class.deleteMany({});
  await prisma.eventPlan.deleteMany({});
  await prisma.membershipFreeze.deleteMany({});
  await prisma.membershipTransfer.deleteMany({});
  await prisma.membershipCheckinLog.deleteMany({});
  await prisma.membership.deleteMany({});
  await prisma.membershipPlan.deleteMany({});
  await prisma.user.deleteMany({});
  
  console.log('Old data cleaned.');

  // --- CREATE USERS ---
  const password = await bcrypt.hash('1234', 10);

  const users = {
    kibo1: await prisma.user.create({
      data: {
        name: 'Kibo1', email: 'kibo1@gmail.com', password, phone: '08111', role: 'member', date_of_birth: new Date('2000-02-02'), nik_passport: '843949332', emergency_contact_name: 'kibo satu', emergency_contact_phone: '081111', photo: '/uploads/1764239886371-159123708.jpeg',
      },
    }),
    trainer1: await prisma.user.create({
      data: {
        name: 'trainer1', email: 'trainer1@gmail.com', password, phone: '08911', role: 'trainer', date_of_birth: new Date('2000-01-01'), nik_passport: '8911', emergency_contact_name: 'trainer satu', emergency_contact_phone: '089111', photo: '/uploads/1764296076650-387901888.jpg',
      },
    }),
    kibo2: await prisma.user.create({
      data: {
        name: 'kibo2', email: 'kibo2@gmail.com', password, phone: '0283438243', role: 'member', emergency_contact_name: 'fsdf', emergency_contact_phone: '0234324', photo: '/uploads/1764298673740-720331329.jpg',
      },
    }),
    instructor1: await prisma.user.create({
      data: {
        name: 'instructor1', email: 'instructor1@gmail.com', password, phone: '082348328', role: 'instructor', date_of_birth: new Date('2000-02-02'), emergency_contact_name: 'instructor satu', emergency_contact_phone: '083838383', photo: '/uploads/1764298851286-151786963.jpg',
      },
    }),
    admin: await prisma.user.create({
      data: {
        name: 'Admin', email: 'admin@gmail.com', password, phone: '08123456782', role: 'admin', date_of_birth: new Date('2001-11-01'), nik_passport: '1234567890', emergency_contact_name: 'Budi123', emergency_contact_phone: '08129876532',
      },
    }),
    kibo4: await prisma.user.create({
        data: { name: 'kibo4 trial', email: 'kibo4@gmail.com', password, phone: '08324347', role: 'member', nik_passport: '8324347', emergency_contact_name: 'jfldsjf', emergency_contact_phone: '83243477' }
    }),
    kibo7: await prisma.user.create({
        data: { name: 'kibo7', email: 'kibo7@gmail.com', password, phone: '08234843832', role: 'member', emergency_contact_name: 'kibo tujuh', emergency_contact_phone: '0987654', photo: '/uploads/1764564955603-67607957.jpg' }
    }),
    kibo8: await prisma.user.create({
        data: { name: 'kibo8', email: 'kibo8@gmail.com', password, phone: '08328327326', role: 'member', emergency_contact_name: 'fdsfdsfdsf', emergency_contact_phone: '086575675', photo: '/uploads/1764565029155-805829747.jpg' }
    }),
  };
  console.log('Users created.');

  // --- CREATE MEMBERSHIP PLANS ---
  const plans = {
    platinum: await prisma.membershipPlan.create({
      data: { name: 'Platinum', duration_value: 12, duration_unit: 'month', price: 300000.0, category: 'REGULAR', loyalty_point: 0, description: 'Platinum Plan 12 Bulan', access_type: 'ALL', class_access_type: 'ALL', allow_unlimited_session: true, always_available: true, level: 3 },
    }),
    silver: await prisma.membershipPlan.create({
      data: { name: 'Silver', duration_value: 3, duration_unit: 'month', price: 100000.0, category: 'REGULAR', loyalty_point: 0, description: 'Silver Plan 3 bulan', access_type: 'ALL', class_access_type: 'ALL', allow_unlimited_session: true, always_available: true, level: 1 },
    }),
    gold: await prisma.membershipPlan.create({
      data: { name: 'Gold', duration_value: 6, duration_unit: 'month', price: 200000.0, category: 'REGULAR', loyalty_point: 0, description: 'Gold Plan 6 Bulan', access_type: 'ALL', class_access_type: 'ALL', allow_unlimited_session: true, always_available: true, level: 2 },
    }),
    trial1: await prisma.membershipPlan.create({
        data: { name: 'Trial 1 Day', duration_value: 1, duration_unit: 'day', price: 0.0, category: 'REGULAR', loyalty_point: 0, description: 'Trial 1 day', access_type: 'ALL', class_access_type: 'ALL', allow_unlimited_session: true, always_available: true, level: 999 },
    }),
  };
  console.log('Membership Plans created.');

  // --- CREATE MEMBERSHIPS ---
  const memberships = {
    mem_kibo1_gold: await prisma.membership.create({
      data: { user_id: users.kibo1.id, membership_plan_id: plans.gold.id, referral_user_staff_id: users.trainer1.id, start_date: new Date('2025-11-28'), end_date: new Date('2026-05-28'), sales_type: 'new', final_price: 200000.0, status: 'active', is_active: true },
    }),
    mem_instructor1_platinum: await prisma.membership.create({
      data: { user_id: users.instructor1.id, membership_plan_id: plans.platinum.id, referral_user_staff_id: users.trainer1.id, start_date: new Date('2025-11-28'), end_date: new Date('2026-02-28'), sales_type: 'new', final_price: 100000.0, status: 'active', is_active: true },
    }),
    mem_kibo4_trial: await prisma.membership.create({
        data: { user_id: users.kibo4.id, membership_plan_id: plans.trial1.id, start_date: new Date('2025-11-28'), end_date: new Date('2025-11-29'), sales_type: 'new', final_price: 0.0, status: 'active', is_active: false },
    }),
    mem_kibo7_gold: await prisma.membership.create({
        data: { user_id: users.kibo7.id, membership_plan_id: plans.gold.id, referral_user_staff_id: users.instructor1.id, start_date: new Date('2025-11-17'), end_date: new Date('2026-05-17'), sales_type: 'new', final_price: 200000.0, status: 'cancelled', is_active: true },
    }),
    mem_kibo7_gold_transfer: await prisma.membership.create({
        data: { user_id: users.kibo7.id, membership_plan_id: plans.gold.id, start_date: new Date('2025-12-01 14:25:22.467'), end_date: new Date('2026-06-16 14:25:22.467'), sales_type: 'transfer', note: 'Transferred from user kibo8', final_price: 100000.0, status: 'active', is_active: true },
    }),
    mem_kibo8_gold_transfer: await prisma.membership.create({
        data: { user_id: users.kibo8.id, membership_plan_id: plans.gold.id, start_date: new Date('2025-12-01 13:47:05.558'), end_date: new Date('2026-05-18 13:47:05.558'), sales_type: 'transfer', note: 'Transferred from user kibo7', final_price: 50000.0, status: 'frozen', is_active: true },
    }),
  };
  console.log('Memberships created.');

  // --- CREATE MEMBERSHIP TRANSFERS ---
  await prisma.membershipTransfer.create({
    data: { from_membership_id: memberships.mem_kibo7_gold.id, to_membership_id: memberships.mem_kibo8_gold_transfer.id, from_user_id: users.kibo7.id, to_user_id: users.kibo8.id, transfer_date: new Date('2025-11-24'), fee: 50000.0, reason: 'intransfer dari kibo7 ke kibo8', status: 'completed', approved_at: new Date('2025-12-01 13:47:05.558') },
  });
  await prisma.membershipTransfer.create({
    data: { from_membership_id: memberships.mem_kibo8_gold_transfer.id, to_membership_id: memberships.mem_kibo7_gold_transfer.id, from_user_id: users.kibo8.id, to_user_id: users.kibo7.id, transfer_date: new Date('2025-12-01'), fee: 100000.0, reason: 'transfer kibo8 to kibo7', status: 'completed', approved_at: new Date('2025-12-01 14:25:22.467') },
  });
  console.log('Membership Transfers created.');

  // --- CREATE MEMBERSHIP FREEZES ---
  await prisma.membershipFreeze.create({
    data: { membership_id: memberships.mem_kibo8_gold_transfer.id, freeze_at: new Date('2025-12-01'), unfreeze_at: new Date('2025-12-31'), fee: 100000.0, reason: 'freeze', status: 'active' },
  });
  console.log('Membership Freezes created.');

  // --- CREATE PT SESSION PLANS ---
  const ptPlans = {
    pt1: await prisma.pTSessionPlan.create({ data: { name: 'PT 1 Session', duration_value: 1, duration_unit: 'day', max_session: 1, price: 350000.0, minutes_per_session: 60, description: 'expired the same day' } }),
    pt10: await prisma.pTSessionPlan.create({ data: { name: 'PT 10 Sessions', duration_value: 60, duration_unit: 'day', max_session: 10, price: 2250000.0, minutes_per_session: 60, description: 'expired 60 days' } }),
  };
  console.log('PT Session Plans created.');

  // --- CREATE PERSONAL TRAINER SESSIONS ---
  const ptSessions = {
    pt_kibo1: await prisma.personalTrainerSession.create({
      data: { pt_session_plan_id: ptPlans.pt10.id, user_member_id: users.kibo1.id, user_pt_id: users.trainer1.id, start_date: new Date('2025-11-28 09:45:00'), end_date: new Date('2026-01-27 09:45:00'), status: 'active', name: 'PT 10 Sessions - trainer1 (Jumat, 28/11/2025 - Selasa, 27/01/2026)' },
    }),
  };
  console.log('Personal Trainer Sessions created.');

  // --- CREATE PT SESSION BOOKINGS ---
  await prisma.pTSessionBooking.create({
    data: { user_member_id: users.kibo1.id, pt_session_plan_id: ptPlans.pt10.id, personal_trainer_session_id: ptSessions.pt_kibo1.id, booking_time: new Date('2025-11-28 10:46:00'), status: 'booked' },
  });
  console.log('PT Session Bookings created.');

  // --- CREATE EVENT PLANS ---
  const eventPlans = {
    zumba: await prisma.eventPlan.create({
      data: { name: 'Zumba', access_type: 'Regular', max_visitor: 2, minutes_per_session: 30, description: 'Zumba 30 menit, 2 orang', unlimited_monthly_session: true, monthly_limit: 999999, unlimited_daily_session: true, daily_limit: 999999, is_active: true },
    }),
    kickboxing: await prisma.eventPlan.create({
      data: { name: 'Kickboxing', access_type: 'Regular', max_visitor: 3, minutes_per_session: 60, description: 'Kickboxing 60 menit, 3 orang', unlimited_monthly_session: true, monthly_limit: 999999, unlimited_daily_session: true, daily_limit: 999999, is_active: true },
    }),
  };
  console.log('Event Plans created.');

  // --- CREATE CLASSES ---
  const classes = {
    kickboxingClass: await prisma.class.create({
      data: {
        event_plan_id: eventPlans.kickboxing.id,
        instructor_id: users.instructor1.id,
        name: 'Kickboxing - instructor1 (Jumat, 28/11/2025, 10.15 - Jumat, 28/11/2025, 11.15)',
        class_date: new Date('2025-11-28'),
        start_time: new Date('2025-11-28 10:15:00'),
        end_time: new Date('2025-11-28 11:15:00'),
        class_type: 'membership_only',
        notes: 'Kickboxing with instructor1',
      },
    }),
    zumbaClass: await prisma.class.create({
      data: {
        event_plan_id: eventPlans.zumba.id,
        instructor_id: users.instructor1.id,
        name: 'Zumba - instructor1 (Jumat, 28/11/2025, 14.00 - Jumat, 28/11/2025, 14.30)',
        class_date: new Date('2025-11-28'),
        start_time: new Date('2025-11-28 14:00:00'),
        end_time: new Date('2025-11-28 14:30:00'),
        class_type: 'membership_only',
        notes: 'Zumba with instructor1',
      },
    }),
  };
  console.log('Classes created.');

  // --- CREATE CLASS ATTENDANCES ---
  await prisma.classAttendance.create({
    data: {
      class_id: classes.zumbaClass.id,
      member_id: users.kibo1.id,
      checked_in_at: new Date('2025-11-28 14:00:00'),
      status: 'checked_in',
    },
  });
  await prisma.classAttendance.create({
    data: {
      class_id: classes.zumbaClass.id,
      member_id: users.kibo2.id,
      checked_in_at: new Date('2025-11-28 14:00:00'),
      status: 'checked_in',
    },
  });
  await prisma.classAttendance.create({
    data: {
      class_id: classes.kickboxingClass.id,
      member_id: users.kibo1.id,
      checked_in_at: new Date('2025-11-28 10:15:00'),
      status: 'checked_in',
    },
  });
  console.log('Class Attendances created.');

  // --- CREATE CLASS PURCHASES ---
  await prisma.classPurchase.create({
    data: {
      user_id: users.kibo2.id,
      class_id: classes.zumbaClass.id,
      purchase_date: new Date('2025-11-28 09:52:16.752'),
      price: 52000.0,
    },
  });
  console.log('Class Purchases created.');

  // --- CREATE CHECKINS ---
  await prisma.checkin.create({
    data: {
      user_id: users.kibo1.id,
      checkin_time: new Date('2025-11-28 11:04:06.010'),
      latitude: -6.1833216,
      longitude: 106.8269568,
    },
  });
  await prisma.checkin.create({
    data: {
      user_id: users.kibo1.id,
      checkin_time: new Date('2025-12-01 10:00:19.377'),
      latitude: -6.1791242,
      longitude: 106.8209298,
    },
  });
  await prisma.checkin.create({
    data: {
      user_id: users.kibo2.id,
      checkin_time: new Date('2025-12-01 14:04:13.219'),
      latitude: -6.1791534,
      longitude: 106.8209313,
    },
  });
  console.log('Checkins created.');

  console.log('Seeding finished.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
