import { classPurchaseRepository } from './classpurchase.repository.js';
import { success, error, cleanPrismaError } from '../../utils/apiResponse.js';

export const classPurchaseController = {
  getAll: async (req, res) => {
    try {
      const page = parseInt(req.query.page) || 1;
      const limit = parseInt(req.query.limit) || 10;
      const search = req.query.search;
      let result;
      if (search) {
        result = await classPurchaseRepository.findBySearchPaginated(search, { page, limit });
      } else {
        result = await classPurchaseRepository.findAllPaginated({ page, limit });
      }
      return success(res, 'Class purchases paginated fetched', result);
    } catch (err) {
      return error(res, cleanPrismaError(err), null, 500);
    }
  },
  getById: async (req, res) => {
    try {
      const purchase = await classPurchaseRepository.findById(req.params.id);
      if (!purchase) return error(res, 'Class purchase not found', null, 404);
      return success(res, 'Class purchase fetched', purchase);
    } catch (err) {
      return error(res, cleanPrismaError(err), null, 500);
    }
  },
  create: async (req, res) => {
    try {
      const data = req.body;
      const user = req.user;
      data.created_by = user?.name || null;
      data.updated_by = user?.name || null;
      const newPurchase = await classPurchaseRepository.create(data);
      return success(res, 'Class purchase created successfully', newPurchase, 201);
    } catch (err) {
      return error(res, cleanPrismaError(err), null, 500);
    }
  },
  update: async (req, res) => {
    try {
      const user = req.user;
      const data = { ...req.body, updated_by: user?.name || null };
      const updated = await classPurchaseRepository.update(req.params.id, data);
      return success(res, 'Class purchase updated successfully', updated);
    } catch (err) {
      return error(res, cleanPrismaError(err), null, 500);
    }
  },
  delete: async (req, res) => {
    try {
      await classPurchaseRepository.delete(req.params.id);
      return success(res, 'Class purchase deleted', null);
    } catch (err) {
      return error(res, cleanPrismaError(err), null, 500);
    }
  }
};
