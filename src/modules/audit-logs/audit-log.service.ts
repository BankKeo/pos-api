import { prisma } from '../../config/prisma.js';
import type { Prisma } from '../../generated/prisma/client.js';
import type { AuthUser } from '../../types/auth.js';
import { hasAllStoreAccess } from '../../utils/access.js';
import { paginatedResponse, paginationArgs } from '../../utils/pagination.js';
import type { AuditLogListQuery } from './audit-log.schemas.js';

export async function listAuditLogs(actor: AuthUser, query: AuditLogListQuery) {
  const conditions: Prisma.AuditLogWhereInput[] = [];

  if (!hasAllStoreAccess(actor)) {
    conditions.push({
      OR: [{ storeId: { in: actor.storeIds } }, { userId: actor.id }],
    });
  }

  const where: Prisma.AuditLogWhereInput = {
    ...(query.module ? { module: query.module } : {}),
    ...(query.action ? { action: query.action } : {}),
    ...(query.userId ? { userId: query.userId } : {}),
    ...(query.storeId ? { storeId: query.storeId } : {}),
    ...(query.createdFrom || query.createdTo
      ? {
          createdAt: {
            ...(query.createdFrom ? { gte: query.createdFrom } : {}),
            ...(query.createdTo ? { lte: query.createdTo } : {}),
          },
        }
      : {}),
    ...(conditions.length > 0 ? { AND: conditions } : {}),
  };

  const [data, total] = await Promise.all([
    prisma.auditLog.findMany({
      where,
      include: {
        user: { select: { id: true, name: true, username: true } },
        store: { select: { id: true, name: true, code: true } },
      },
      orderBy: { createdAt: 'desc' },
      ...paginationArgs(query),
    }),
    prisma.auditLog.count({ where }),
  ]);

  return paginatedResponse(data, total, query);
}
