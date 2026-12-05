import nodemailer from 'nodemailer';
import { randomBytes } from 'node:crypto';
import { env } from '../config/env.js';

let cachedTransporter = null;
let cachedGmailAccessToken = null;
let gmailAccessTokenExpiresAt = 0;
let gmailAccessTokenPromise = null;

export function isSmtpConfigured() {
  return Boolean(
    env.smtp.user &&
      env.smtp.password &&
      !env.smtp.user.includes('YOUR_EMAIL') &&
      !env.smtp.password.includes('YOUR_GOOGLE_APP_PASSWORD')
  );
}

function hasGmailApiConfig() {
  return Boolean(
    env.gmail.clientId ||
      env.gmail.clientSecret ||
      env.gmail.refreshToken ||
      env.gmail.sender
  );
}

export function isGmailApiConfigured() {
  return Boolean(
    env.gmail.clientId &&
      env.gmail.clientSecret &&
      env.gmail.refreshToken &&
      env.gmail.sender
  );
}

export function isEmailConfigured() {
  if (hasGmailApiConfig()) return isGmailApiConfigured();
  return isSmtpConfigured();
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

async function getGmailAccessToken() {
  if (cachedGmailAccessToken && Date.now() < gmailAccessTokenExpiresAt - 60_000) {
    return cachedGmailAccessToken;
  }

  if (!isGmailApiConfigured()) {
    throw new Error(
      'Gmail API configuration is incomplete. Set GMAIL_CLIENT_ID, GMAIL_CLIENT_SECRET, GMAIL_REFRESH_TOKEN, and GMAIL_SENDER.'
    );
  }

  if (!gmailAccessTokenPromise) {
    gmailAccessTokenPromise = (async () => {
      const response = await fetch('https://oauth2.googleapis.com/token', {
        method: 'POST',
        signal: AbortSignal.timeout(10_000),
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          client_id: env.gmail.clientId,
          client_secret: env.gmail.clientSecret,
          refresh_token: env.gmail.refreshToken,
          grant_type: 'refresh_token',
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

      if (!response.ok || !result.access_token) {
        throw new Error(
          `Google OAuth token refresh failed (${response.status}): ${result.error_description || result.error || response.statusText}`
        );
      }

      cachedGmailAccessToken = result.access_token;
      gmailAccessTokenExpiresAt = Date.now() + Number(result.expires_in || 3600) * 1000;
      return cachedGmailAccessToken;
    })().finally(() => {
      gmailAccessTokenPromise = null;
    });
  }

  return gmailAccessTokenPromise;
}

function encodeMimeBody(value) {
  const lines = Buffer.from(value, 'utf8').toString('base64').match(/.{1,76}/g);
  return lines ? lines.join('\r\n') : '';
}

async function sendWithGmailApi({ to, subject, html, text }) {
  if (!isGmailApiConfigured()) {
    throw new Error(
      'Gmail API configuration is incomplete. Set GMAIL_CLIENT_ID, GMAIL_CLIENT_SECRET, GMAIL_REFRESH_TOKEN, and GMAIL_SENDER.'
    );
  }
  if (/[\r\n]/.test(to) || /[\r\n]/.test(env.gmail.sender)) {
    throw new Error('Email sender and recipient must not contain line breaks.');
  }

  const boundary = `campusconnect_${randomBytes(12).toString('hex')}`;
  const encodedSubject = Buffer.from(subject, 'utf8').toString('base64');
  const mimeMessage = [
    `From: CampusConnect <${env.gmail.sender}>`,
    `To: ${to}`,
    `Subject: =?UTF-8?B?${encodedSubject}?=`,
    'MIME-Version: 1.0',
    `Content-Type: multipart/alternative; boundary="${boundary}"`,
    '',
    `--${boundary}`,
    'Content-Type: text/plain; charset=UTF-8',
    'Content-Transfer-Encoding: base64',
    '',
    encodeMimeBody(text),
    `--${boundary}`,
    'Content-Type: text/html; charset=UTF-8',
    'Content-Transfer-Encoding: base64',
    '',
    encodeMimeBody(html),
    `--${boundary}--`,
    '',
  ].join('\r\n');

  const accessToken = await getGmailAccessToken();
  const response = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
    method: 'POST',
    signal: AbortSignal.timeout(10_000),
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ raw: Buffer.from(mimeMessage, 'utf8').toString('base64url') }),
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
      `Gmail API send failed (${response.status}): ${result.error?.message || response.statusText}`
    );
  }

  return { sent: true, emailConfigured: true, smtpConfigured: false, messageId: result.id };
}

async function sendMail({ to, subject, html, text }) {
  if (hasGmailApiConfig()) {
    return sendWithGmailApi({ to, subject, html, text });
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
