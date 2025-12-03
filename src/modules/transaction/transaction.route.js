import express from 'express';
import { transactionController } from './transaction.controller.js';

const router = express.Router();

// Get all transactions (paginated)
router.get('/', transactionController.getAll);

// Get transaction by ID
router.get('/:id', transactionController.getById);

// Get transactions by user ID
router.get('/user/:userId', transactionController.getByUserId);

// Get transaction by invoice number
router.get('/invoice/:invoiceNumber', transactionController.getByInvoiceNumber);

export default router;
