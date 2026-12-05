import { PrismaClient } from '@prisma/client';
import { env } from '../config/env.js';

let prismaInstance = null;

export function isDatabaseConfigured() {
  return Boolean(env.databaseUrl && env.databaseUrl.trim() && !env.databaseUrl.includes('YOUR_EXISTING_NEON_DATABASE_URL'));
}

export function getPrisma() {
  if (!isDatabaseConfigured()) {
    return null;
  }
  if (!prismaInstance) {
    prismaInstance = new PrismaClient({
      log: env.nodeEnv === 'development' ? ['error', 'warn'] : ['error'],
    });
  }
  return prismaInstance;
}

export const prisma = new Proxy(
  {},
  {
    get(_target, prop) {
      const client = getPrisma();
      if (!client) {
        const err = new Error(
          'Neon PostgreSQL database is not configured. Set DATABASE_URL in environment secrets.'
        );
        err.statusCode = 503;
        err.code = 'DATABASE_NOT_CONFIGURED';
        throw err;
      }
      const val = client[prop];
      return typeof val === 'function' ? val.bind(client) : val;
    },
  }
);

export const STAFF_PERMISSIONS = [
  { code: 'manage_announcements', label: 'Manage Announcements', description: 'Publish, pin, edit, and remove campus notices' },
  { code: 'manage_events', label: 'Manage Events', description: 'Create campus events and mark attendee check-ins' },
  { code: 'manage_resources', label: 'Manage Academic Resources', description: 'Approve, curate, and remove uploaded study materials' },
  { code: 'review_feedback', label: 'Review Student Feedback', description: 'Respond to and update status on student submissions' },
  { code: 'manage_opportunities', label: 'Manage Opportunities', description: 'Post scholarships, internships, and competitions' },
  { code: 'moderate_community', label: 'Moderate Community & Reports', description: 'Review flagged posts, comments, marketplace, and lost & found items' },
];

export async function ensureSeedMetadata(client) {
  if (!client) return;
  await client.systemConfig.upsert({
    where: { id: 'singleton' },
    update: {},
    create: { id: 'singleton' },
  });

  for (const roleName of ['ADMIN', 'STAFF', 'STUDENT']) {
    await client.role.upsert({
      where: { name: roleName },
      update: {},
      create: {
        name: roleName,
        description: `${roleName} role`,
      },
    });
  }

  for (const perm of STAFF_PERMISSIONS) {
    await client.permission.upsert({
      where: { code: perm.code },
      update: { label: perm.label, description: perm.description },
      create: perm,
    });
  }
}
