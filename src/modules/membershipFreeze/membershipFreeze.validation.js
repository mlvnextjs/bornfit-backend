import Joi from 'joi';

export const membershipFreezeValidation = {
  create: Joi.object({
    membership_id: Joi.number().required(),
    freeze_at: Joi.date().required(),
    unfreeze_at: Joi.date().optional().allow(null),
    fee: Joi.number().min(0).default(0),
    reason: Joi.string().optional().allow('', null),
    status: Joi.string().valid('active', 'completed', 'cancelled').default('active'),
  }),
  
  update: Joi.object({
    freeze_at: Joi.date().optional(),
    unfreeze_at: Joi.date().optional().allow(null),
    fee: Joi.number().min(0).optional(),
    reason: Joi.string().optional().allow('', null),
    status: Joi.string().valid('active', 'completed', 'cancelled').optional(),
  }),
};
