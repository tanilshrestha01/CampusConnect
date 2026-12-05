import { env } from '../config/env.js';
import { getPrisma, isDatabaseConfigured, prisma } from '../database/prisma.js';
import { isCloudinaryConfigured } from '../services/cloudinaryService.js';
import { isEmailConfigured, isSmtpConfigured } from '../services/emailService.js';
import { isValidEmail, requireNonEmptyString, validationError } from '../validators/schemas.js';

export async function getHealth(req, res) {
  const dbConfigured = isDatabaseConfigured();
  let dbConnected = false;
  let setupRequired = false;

  if (dbConfigured) {
    try {
      const client = getPrisma();
      await client.$queryRaw`SELECT 1`;
      dbConnected = true;
      const adminCount = await client.user.count({ where: { role: 'ADMIN' } });
      const config = await client.systemConfig.findUnique({ where: { id: 'singleton' } });
      setupRequired = adminCount === 0 && !config?.initialAdminClaimed;
    } catch {
      dbConnected = false;
    }
  }

  res.json({
    success: true,
    data: {
      service: 'CampusConnect Native HTTP API',
      version: 'v1',
      environment: env.nodeEnv,
      databaseConfigured: dbConfigured,
      databaseConnected: dbConnected,
      setupRequired,
      emailConfigured: isEmailConfigured(),
      smtpConfigured: isSmtpConfigured(),
      cloudinaryConfigured: isCloudinaryConfigured(),
      timestamp: new Date().toISOString(),
    },
  });
}

export async function submitContactMessage(req, res) {
  const name = requireNonEmptyString(req.body.name, 'Name', { min: 2, max: 120 });
  const email = requireNonEmptyString(req.body.email, 'Email', { min: 5, max: 180 }).toLowerCase();
  if (!isValidEmail(email)) {
    throw validationError('Please provide a valid email address.');
  }
  const subject = requireNonEmptyString(req.body.subject, 'Subject', { min: 2, max: 200 });
  const message = requireNonEmptyString(req.body.message, 'Message', { min: 10, max: 4000 });

  const config = await prisma.systemConfig.findUnique({ where: { id: 'singleton' } });
  if (config && config.allowContactForm === false) {
    return res.status(403).json({
      success: false,
      error: {
        code: 'CONTACT_DISABLED',
        message: 'Public contact submissions are currently disabled by the campus administrator.',
      },
    });
  }

  const created = await prisma.contactMessage.create({
    data: { name, email, subject, message },
  });

  res.status(201).json({
    success: true,
    data: {
      id: created.id,
      message: 'Thank you for contacting CampusConnect. Our campus team will review your inquiry shortly.',
    },
  });
}
