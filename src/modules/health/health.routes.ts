import { Router } from 'express';

import { logger } from '../../config/logger.js';
import { prisma } from '../../config/prisma.js';

export const healthRouter = Router();

healthRouter.get('/health', (_req, res) => {
  res.status(200).json({
    status: 'ok',
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
  });
});

healthRouter.get('/ready', async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;

    res.status(200).json({
      status: 'ready',
      database: 'up',
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    logger.warn({ err: error }, 'Readiness check failed');

    res.status(503).json({
      status: 'unavailable',
      database: 'down',
      timestamp: new Date().toISOString(),
    });
  }
});
