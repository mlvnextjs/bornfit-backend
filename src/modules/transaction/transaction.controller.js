import { transactionRepository } from './transaction.repository.js';
import { success, error, cleanPrismaError } from '../../utils/apiResponse.js';

export const transactionController = {
  /**
   * Get all transactions with pagination
   */
  getAll: async (req, res) => {
    try {
      const page = parseInt(req.query.page) || 1;
      const limit = parseInt(req.query.limit) || 10;
      
      const result = await transactionRepository.findAllPaginated({ page, limit });
      return success(res, 'Transactions fetched successfully', result);
    } catch (err) {
      return error(res, cleanPrismaError(err), null, 500);
    }
  },

  /**
   * Get transaction by ID
   */
  getById: async (req, res) => {
    try {
      const transaction = await transactionRepository.findById(req.params.id);
      if (!transaction) {
        return error(res, 'Transaction not found', null, 404);
      }
      return success(res, 'Transaction fetched successfully', transaction);
    } catch (err) {
      return error(res, cleanPrismaError(err), null, 500);
    }
  },

  /**
   * Get transactions by user ID
   */
  getByUserId: async (req, res) => {
    try {
      const transactions = await transactionRepository.findByUserId(req.params.userId);
      return success(res, 'User transactions fetched successfully', transactions);
    } catch (err) {
      return error(res, cleanPrismaError(err), null, 500);
    }
  },

  /**
   * Get transaction by invoice number
   */
  getByInvoiceNumber: async (req, res) => {
    try {
      const transaction = await transactionRepository.findByInvoiceNumber(req.params.invoiceNumber);
      if (!transaction) {
        return error(res, 'Transaction not found', null, 404);
      }
      return success(res, 'Transaction fetched successfully', transaction);
    } catch (err) {
      return error(res, cleanPrismaError(err), null, 500);
    }
  },
};
