import { prisma } from '../../config/prisma.js';
import { Prisma } from '../../generated/prisma/client.js';
import type { AuthUser } from '../../types/auth.js';
import { assertStoreAccess, hasAllStoreAccess } from '../../utils/access.js';
import { AppError } from '../../utils/app-error.js';

export interface ReportDateRange {
  from: Date | null;
  toExclusive: Date | null;
}

const formatterCache = new Map<string, Intl.DateTimeFormat>();

function formatterFor(timeZone: string): Intl.DateTimeFormat {
  const cached = formatterCache.get(timeZone);

  if (cached) {
    return cached;
  }

  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });

  formatterCache.set(timeZone, formatter);
  return formatter;
}

function zonedParts(date: Date, timeZone: string) {
  const parts = formatterFor(timeZone).formatToParts(date);
  const value = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((part) => part.type === type)?.value ?? 0);

  return {
    year: value('year'),
    month: value('month'),
    day: value('day'),
    hour: value('hour'),
    minute: value('minute'),
    second: value('second'),
  };
}

export function zonedStartOfDay(date: string, timeZone: string): Date {
  const [year, month, day] = date.split('-').map(Number);
  const desired = Date.UTC(year!, month! - 1, day!, 0, 0, 0);
  let instant = desired;

  for (let attempt = 0; attempt < 4; attempt += 1) {
    const actual = zonedParts(new Date(instant), timeZone);
    const actualWall = Date.UTC(
      actual.year,
      actual.month - 1,
      actual.day,
      actual.hour,
      actual.minute,
      actual.second,
    );
    const difference = desired - actualWall;

    if (difference === 0) {
      break;
    }

    instant += difference;
  }

  return new Date(instant);
}

export function addDaysToDate(date: string, days: number): string {
  const [year, month, day] = date.split('-').map(Number);
  const next = new Date(Date.UTC(year!, month! - 1, day! + days));
  return next.toISOString().slice(0, 10);
}

export function getReportRange(
  input: { from?: string; to?: string },
  timeZone: string,
): ReportDateRange {
  const from = input.from ? zonedStartOfDay(input.from, timeZone) : null;
  const toExclusive = input.to ? zonedStartOfDay(addDaysToDate(input.to, 1), timeZone) : null;

  if (from && toExclusive && from >= toExclusive) {
    throw new AppError(
      400,
      'The report start date must be before the end date',
      'INVALID_DATE_RANGE',
    );
  }

  return { from, toExclusive };
}

export async function resolveReportTimezone(storeId?: string): Promise<string> {
  const global = await prisma.globalSetting.findUnique({
    where: { key: 'app.timezone' },
    select: { value: true },
  });

  let timeZone = typeof global?.value === 'string' ? global.value : 'UTC';

  if (storeId) {
    const store = await prisma.storeSetting.findUnique({
      where: { storeId_key: { storeId, key: 'app.timezone' } },
      select: { value: true },
    });

    if (typeof store?.value === 'string') {
      timeZone = store.value;
    }
  }

  try {
    formatterFor(timeZone);
    return timeZone;
  } catch {
    return 'UTC';
  }
}

export async function resolveLowStockThreshold(storeId?: string): Promise<number> {
  const global = await prisma.globalSetting.findUnique({
    where: { key: 'inventory.lowStockThreshold' },
    select: { value: true },
  });

  let threshold = Number(global?.value ?? 5);

  if (storeId) {
    const store = await prisma.storeSetting.findUnique({
      where: { storeId_key: { storeId, key: 'inventory.lowStockThreshold' } },
      select: { value: true },
    });

    if (store) {
      threshold = Number(store.value);
    }
  }

  return Number.isFinite(threshold) ? threshold : 5;
}

export function assertReportStore(actor: AuthUser, storeId?: string): void {
  if (storeId) {
    assertStoreAccess(actor, storeId);
  }
}

export function storeScopeSql(
  actor: AuthUser,
  storeId: string | undefined,
  alias: string,
): Prisma.Sql {
  if (storeId) {
    return Prisma.sql`${Prisma.raw(`"${alias}"."storeId"`)} = ${storeId}::uuid`;
  }

  if (hasAllStoreAccess(actor)) {
    return Prisma.sql`TRUE`;
  }

  if (actor.storeIds.length === 0) {
    return Prisma.sql`FALSE`;
  }

  return Prisma.sql`${Prisma.raw(`"${alias}"."storeId"`)} IN (${Prisma.join(
    actor.storeIds.map((id) => Prisma.sql`${id}::uuid`),
  )})`;
}

export function dateRangeSql(column: Prisma.Sql, range: ReportDateRange): Prisma.Sql {
  const conditions: Prisma.Sql[] = [];

  if (range.from) {
    conditions.push(Prisma.sql`${column} >= ${range.from}`);
  }

  if (range.toExclusive) {
    conditions.push(Prisma.sql`${column} < ${range.toExclusive}`);
  }

  return conditions.length > 0 ? Prisma.join(conditions, ' AND ') : Prisma.sql`TRUE`;
}

export function combineSql(conditions: Prisma.Sql[]): Prisma.Sql {
  return conditions.length > 0 ? Prisma.join(conditions, ' AND ') : Prisma.sql`TRUE`;
}

export function decimalValue(value: unknown): Prisma.Decimal {
  return new Prisma.Decimal(String(value ?? 0));
}

export function decimalString(value: unknown): string {
  return decimalValue(value).toString();
}

export function intValue(value: unknown): number {
  return Number(value ?? 0);
}

export const SALE_REPORT_STATUSES_SQL = Prisma.sql`('COMPLETED', 'PARTIALLY_REFUNDED', 'REFUNDED')`;
