import { execFileSync } from 'node:child_process';

import { PrismaPg } from '@prisma/adapter-pg';

import { PrismaClient } from '../../src/generated/prisma/client.js';

const TEST_DATABASE_URL =
  process.env.TEST_DATABASE_URL ??
  'postgresql://postgres:postgres@localhost:5432/coffee_pos_test?schema=public';

export default async function setup(): Promise<void> {
  if (process.env.RUN_DB_TESTS !== '1') {
    return;
  }

  const url = new URL(TEST_DATABASE_URL);
  const databaseName = url.pathname.replace(/^\//, '');

  const adminUrl = new URL(TEST_DATABASE_URL);
  adminUrl.pathname = '/postgres';

  const admin = new PrismaClient({
    adapter: new PrismaPg({ connectionString: adminUrl.toString() }),
  });

  const quotedName = `"${databaseName.replace(/"/g, '""')}"`;

  try {
    await admin.$executeRawUnsafe(`DROP DATABASE IF EXISTS ${quotedName} WITH (FORCE)`);
    await admin.$executeRawUnsafe(`CREATE DATABASE ${quotedName}`);
  } finally {
    await admin.$disconnect();
  }

  const env = {
    ...process.env,
    DATABASE_URL: TEST_DATABASE_URL,
    NODE_ENV: 'test',
    SEED_ADMIN_EMAIL: 'admin@test.local',
    SEED_ADMIN_USERNAME: 'testadmin',
    SEED_ADMIN_PASSWORD: 'TestAdmin-2026!',
    SEED_ADMIN_NAME: 'Test Admin',
    SEED_STORE_CODE: 'TESTMAIN',
    SEED_STORE_NAME: 'Test Main Store',
  };

  execFileSync('npx', ['prisma', 'migrate', 'deploy'], {
    cwd: process.cwd(),
    env,
    stdio: 'inherit',
  });

  execFileSync('npx', ['tsx', 'prisma/seed.ts'], {
    cwd: process.cwd(),
    env,
    stdio: 'inherit',
  });
}
