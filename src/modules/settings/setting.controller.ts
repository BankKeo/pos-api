import type { Request, Response } from 'express';

import { AppError } from '../../utils/app-error.js';
import type { UpdateSettingsInput } from './setting.schemas.js';
import * as settingService from './setting.service.js';

function actor(req: Request) {
  if (!req.user) {
    throw new AppError(401, 'Authentication required', 'UNAUTHORIZED');
  }
  return req.user;
}

export async function getGlobal(_req: Request, res: Response): Promise<void> {
  const settings = await settingService.getGlobalSettings();
  res.status(200).json({ data: settings });
}

export async function updateGlobal(req: Request, res: Response): Promise<void> {
  const { settings } = req.body as UpdateSettingsInput;
  const result = await settingService.updateGlobalSettings(actor(req), settings, req.ip);
  res.status(200).json({ data: result });
}

export async function getStore(req: Request, res: Response): Promise<void> {
  const result = await settingService.getStoreSettings(actor(req), req.params.storeId as string);
  res.status(200).json({ data: result });
}

export async function updateStore(req: Request, res: Response): Promise<void> {
  const { settings } = req.body as UpdateSettingsInput;
  const result = await settingService.updateStoreSettings(
    actor(req),
    req.params.storeId as string,
    settings,
    req.ip,
  );
  res.status(200).json({ data: result });
}
