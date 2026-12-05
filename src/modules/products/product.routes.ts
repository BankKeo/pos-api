import { Router } from 'express';

import { authenticate } from '../../middleware/authenticate.js';
import { requirePermission } from '../../middleware/authorize.js';
import { validateBody, validateParams, validateQuery } from '../../middleware/validate.js';
import { idParamSchema } from '../../utils/validation.js';
import * as productController from './product.controller.js';
import {
  createProductSchema,
  productListQuerySchema,
  updateProductSchema,
} from './product.schemas.js';

export const productRouter = Router();

productRouter.use(authenticate);

productRouter.get(
  '/',
  requirePermission('products.view'),
  validateQuery(productListQuerySchema),
  productController.list,
);
productRouter.post(
  '/',
  requirePermission('products.create'),
  validateBody(createProductSchema),
  productController.create,
);
productRouter.get(
  '/:id',
  requirePermission('products.view'),
  validateParams(idParamSchema),
  productController.detail,
);
productRouter.patch(
  '/:id',
  requirePermission('products.update'),
  validateParams(idParamSchema),
  validateBody(updateProductSchema),
  productController.update,
);
productRouter.delete(
  '/:id',
  requirePermission('products.delete'),
  validateParams(idParamSchema),
  productController.remove,
);
productRouter.post(
  '/:id/activate',
  requirePermission('products.update'),
  validateParams(idParamSchema),
  productController.activate,
);
productRouter.post(
  '/:id/deactivate',
  requirePermission('products.update'),
  validateParams(idParamSchema),
  productController.deactivate,
);
