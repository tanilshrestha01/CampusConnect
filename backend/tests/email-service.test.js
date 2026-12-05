import assert from 'node:assert/strict';
import test from 'node:test';

test('Gmail API sends invitation email through HTTPS using an OAuth refresh token', async () => {
  const envKeys = [
    'GMAIL_CLIENT_ID',
    'GMAIL_CLIENT_SECRET',
    'GMAIL_REFRESH_TOKEN',
    'GMAIL_SENDER',
  ];
  const previousEnv = Object.fromEntries(envKeys.map((key) => [key, process.env[key]]));
  const previousFetch = globalThis.fetch;
  const requests = [];

  Object.assign(process.env, {
    GMAIL_CLIENT_ID: 'test-client-id',
    GMAIL_CLIENT_SECRET: 'test-client-secret',
    GMAIL_REFRESH_TOKEN: 'test-refresh-token',
    GMAIL_SENDER: 'sender@gmail.com',
  });

  globalThis.fetch = async (url, options) => {
    requests.push({ url, options });
    if (url === 'https://oauth2.googleapis.com/token') {
      return new Response(JSON.stringify({ access_token: 'test-access-token', expires_in: 3600 }), {
        status: 200,
      });
    }
    if (url === 'https://gmail.googleapis.com/gmail/v1/users/me/messages/send') {
      return new Response(JSON.stringify({ id: 'gmail_message_123' }), { status: 200 });
    }
    throw new Error(`Unexpected URL: ${url}`);
  };

  try {
    const { sendInvitationEmail } = await import('../services/emailService.js?gmail-api-test');
    const result = await sendInvitationEmail({
      to: 'recipient@example.test',
      name: 'Test Student',
      role: 'STUDENT',
      token: 'test-token',
    });

    assert.equal(requests.length, 2);
    assert.equal(requests[0].url, 'https://oauth2.googleapis.com/token');
    assert.equal(requests[1].url, 'https://gmail.googleapis.com/gmail/v1/users/me/messages/send');
    assert.equal(requests[1].options.headers.Authorization, 'Bearer test-access-token');

    const raw = JSON.parse(requests[1].options.body).raw;
    const mime = Buffer.from(raw, 'base64url').toString('utf8');
    assert.match(mime, /From: CampusConnect <sender@gmail.com>/);
    assert.match(mime, /To: recipient@example\.test/);
    const decodedParts = [...mime.matchAll(/Content-Transfer-Encoding: base64\r\n\r\n([A-Za-z0-9+/=\r\n]+)/g)]
      .map((match) => Buffer.from(match[1].replace(/\r\n/g, ''), 'base64').toString('utf8'));
    assert.ok(decodedParts.some((part) => part.includes('activate-account?token=test-token')));
    assert.equal(result.sent, true);
    assert.equal(result.emailConfigured, true);
    assert.equal(result.messageId, 'gmail_message_123');
  } finally {
    globalThis.fetch = previousFetch;
    for (const [key, value] of Object.entries(previousEnv)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
});
