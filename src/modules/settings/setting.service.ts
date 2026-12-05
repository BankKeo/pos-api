import { prisma } from '../../config/prisma.js';
import type { Prisma } from '../../generated/prisma/client.js';
import type { AuthUser } from '../../types/auth.js';
import { assertStoreAccess } from '../../utils/access.js';
import { AppError } from '../../utils/app-error.js';
import { recordAudit } from '../../utils/audit.js';
import { DEFAULT_SETTINGS, validateSettingValues } from './setting.keys.js';

export interface SettingsView {
  global: Record<string, unknown>;
  store?: Record<string, unknown>;
  effective: Record<string, unknown>;
}

function toRecord(rows: Array<{ key: string; value: Prisma.JsonValue }>): Record<string, unknown> {
  return Object.fromEntries(rows.map((row) => [row.key, row.value]));
}

async function readGlobalSettings(): Promise<Record<string, unknown>> {
  const rows = await prisma.globalSetting.findMany({ select: { key: true, value: true } });
  return { ...DEFAULT_SETTINGS, ...toRecord(rows) };
}

async function readStoreSettings(storeId: string): Promise<Record<string, unknown>> {
  const rows = await prisma.storeSetting.findMany({
    where: { storeId },
    select: { key: true, value: true },
  });
  return toRecord(rows);
}

async function assertStoreExists(storeId: string) {
  const store = await prisma.store.findUnique({
    where: { id: storeId },
    select: { id: true, code: true, name: true },
  });

  if (!store) {
    throw new AppError(404, 'Store not found', 'NOT_FOUND');
  }

  return store;
}

async function assertDefaultTaxExists(settings: Record<string, unknown>): Promise<void> {
  const taxId = settings['app.defaultTaxId'];

  if (taxId === undefined || taxId === null) {
    return;
  }

  const tax = await prisma.tax.findUnique({
    where: { id: String(taxId) },
    select: { id: true },
  });

  if (!tax) {
    throw new AppError(400, 'Default tax does not exist', 'INVALID_TAX');
  }
}

export async function getGlobalSettings(): Promise<SettingsView> {
  const global = await readGlobalSettings();
  return { global, effective: global };
}

export async function updateGlobalSettings(
  actor: AuthUser,
  input: Record<string, unknown>,
  ipAddress?: string,
): Promise<SettingsView> {
  const settings = validateSettingValues(input);
  await assertDefaultTaxExists(settings);

  await prisma.$transaction(
    Object.entries(settings).map(([key, value]) =>
      prisma.globalSetting.upsert({
        where: { key },
        create: { key, value: value as Prisma.InputJsonValue },
        update: { value: value as Prisma.InputJsonValue },
      }),
    ),
  );

  await recordAudit({
    actorId: actor.id,
    action: 'update',
    module: 'settings',
    entityType: 'GlobalSetting',
    details: { keys: Object.keys(settings) },
    ipAddress,
  });

  return getGlobalSettings();
}

export async function getStoreSettings(actor: AuthUser, storeId: string): Promise<SettingsView> {
  await assertStoreExists(storeId);
  assertStoreAccess(actor, storeId);

  const [global, store] = await Promise.all([readGlobalSettings(), readStoreSettings(storeId)]);

  return { global, store, effective: { ...global, ...store } };
}

export async function updateStoreSettings(
  actor: AuthUser,
  storeId: string,
  input: Record<string, unknown>,
  ipAddress?: string,
): Promise<SettingsView> {
  await assertStoreExists(storeId);
  assertStoreAccess(actor, storeId);

  const settings = validateSettingValues(input);
  await assertDefaultTaxExists(settings);

  await prisma.$transaction(
    Object.entries(settings).map(([key, value]) =>
      prisma.storeSetting.upsert({
        where: { storeId_key: { storeId, key } },
        create: { storeId, key, value: value as Prisma.InputJsonValue },
        update: { value: value as Prisma.InputJsonValue },
      }),
    ),
  );

  await recordAudit({
    actorId: actor.id,
    storeId,
    action: 'update',
    module: 'settings',
    entityType: 'StoreSetting',
    entityId: storeId,
    details: { keys: Object.keys(settings) },
    ipAddress,
  });

  return getStoreSettings(actor, storeId);
}
