import type { Request, Response } from 'express';

import { AppError } from '../../utils/app-error.js';
import type { CloseShiftInput, OpenShiftInput, ShiftListQuery } from './shift.schemas.js';
import * as shiftService from './shift.service.js';

function actor(req: Request) {
  if (!req.user) {
    throw new AppError(401, 'Authentication required', 'UNAUTHORIZED');
  }
  return req.user;
}

export async function list(req: Request, res: Response): Promise<void> {
  const result = await shiftService.listShifts(actor(req), req.validatedQuery as ShiftListQuery);
  res.status(200).json(result);
}

export async function current(req: Request, res: Response): Promise<void> {
  const shift = await shiftService.getCurrentShift(actor(req));
  res.status(200).json({ data: shift });
}

export async function detail(req: Request, res: Response): Promise<void> {
  const shift = await shiftService.getShift(actor(req), req.params.id as string);
  res.status(200).json({ data: shift });
}

export async function open(req: Request, res: Response): Promise<void> {
  const shift = await shiftService.openShift(actor(req), req.body as OpenShiftInput, req.ip);
  res.status(201).json({ data: shift });
}

export async function close(req: Request, res: Response): Promise<void> {
  const shift = await shiftService.closeShift(
    actor(req),
    req.params.id as string,
    req.body as CloseShiftInput,
    req.ip,
  );
  res.status(200).json({ data: shift });
}
