import { ptSessionPlanRepository } from './ptsessionplan.repository.js';
import { success, error, cleanPrismaError } from '../../utils/apiResponse.js';

export const ptSessionPlanController = {
  getAll: async (req, res) => {
      try {
        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 10;
        const search = req.query.search;
        let result;
        if (search) {
          result = await ptSessionPlanRepository.findBySearchPaginated(search, { page, limit });
        } else {
          result = await ptSessionPlanRepository.findAllPaginated({ page, limit });
        }
        return success(res, 'PT session plans paginated fetched', result);
      } catch (err) {
        return error(res, cleanPrismaError(err), null, 500);
      }
  },
  getAllPaginated: async (req, res) => {
    try {
      const page = parseInt(req.query.page) || 1;
      const limit = parseInt(req.query.limit) || 10;
      const result = await ptSessionPlanRepository.findAllPaginated({ page, limit });
      return success(res, 'PT session plans paginated fetched', result);
    } catch (err) {
      return error(res, cleanPrismaError(err), null, 500);
    }
  },
  getById: async (req, res) => {
    try {
      const plan = await ptSessionPlanRepository.findById(req.params.id);
      if (!plan) return error(res, 'Plan not found', null, 404);
      return success(res, 'PT session plan fetched', plan);
    } catch (err) {
      return error(res, cleanPrismaError(err), null, 500);
    }
  },
  create: async (req, res) => {
    try {
      const data = req.body;
      if (!data.minutes_per_session) data.minutes_per_session = 60;
      const user = req.user;
      data.created_by = user?.name || null;
      data.updated_by = user?.name || null;
      const newPlan = await ptSessionPlanRepository.create(data);
      return success(res, 'PT session plan created successfully', newPlan, 201);
    } catch (err) {
      return error(res, cleanPrismaError(err), null, 500);
    }
  },
  update: async (req, res) => {
    try {
      const user = req.user;
      const data = { ...req.body, updated_by: user?.name || null };
      const updated = await ptSessionPlanRepository.update(req.params.id, data);
      return success(res, 'PT session plan updated successfully', updated);
    } catch (err) {
      return error(res, cleanPrismaError(err), null, 500);
    }
  },
  delete: async (req, res) => {
    try {
      await ptSessionPlanRepository.delete(req.params.id);
      return success(res, 'PT session plan deleted', null);
    } catch (err) {
      return error(res, cleanPrismaError(err), null, 500);
    }
  },
};
