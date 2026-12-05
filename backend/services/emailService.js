import nodemailer from 'nodemailer';
import { env } from '../config/env.js';

let cachedTransporter = null;

export function isSmtpConfigured() {
  return Boolean(
    env.smtp.user &&
      env.smtp.password &&
      !env.smtp.user.includes('YOUR_EMAIL') &&
      !env.smtp.password.includes('YOUR_GOOGLE_APP_PASSWORD')
  );
}

export function isResendConfigured() {
  return Boolean(env.resend.apiKey && env.resend.from);
}

export function isEmailConfigured() {
  return isResendConfigured() || isSmtpConfigured();
}

function getTransporter() {
  if (!isSmtpConfigured()) return null;
  if (!cachedTransporter) {
    cachedTransporter = nodemailer.createTransport({
      host: env.smtp.host,
      port: env.smtp.port,
      secure: env.smtp.port === 465,
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 15_000,
      auth: {
        user: env.smtp.user,
        pass: env.smtp.password,
      },
    });
  }
  return cachedTransporter;
}

async function sendWithResend({ to, subject, html, text }) {
  if (!env.resend.apiKey || !env.resend.from) {
    throw new Error('Set both RESEND_API_KEY and RESEND_FROM to use Resend.');
  }

  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    signal: AbortSignal.timeout(10_000),
    headers: {
      Authorization: `Bearer ${env.resend.apiKey}`,
      'Content-Type': 'application/json',
      'User-Agent': 'CampusConnect/1.0',
    },
    body: JSON.stringify({
      from: env.resend.from,
      to: [to],
      subject,
      html,
      text,
    }),
  });

  const responseText = await response.text();
  let result = {};
  if (responseText) {
    try {
      result = JSON.parse(responseText);
    } catch {
      result = {};
    }
  }

  if (!response.ok) {
    throw new Error(
      `Resend API request failed (${response.status}): ${result.message || response.statusText}`
    );
  }

  return { sent: true, emailConfigured: true, smtpConfigured: false, messageId: result.id };
}

async function sendMail({ to, subject, html, text }) {
  if (env.resend.apiKey || env.resend.from) {
    return sendWithResend({ to, subject, html, text });
  }

  const transporter = getTransporter();
  if (!transporter) {
    if (env.nodeEnv !== 'test') {
      console.info(`[CampusConnect Email] No email provider configured. Email "${subject}" to ${to} skipped.`);
    }
    return { sent: false, emailConfigured: false, smtpConfigured: false };
  }

  const info = await transporter.sendMail({
    from: `CampusConnect <${env.smtp.from}>`,
    to,
    subject,
    text,
    html,
  });

  return { sent: true, emailConfigured: true, smtpConfigured: true, messageId: info.messageId };
}

export async function sendInvitationEmail({ to, name, role, token }) {
  const baseUrl = env.frontendOrigin.replace(/\/+$/, '');
  const activationLink = `${baseUrl}/activate-account?token=${encodeURIComponent(token)}`;
  const roleLabel = role === 'STAFF' ? 'Teacher / Staff' : 'Student';

  return sendMail({
    to,
    subject: 'Activate Your CampusConnect Account',
    text: `Hello ${name},\n\nAn administrator has created a ${roleLabel} account for you on CampusConnect.\n\nActivate your account and set your password using this link (valid for 48 hours):\n${activationLink}\n\nIf you did not expect this invitation, please ignore this email.`,
    html: `
      <div style="font-family: 'DM Sans', Arial, sans-serif; max-width: 560px; margin: 0 auto; padding: 28px; color: #111827; background: #ffffff; border: 1px solid #E2E8F0; border-radius: 12px;">
        <h2 style="margin: 0 0 12px; color: #111827; font-size: 20px;">Welcome to CampusConnect</h2>
        <p style="margin: 0 0 16px; color: #475569; line-height: 1.6;">
          Hello <strong>${escapeHtml(name)}</strong>, an administrator has provisioned your <strong>${escapeHtml(roleLabel)}</strong> account on CampusConnect.
        </p>
        <p style="margin: 0 0 24px; color: #475569; line-height: 1.6;">
          Click the button below to set your password and activate your account. This invitation expires in 48 hours and can only be used once.
        </p>
        <a href="${activationLink}" style="display: inline-block; background: #2563EB; color: #ffffff; text-decoration: none; padding: 12px 22px; border-radius: 8px; font-weight: 600; font-size: 14px;">
          Activate Account
        </a>
        <p style="margin: 24px 0 0; color: #64748B; font-size: 12px; word-break: break-all;">
          Or copy this link: ${activationLink}
        </p>
      </div>
    `,
  });
}

export async function sendAdminPasswordVerificationCode({ to, name, code }) {
  return sendMail({
    to,
    subject: 'CampusConnect Administrator Password Verification Code',
    text: `Hello ${name},\n\nYour single-use verification code to change your administrator password is: ${code}\n\nThis code expires in 10 minutes. Do not share this code with anyone.`,
    html: `
      <div style="font-family: 'DM Sans', Arial, sans-serif; max-width: 560px; margin: 0 auto; padding: 28px; color: #111827; background: #ffffff; border: 1px solid #E2E8F0; border-radius: 12px;">
        <h2 style="margin: 0 0 12px; color: #111827; font-size: 20px;">Administrator Security Verification</h2>
        <p style="margin: 0 0 16px; color: #475569; line-height: 1.6;">
          Hello <strong>${escapeHtml(name)}</strong>, use the single-use verification code below to complete your administrator password change.
        </p>
        <div style="margin: 20px 0; padding: 16px 20px; background: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 8px; font-family: monospace; font-size: 28px; font-weight: 700; letter-spacing: 6px; text-align: center; color: #111827;">
          ${escapeHtml(code)}
        </div>
        <p style="margin: 0; color: #64748B; font-size: 13px;">
          This code expires in 10 minutes and allows up to 5 attempts. If you did not request a password change, secure your account immediately.
        </p>
      </div>
    `,
  });
}

export async function sendPasswordResetEmail({ to, name, token }) {
  const baseUrl = env.frontendOrigin.replace(/\/+$/, '');
  const resetLink = `${baseUrl}/reset-password?token=${encodeURIComponent(token)}`;

  return sendMail({
    to,
    subject: 'Reset Your CampusConnect Password',
    text: `Hello ${name},\n\nUse this single-use link to reset your password (expires in 30 minutes):\n${resetLink}\n\nIf you did not request this, you can safely ignore this message.`,
    html: `
      <div style="font-family: 'DM Sans', Arial, sans-serif; max-width: 560px; margin: 0 auto; padding: 28px; color: #111827; background: #ffffff; border: 1px solid #E2E8F0; border-radius: 12px;">
        <h2 style="margin: 0 0 12px; color: #111827; font-size: 20px;">Password Reset Request</h2>
        <p style="margin: 0 0 16px; color: #475569; line-height: 1.6;">
          Hello <strong>${escapeHtml(name)}</strong>, click the button below to choose a new password for your CampusConnect account.
        </p>
        <a href="${resetLink}" style="display: inline-block; background: #2563EB; color: #ffffff; text-decoration: none; padding: 12px 22px; border-radius: 8px; font-weight: 600; font-size: 14px;">
          Reset Password
        </a>
        <p style="margin: 24px 0 0; color: #64748B; font-size: 12px; word-break: break-all;">
          This link expires in 30 minutes: ${resetLink}
        </p>
      </div>
    `,
  });
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
