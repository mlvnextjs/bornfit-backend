import prisma from '../../config/database.js';

export const transactionRepository = {
  /**
   * Find all transactions with pagination
   */
  findAllPaginated: async ({ page = 1, limit = 10 }) => {
    const skip = (page - 1) * limit;
    const transactions = await prisma.transaction.findMany({
      skip,
      take: limit,
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            phone: true,
          },
        },
        membership: true,
        pt_session: true,
        class_purchase: true,
      },
      orderBy: { transaction_date: 'desc' },
    });
    const total = await prisma.transaction.count();
    return {
      transactions,
      total,
      page,
      limit,
      hasNext: skip + transactions.length < total,
      hasPrev: page > 1,
    };
  },

  /**
   * Find transaction by ID
   */
  findById: async (id) => {
    return await prisma.transaction.findUnique({
      where: { id: Number(id) },
      include: {
        user: true,
        membership: true,
        pt_session: true,
        class_purchase: true,
      },
    });
  },

  /**
   * Find transactions by user ID
   */
  findByUserId: async (userId) => {
    return await prisma.transaction.findMany({
      where: { user_id: Number(userId) },
      include: {
        membership: true,
        pt_session: true,
        class_purchase: true,
      },
      orderBy: { transaction_date: 'desc' },
    });
  },

  /**
   * Find transactions by invoice number
   */
  findByInvoiceNumber: async (invoiceNumber) => {
    return await prisma.transaction.findUnique({
      where: { invoice_number: invoiceNumber },
      include: {
        user: true,
        membership: true,
        pt_session: true,
        class_purchase: true,
      },
    });
  },

  /**
   * Generate invoice number dengan format: INV/YYYYMMDD/XXXX
   * Counter reset setiap hari baru
   */
  generateInvoiceNumber: async () => {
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
  },

  /**
   * Create transaction record for membership purchase
   */
  createMembershipTransaction: async ({
    membership,
    membershipPlan,
    user,
    adminName,
    adminEmail,
    createdBy,
    updatedBy,
    createdAt,
    updatedAt,
  }) => {
    const invoiceNumber = await transactionRepository.generateInvoiceNumber();
    
    // Calculate pricing
    // const subtotal = membershipPlan.price;
    // const discountAmount = membership.discount_amount || 0;
    // const discountPercent = membership.discount_percent || 0;
    
    // let totalDiscount = discountAmount;
    // if (discountPercent > 0) {
    //   totalDiscount = subtotal * (discountPercent / 100);
    // }
    
    // const afterDiscount = subtotal - totalDiscount;
    // const taxPercent = 11; // PPN 11%
    // const taxAmount = afterDiscount * (taxPercent / 100);
    // const additionalFee = membership.additional_fee || 0;
    // const totalAmount = afterDiscount + taxAmount + additionalFee;

    const taxPercent = 11;
    const priceIncludeTax = membershipPlan.price;
    const subtotal = priceIncludeTax / (1 + taxPercent / 100);
    const discountAmount = membership.discount_amount || 0;
    const discountPercent = membership.discount_percent || 0;

    let totalDiscount = discountAmount;
    if (discountPercent > 0) {
      totalDiscount = subtotal * (discountPercent / 100);
    }

    const afterDiscount = subtotal - totalDiscount;
    const taxAmount = afterDiscount * (taxPercent / 100);
    const additionalFee = membership.additional_fee || 0;
    const totalAmount = afterDiscount + taxAmount + additionalFee;

    // subtotal & totalAmount sudah termasuk pajak -> pakai ini sebagai total final
    const subtotalFinal = priceIncludeTax;
    const totalAmountFinal =  subtotalFinal - totalDiscount; // + additionalFee;
    
    // Item description
    const itemName = membershipPlan.name;
    const itemDescription = `${membershipPlan.duration_value} ${membershipPlan.duration_unit}(s) - ${membershipPlan.category}`;
    
    return await prisma.transaction.create({
      data: {
        invoice_number: invoiceNumber,
        transaction_date: new Date(),
        user_id: user.id,
        transaction_type: 'membership',
        membership_id: membership.id,
        
        item_name: itemName,
        item_description: itemDescription,
        quantity: 1,
        unit_price: subtotalFinal,
        
        subtotal: subtotalFinal,
        discount_amount: totalDiscount,
        discount_percent: discountPercent,
        tax_amount: taxAmount,
        tax_percent: taxPercent,
        additional_fee: additionalFee,
        total_amount: totalAmountFinal,
        
        payment_status: 'paid',
        payment_date: new Date(),
        
        processed_by_name: adminName,
        processed_by_email: adminEmail,
        
        created_by: createdBy,
        updated_by: updatedBy,
        created_at: createdAt,
        updated_at: updatedAt,
      },
    });
  },

  /**
   * Create transaction record for PT Session purchase
   */
  createPTSessionTransaction: async ({
    ptSession,
    ptSessionPlan,
    user,
    trainerUser,
    adminName,
    adminEmail,
    createdBy,
    updatedBy,
    createdAt,
    updatedAt,
  }) => {
    const invoiceNumber = await transactionRepository.generateInvoiceNumber();
    
    // Calculate pricing
    // const subtotal = ptSessionPlan.price;
    // const taxPercent = 11;
    // const taxAmount = subtotal * (taxPercent / 100);
    // const totalAmount = subtotal + taxAmount;

    const totalAmount = ptSessionPlan.price;
    const taxPercent = 11;
    const subtotal = totalAmount / (1 + (taxPercent / 100));
    const taxAmount = totalAmount - subtotal;

    const subTotalFinal = totalAmount;
    const totalAmountFinal = subTotalFinal;

    
    // Item description
    const itemName = ptSessionPlan.name;
    const itemDescription = `${ptSessionPlan.max_session} sessions - ${ptSessionPlan.minutes_per_session} minutes per session`;
    
    return await prisma.transaction.create({
      data: {
        invoice_number: invoiceNumber,
        transaction_date: new Date(),
        user_id: user.id,
        transaction_type: 'pt_session',
        pt_session_id: ptSession.id,
        
        item_name: itemName,
        item_description: itemDescription,
        quantity: ptSessionPlan.max_session,
        unit_price: subTotalFinal,
        
        subtotal: subTotalFinal,
        tax_amount: taxAmount,
        tax_percent: taxPercent,
        total_amount: totalAmountFinal,
        
        pt_name: trainerUser.name,
        
        payment_status: 'paid',
        payment_date: new Date(),
        
        processed_by_name: adminName,
        processed_by_email: adminEmail,
        
        created_by: createdBy,
        updated_by: updatedBy,
        created_at: createdAt,
        updated_at: updatedAt,
      },
    });
  },

  /**
   * Create transaction record for Class purchase
   */
  createClassPurchaseTransaction: async ({
    classPurchase,
    classData,
    eventPlan,
    user,
    adminName,
    adminEmail,
    createdBy,
    updatedBy,
    createdAt,
    updatedAt,
  }) => {
    const invoiceNumber = await transactionRepository.generateInvoiceNumber();
    
    // Calculate pricing
    // const subtotal = classPurchase.price;
    // const taxPercent = 11;
    // const taxAmount = subtotal * (taxPercent / 100);
    // const totalAmount = subtotal + taxAmount;

    const totalAmount = classPurchase.price;
    const taxPercent = 11;
    const subtotal = totalAmount / (1 + (taxPercent / 100));
    const taxAmount = totalAmount - subtotal;

    const subTotalFinal = totalAmount;
    const totalAmountFinal = subTotalFinal;
    
    // Item description
    const itemName = eventPlan.name;
    const classDate = new Date(classData.class_date).toLocaleDateString('id-ID');
    const itemDescription = `Class on ${classDate} - ${eventPlan.minutes_per_session} minutes`;
    
    // Get instructor name from class data
    const instructorName = classData.instructor.name || null;
    
    return await prisma.transaction.create({
      data: {
        invoice_number: invoiceNumber,
        transaction_date: new Date(),
        user_id: user.id,
        transaction_type: 'class_purchase',
        class_purchase_id: classPurchase.id,
        
        item_name: itemName,
        item_description: itemDescription,
        quantity: 1,
        unit_price: subTotalFinal,
        
        subtotal: subTotalFinal,
        tax_amount: taxAmount,
        tax_percent: taxPercent,
        total_amount: totalAmountFinal,
        
        pt_name: instructorName,
        
        payment_status: 'paid',
        payment_date: new Date(),
        
        processed_by_name: adminName,
        processed_by_email: adminEmail,
        
        created_by: createdBy,
        updated_by: updatedBy,
        created_at: createdAt,
        updated_at: updatedAt,
      },
    });
  },
};
