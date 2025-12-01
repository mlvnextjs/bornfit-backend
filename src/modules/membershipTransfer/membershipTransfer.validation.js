import Joi from 'joi';

export const membershipTransferValidation = {
  create: Joi.object({
    from_membership_id: Joi.number().required(),
    from_user_id: Joi.number().required(),
    to_user_id: Joi.number().required(),
    transfer_date: Joi.date().optional(),
    fee: Joi.number().min(0).default(0),
    reason: Joi.string().optional().allow('', null),
    status: Joi.string().valid('pending', 'completed', 'cancelled').default('pending'),
  }),
  
  update: Joi.object({
    transfer_date: Joi.date().optional(),
    fee: Joi.number().min(0).optional(),
    reason: Joi.string().optional().allow('', null),
    status: Joi.string().valid('pending', 'completed', 'cancelled').optional(),
  }),
};
