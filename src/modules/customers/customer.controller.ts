import type { Request, Response } from 'express';

import { AppError } from '../../utils/app-error.js';
import type {
  CreateCustomerInput,
  CustomerListQuery,
  UpdateCustomerInput,
} from './customer.schemas.js';
import * as customerService from './customer.service.js';

function actor(req: Request) {
  if (!req.user) {
    throw new AppError(401, 'Authentication required', 'UNAUTHORIZED');
  }
  return req.user;
}

export async function list(req: Request, res: Response): Promise<void> {
  const result = await customerService.listCustomers(req.validatedQuery as CustomerListQuery);
  res.status(200).json(result);
}

export async function detail(req: Request, res: Response): Promise<void> {
  const customer = await customerService.getCustomer(req.params.id as string);
  res.status(200).json({ data: customer });
}

export async function create(req: Request, res: Response): Promise<void> {
  const customer = await customerService.createCustomer(
    actor(req),
    req.body as CreateCustomerInput,
    req.ip,
  );
  res.status(201).json({ data: customer });
}

export async function update(req: Request, res: Response): Promise<void> {
  const customer = await customerService.updateCustomer(
    actor(req),
    req.params.id as string,
    req.body as UpdateCustomerInput,
    req.ip,
  );
  res.status(200).json({ data: customer });
}

export async function activate(req: Request, res: Response): Promise<void> {
  const customer = await customerService.setCustomerActive(
    actor(req),
    req.params.id as string,
    true,
    req.ip,
  );
  res.status(200).json({ data: customer });
}

export async function deactivate(req: Request, res: Response): Promise<void> {
  const customer = await customerService.setCustomerActive(
    actor(req),
    req.params.id as string,
    false,
    req.ip,
  );
  res.status(200).json({ data: customer });
}

export async function remove(req: Request, res: Response): Promise<void> {
  await customerService.deleteCustomer(actor(req), req.params.id as string, req.ip);
  res.status(204).send();
}
