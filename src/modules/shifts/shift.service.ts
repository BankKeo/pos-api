import { prisma } from '../../config/prisma.js';
import { Prisma } from '../../generated/prisma/client.js';
import type { AuthUser } from '../../types/auth.js';
import { assertStoreAccess, hasAllStoreAccess, hasPermission } from '../../utils/access.js';
import { AppError } from '../../utils/app-error.js';
import { recordAudit } from '../../utils/audit.js';
import { paginatedResponse, paginationArgs } from '../../utils/pagination.js';
import { generateDocumentNumber, userSummary } from '../inventory/inventory.helpers.js';
import { computeExpectedCash } from '../pos/pos.helpers.js';
import type { CloseShiftInput, OpenShiftInput, ShiftListQuery } from './shift.schemas.js';

const shiftDetail = {
  store: { select: { id: true, name: true, code: true } },
  register: {
    select: { id: true, storeId: true, name: true, code: true, isActive: true },
  },
  cashier: { select: userSummary },
  closedByUser: { select: userSummary },
  _count: { select: { sales: true, cashTransactions: true } },
} satisfies Prisma.ShiftInclude;

async function findShiftForActor(actor: AuthUser, id: string) {
  const shift = await prisma.shift.findUnique({
    where: { id },
    include: shiftDetail,
  });

  if (!shift) {
    throw new AppError(404, 'Shift not found', 'NOT_FOUND');
  }

  assertStoreAccess(actor, shift.storeId);
  return shift;
}

export async function listShifts(actor: AuthUser, query: ShiftListQuery) {
  if (query.storeId) {
    assertStoreAccess(actor, query.storeId);
  }

  const where: Prisma.ShiftWhereInput = {
    ...(hasAllStoreAccess(actor) ? {} : { storeId: { in: actor.storeIds } }),
    ...(query.storeId ? { storeId: query.storeId } : {}),
    ...(query.registerId ? { registerId: query.registerId } : {}),
    ...(query.cashierId ? { cashierId: query.cashierId } : {}),
    ...(query.status ? { status: query.status } : {}),
    ...(query.openedFrom || query.openedTo
      ? {
          openedAt: {
            ...(query.openedFrom ? { gte: query.openedFrom } : {}),
            ...(query.openedTo ? { lte: query.openedTo } : {}),
          },
        }
      : {}),
    ...(query.search
      ? {
          OR: [
            { shiftNumber: { contains: query.search, mode: 'insensitive' } },
            { note: { contains: query.search, mode: 'insensitive' } },
          ],
        }
      : {}),
  };

  const [data, total] = await Promise.all([
    prisma.shift.findMany({
      where,
      include: shiftDetail,
      orderBy: { [query.sortBy]: query.sortOrder } as Prisma.ShiftOrderByWithRelationInput,
      ...paginationArgs(query),
    }),
    prisma.shift.count({ where }),
  ]);

  return paginatedResponse(data, total, query);
}

export async function getShift(actor: AuthUser, id: string) {
  const shift = await findShiftForActor(actor, id);

  if (shift.status === 'OPEN') {
    return { ...shift, expectedCash: await computeExpectedCash(id) };
  }

  return shift;
}

export async function getCurrentShift(actor: AuthUser) {
  const shift = await prisma.shift.findFirst({
    where: { cashierId: actor.id, status: 'OPEN' },
    include: shiftDetail,
    orderBy: { openedAt: 'desc' },
  });

  if (!shift) {
    throw new AppError(404, 'No open shift found', 'NO_OPEN_SHIFT');
  }

  assertStoreAccess(actor, shift.storeId);

  return { ...shift, expectedCash: await computeExpectedCash(shift.id) };
}

export async function openShift(actor: AuthUser, input: OpenShiftInput, ipAddress?: string) {
  const register = await prisma.register.findUnique({
    where: { id: input.registerId },
    select: { id: true, storeId: true, isActive: true, name: true, code: true },
  });

  if (!register) {
    throw new AppError(400, 'Register does not exist', 'INVALID_REGISTER');
  }

  assertStoreAccess(actor, register.storeId);

  if (!register.isActive) {
    throw new AppError(400, 'Register is inactive', 'REGISTER_INACTIVE');
  }

  const existingOpen = await prisma.shift.findFirst({
    where: { registerId: register.id, status: 'OPEN' },
    select: { id: true },
  });

  if (existingOpen) {
    throw new AppError(409, 'Register already has an open shift', 'SHIFT_ALREADY_OPEN');
  }

  let shift;

  try {
    shift = await prisma.shift.create({
      data: {
        shiftNumber: generateDocumentNumber('SHIFT'),
        storeId: register.storeId,
        registerId: register.id,
        cashierId: actor.id,
        openingCash: input.openingCash,
        note: input.note,
      },
      include: shiftDetail,
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      throw new AppError(409, 'Register already has an open shift', 'SHIFT_ALREADY_OPEN');
    }
    throw error;
  }

  await recordAudit({
    actorId: actor.id,
    storeId: register.storeId,
    action: 'open',
    module: 'shifts',
    entityType: 'Shift',
    entityId: shift.id,
    details: { shiftNumber: shift.shiftNumber, register: register.code },
    ipAddress,
  });

  return { ...shift, expectedCash: await computeExpectedCash(shift.id) };
}

export async function closeShift(
  actor: AuthUser,
  id: string,
  input: CloseShiftInput,
  ipAddress?: string,
) {
  const shift = await findShiftForActor(actor, id);

  if (shift.status !== 'OPEN') {
    throw new AppError(409, 'Shift is already closed', 'INVALID_STATUS_TRANSITION');
  }

  if (shift.cashierId !== actor.id && !hasPermission(actor, 'shifts.manage')) {
    throw new AppError(403, 'You cannot close another cashier shift', 'FORBIDDEN');
  }

  const expectedCash = await computeExpectedCash(id);
  const cashDifference = input.actualCash.minus(expectedCash);

  const closed = await prisma.shift.updateMany({
    where: { id, status: 'OPEN' },
    data: {
      status: 'CLOSED',
      closedAt: new Date(),
      closedBy: actor.id,
      expectedCash,
      actualCash: input.actualCash,
      cashDifference,
      ...(input.note === undefined ? {} : { note: input.note }),
    },
  });

  if (closed.count === 0) {
    throw new AppError(409, 'Shift is already closed', 'INVALID_STATUS_TRANSITION');
  }

  await recordAudit({
    actorId: actor.id,
    storeId: shift.storeId,
    action: 'close',
    module: 'shifts',
    entityType: 'Shift',
    entityId: id,
    details: {
      shiftNumber: shift.shiftNumber,
      expectedCash: expectedCash.toString(),
      actualCash: input.actualCash.toString(),
      cashDifference: cashDifference.toString(),
    },
    ipAddress,
  });

  return findShiftForActor(actor, id);
}
