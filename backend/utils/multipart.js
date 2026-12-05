const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB

export const ALLOWED_IMAGE_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
]);

export const ALLOWED_DOCUMENT_TYPES = new Set([
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'text/plain',
]);

export function sanitizeFilename(name) {
  return String(name || 'upload')
    .replace(/[^a-zA-Z0-9._-]/g, '_')
    .slice(0, 120);
}

export async function parseMultipartRequest(req, maxBytes = MAX_UPLOAD_BYTES) {
  const contentType = req.headers['content-type'] || '';
  const match = contentType.match(/boundary=(?:"([^"]+)"|([^;\s]+))/i);
  if (!match) {
    const err = new Error('Missing multipart boundary in Content-Type header.');
    err.statusCode = 400;
    throw err;
  }
  const boundary = match[1] || match[2];
  const boundaryBuf = Buffer.from(`--${boundary}`);

  const chunks = [];
  let total = 0;

  for await (const chunk of req) {
    total += chunk.length;
    if (total > maxBytes) {
      const err = new Error('Uploaded payload exceeds the 10 MB limit.');
      err.statusCode = 413;
      throw err;
    }
    chunks.push(chunk);
  }

  const body = Buffer.concat(chunks);
  const fields = {};
  const files = [];

  let start = body.indexOf(boundaryBuf);
  if (start === -1) {
    return { fields, files };
  }

  while (start !== -1) {
    const partStart = start + boundaryBuf.length;
    // End of multipart stream "--"
    if (body[partStart] === 45 && body[partStart + 1] === 45) break;

    // Skip CRLF after boundary
    const headerStart = body[partStart] === 13 && body[partStart + 1] === 10 ? partStart + 2 : partStart;
    const nextBoundary = body.indexOf(boundaryBuf, headerStart);
    if (nextBoundary === -1) break;

    const headerEnd = body.indexOf(Buffer.from('\r\n\r\n'), headerStart);
    if (headerEnd === -1 || headerEnd > nextBoundary) {
      start = nextBoundary;
      continue;
    }

    const rawHeaders = body.subarray(headerStart, headerEnd).toString('utf8');
    // Strip trailing CRLF before next boundary
    let contentEnd = nextBoundary;
    if (body[contentEnd - 2] === 13 && body[contentEnd - 1] === 10) {
      contentEnd -= 2;
    }
    const content = body.subarray(headerEnd + 4, contentEnd);

    const nameMatch = rawHeaders.match(/name="([^"]+)"/i);
    const filenameMatch = rawHeaders.match(/filename="([^"]*)"/i);
    const typeMatch = rawHeaders.match(/Content-Type:\s*([^\r\n]+)/i);

    const fieldName = nameMatch ? nameMatch[1] : 'file';

    if (filenameMatch && filenameMatch[1]) {
      files.push({
        fieldName,
        originalName: sanitizeFilename(filenameMatch[1]),
        mimeType: typeMatch ? typeMatch[1].trim().toLowerCase() : 'application/octet-stream',
        sizeBytes: content.length,
        buffer: content,
      });
    } else {
      fields[fieldName] = content.toString('utf8');
    }

    start = nextBoundary;
  }

  return { fields, files };
}
