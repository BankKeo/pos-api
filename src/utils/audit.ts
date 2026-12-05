import { logger } from '../config/logger.js';
import { prisma } from '../config/prisma.js';
import type { Prisma } from '../generated/prisma/client.js';

export interface AuditEntry {
  actorId?: string;
  storeId?: string;
  action: string;
  module: string;
  entityType?: string;
  entityId?: string;
  details?: Prisma.InputJsonValue;
  ipAddress?: string;
}

/**
 * Audit logging must never break the business operation that triggered it.
 */
export async function recordAudit(entry: AuditEntry): Promise<void> {
  try {
    await prisma.auditLog.create({
      data: {
        userId: entry.actorId,
        storeId: entry.storeId,
        action: entry.action,
        module: entry.module,
        entityType: entry.entityType,
        entityId: entry.entityId,
        details: entry.details,
        ipAddress: entry.ipAddress,
      },
    });
  } catch (error) {
    logger.warn({ err: error, audit: entry }, 'Failed to record audit log');
  }
}
