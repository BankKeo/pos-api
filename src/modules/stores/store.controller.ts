import type { Request, Response } from 'express';

import { AppError } from '../../utils/app-error.js';
import type { CreateStoreInput, StoreListQuery, UpdateStoreInput } from './store.schemas.js';
import * as storeService from './store.service.js';

function actor(req: Request) {
  if (!req.user) {
    throw new AppError(401, 'Authentication required', 'UNAUTHORIZED');
  }
  return req.user;
}

export async function list(req: Request, res: Response): Promise<void> {
  const result = await storeService.listStores(actor(req), req.validatedQuery as StoreListQuery);
  res.status(200).json(result);
}

export async function detail(req: Request, res: Response): Promise<void> {
  const store = await storeService.getStore(actor(req), req.params.id as string);
  res.status(200).json({ data: store });
}

export async function create(req: Request, res: Response): Promise<void> {
  const store = await storeService.createStore(actor(req), req.body as CreateStoreInput, req.ip);
  res.status(201).json({ data: store });
}

export async function update(req: Request, res: Response): Promise<void> {
  const store = await storeService.updateStore(
    actor(req),
    req.params.id as string,
    req.body as UpdateStoreInput,
    req.ip,
  );
  res.status(200).json({ data: store });
}

export async function activate(req: Request, res: Response): Promise<void> {
  const store = await storeService.setStoreActive(
    actor(req),
    req.params.id as string,
    true,
    req.ip,
  );
  res.status(200).json({ data: store });
}

export async function deactivate(req: Request, res: Response): Promise<void> {
  const store = await storeService.setStoreActive(
    actor(req),
    req.params.id as string,
    false,
    req.ip,
  );
  res.status(200).json({ data: store });
}

export async function remove(req: Request, res: Response): Promise<void> {
  await storeService.deleteStore(actor(req), req.params.id as string, req.ip);
  res.status(204).send();
}
