import { Router } from 'express';

import { authenticate } from '../../middleware/authenticate.js';
import { requirePermission } from '../../middleware/authorize.js';
import { validateBody, validateParams, validateQuery } from '../../middleware/validate.js';
import { idParamSchema } from '../../utils/validation.js';
import * as goodsReceiptController from './goods-receipt.controller.js';
import { createGoodsReceiptSchema, goodsReceiptListQuerySchema } from './goods-receipt.schemas.js';

export const goodsReceiptRouter = Router();

goodsReceiptRouter.use(authenticate);

goodsReceiptRouter.get(
  '/',
  requirePermission('goods_receipts.view'),
  validateQuery(goodsReceiptListQuerySchema),
  goodsReceiptController.list,
);
goodsReceiptRouter.post(
  '/',
  requirePermission('goods_receipts.create'),
  validateBody(createGoodsReceiptSchema),
  goodsReceiptController.create,
);
goodsReceiptRouter.get(
  '/:id',
  requirePermission('goods_receipts.view'),
  validateParams(idParamSchema),
  goodsReceiptController.detail,
);
goodsReceiptRouter.post(
  '/:id/complete',
  requirePermission('goods_receipts.complete'),
  validateParams(idParamSchema),
  goodsReceiptController.complete,
);
