import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();

/**
 * Generate invoice number dengan format: INV/YYYYMMDD/XXXX
 * Counter reset setiap hari baru
 */
export async function generateInvoiceNumber() {
  const today = new Date();
  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, '0');
  const day = String(today.getDate()).padStart(2, '0');
  const dateStr = `${year}${month}${day}`;
  
  // Get count of transactions created today
  const startOfDay = new Date(today.setHours(0, 0, 0, 0));
  const endOfDay = new Date(today.setHours(23, 59, 59, 999));
  
  const todayTransactionCount = await prisma.transaction.count({
    where: {
      transaction_date: {
        gte: startOfDay,
        lte: endOfDay,
      },
    },
  });
  
  const sequenceNumber = String(todayTransactionCount + 1).padStart(4, '0');
  const invoiceNumber = `INV/${dateStr}/${sequenceNumber}`;
  
  return invoiceNumber;
}

/**
 * Create transaction record for membership purchase
 */
export async function createMembershipTransaction({
  membership,
  membershipPlan,
  user,
  adminName,
  adminEmail,
}) {
  const invoiceNumber = await generateInvoiceNumber();
  
  // Calculate pricing
  const subtotal = membershipPlan.price;
  const discountAmount = membership.discount_amount || 0;
  const discountPercent = membership.discount_percent || 0;
  
  let totalDiscount = discountAmount;
  if (discountPercent > 0) {
    totalDiscount = subtotal * (discountPercent / 100);
  }
  
  const afterDiscount = subtotal - totalDiscount;
  const taxPercent = 11; // PPN 11%
  const taxAmount = afterDiscount * (taxPercent / 100);
  const additionalFee = membership.additional_fee || 0;
  const totalAmount = afterDiscount + taxAmount + additionalFee;
  
  // Item description
  const itemName = membershipPlan.name;
  const itemDescription = `${membershipPlan.duration_value} ${membershipPlan.duration_unit}(s) - ${membershipPlan.category}`;
  
  const transaction = await prisma.transaction.create({
    data: {
      invoice_number: invoiceNumber,
      transaction_date: new Date(),
      user_id: user.id,
      transaction_type: 'membership',
      membership_id: membership.id,
      
      item_name: itemName,
      item_description: itemDescription,
      quantity: 1,
      unit_price: subtotal,
      
      subtotal: subtotal,
      discount_amount: totalDiscount,
      discount_percent: discountPercent,
      tax_amount: taxAmount,
      tax_percent: taxPercent,
      additional_fee: additionalFee,
      total_amount: totalAmount,
      
      payment_status: 'paid',
      payment_date: new Date(),
      
      processed_by_name: adminName,
      processed_by_email: adminEmail,
      
      created_by: adminName,
      updated_by: adminName,
    },
  });
  
  return transaction;
}

/**
 * Create transaction record for PT Session purchase
 */
export async function createPTSessionTransaction({
  ptSession,
  ptSessionPlan,
  user,
  trainerUser,
  adminName,
  adminEmail,
}) {
  const invoiceNumber = await generateInvoiceNumber();
  
  // Calculate pricing
  const subtotal = ptSessionPlan.price;
  const taxPercent = 11;
  const taxAmount = subtotal * (taxPercent / 100);
  const totalAmount = subtotal + taxAmount;
  
  // Item description
  const itemName = ptSessionPlan.name;
  const itemDescription = `${ptSessionPlan.max_session} sessions - ${ptSessionPlan.minutes_per_session} minutes per session`;
  
  const transaction = await prisma.transaction.create({
    data: {
      invoice_number: invoiceNumber,
      transaction_date: new Date(),
      user_id: user.id,
      transaction_type: 'pt_session',
      pt_session_id: ptSession.id,
      
      item_name: itemName,
      item_description: itemDescription,
      quantity: ptSessionPlan.max_session,
      unit_price: subtotal,
      
      subtotal: subtotal,
      tax_amount: taxAmount,
      tax_percent: taxPercent,
      total_amount: totalAmount,
      
      pt_name: trainerUser.name,
      
      payment_status: 'paid',
      payment_date: new Date(),
      
      processed_by_name: adminName,
      processed_by_email: adminEmail,
      
      created_by: adminName,
      updated_by: adminName,
    },
  });
  
  return transaction;
}

/**
 * Create transaction record for Class purchase
 */
export async function createClassPurchaseTransaction({
  classPurchase,
  classData,
  eventPlan,
  user,
  adminName,
  adminEmail,
}) {
  const invoiceNumber = await generateInvoiceNumber();
  
  // Calculate pricing
  const subtotal = classPurchase.price;
  const taxPercent = 11;
  const taxAmount = subtotal * (taxPercent / 100);
  const totalAmount = subtotal + taxAmount;
  
  // Item description
  const itemName = eventPlan.name;
  const classDate = new Date(classData.class_date).toLocaleDateString('id-ID');
  const itemDescription = `Class on ${classDate} - ${eventPlan.minutes_per_session} minutes`;
  
  // Get instructor name from class data
  const instructorName = classData.instructor_name || null;
  
  const transaction = await prisma.transaction.create({
    data: {
      invoice_number: invoiceNumber,
      transaction_date: new Date(),
      user_id: user.id,
      transaction_type: 'class_purchase',
      class_purchase_id: classPurchase.id,
      
      item_name: itemName,
      item_description: itemDescription,
      quantity: 1,
      unit_price: subtotal,
      
      subtotal: subtotal,
      tax_amount: taxAmount,
      tax_percent: taxPercent,
      total_amount: totalAmount,
      
      pt_name: instructorName, // Instructor name untuk class
      
      payment_status: 'paid',
      payment_date: new Date(),
      
      processed_by_name: adminName,
      processed_by_email: adminEmail,
      
      created_by: adminName,
      updated_by: adminName,
    },
  });
  
  return transaction;
}
