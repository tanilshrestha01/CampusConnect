export function validationError(message) {
  const err = new Error(message);
  err.statusCode = 400;
  err.code = 'VALIDATION_ERROR';
  return err;
}

export function isValidEmail(email) {
  return typeof email === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

export function requireNonEmptyString(value, fieldName, { min = 1, max = 5000 } = {}) {
  if (typeof value !== 'string') {
    throw validationError(`${fieldName} must be a valid text string.`);
  }
  const trimmed = value.trim();
  if (trimmed.length < min) {
    throw validationError(`${fieldName} is required.`);
  }
  if (trimmed.length > max) {
    throw validationError(`${fieldName} must not exceed ${max} characters.`);
  }
  return trimmed;
}

export function optionalString(value, { max = 5000 } = {}) {
  if (value === undefined || value === null || value === '') return null;
  if (typeof value !== 'string') throw validationError('Invalid optional string value.');
  const trimmed = value.trim();
  return trimmed.slice(0, max) || null;
}

export function sanitizeHttpUrl(url, fieldName = 'URL') {
  if (!url) return null;
  if (typeof url !== 'string') throw validationError(`${fieldName} must be a string.`);
  const trimmed = url.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (!['http:', 'https:'].includes(parsed.protocol)) {
      throw validationError(`${fieldName} must use http or https protocol.`);
    }
    return parsed.toString();
  } catch {
    throw validationError(`${fieldName} must be a valid http or https URL.`);
  }
}

export function requireEnum(value, allowed, fieldName) {
  if (!allowed.includes(value)) {
    throw validationError(`Invalid ${fieldName}. Allowed values: ${allowed.join(', ')}.`);
  }
  return value;
}

export function sanitizeUserForResponse(user) {
  if (!user) return null;
  const { passwordHash: _ignored, ...safeUser } = user;
  if (Array.isArray(safeUser.permissions)) {
    safeUser.permissions = safeUser.permissions.map((p) =>
      typeof p === 'string' ? p : p.permission?.code || p.code
    );
  }
  return safeUser;
}
