import { PrismaPg } from '@prisma/adapter-pg';
import dotenv from 'dotenv';

import { PrismaClient } from '../src/generated/prisma/client.js';
import { hashPassword } from '../src/utils/password.js';

dotenv.config({ quiet: true });

const email = (process.env.SEED_ADMIN_EMAIL ?? 'admin@coffee-pos.local').trim().toLowerCase();
const password = process.env.SEED_ADMIN_PASSWORD;
const name = process.env.SEED_ADMIN_NAME?.trim() || 'Store Admin';
const databaseUrl = process.env.DATABASE_URL;

if (!password || password.length < 12) {
  console.error(
    'SEED_ADMIN_PASSWORD must be set to at least 12 characters. Copy .env.example to .env and update it.',
  );
  process.exit(1);
}

if (!databaseUrl) {
  console.error('DATABASE_URL must be set before seeding the database.');
  process.exit(1);
}

const seedPassword: string = password;
const adapter = new PrismaPg({ connectionString: databaseUrl });
const prisma = new PrismaClient({ adapter });

async function main(): Promise<void> {
  const passwordHash = await hashPassword(seedPassword);

  const admin = await prisma.user.upsert({
    where: { email },
    update: { name, passwordHash, role: 'ADMIN', isActive: true },
    create: { email, name, passwordHash, role: 'ADMIN' },
    select: { id: true, email: true },
  });

  console.log(`Admin user ready: ${admin.email} (${admin.id})`);
}

main()
  .catch((error: unknown) => {
    console.error('Database seed failed:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
