import { v2 as cloudinary } from 'cloudinary';
import { env } from '../config/env.js';
import { prisma } from '../database/prisma.js';
import { ALLOWED_DOCUMENT_TYPES, ALLOWED_IMAGE_TYPES } from '../utils/multipart.js';

export function isCloudinaryConfigured() {
  return Boolean(
    env.cloudinary.cloudName &&
      env.cloudinary.apiKey &&
      env.cloudinary.apiSecret &&
      !env.cloudinary.cloudName.includes('YOUR_CLOUD_NAME')
  );
}

function configureCloudinary() {
  cloudinary.config({
    cloud_name: env.cloudinary.cloudName,
    api_key: env.cloudinary.apiKey,
    api_secret: env.cloudinary.apiSecret,
    secure: true,
  });
}

export async function uploadFileToCloudinary(file, { folder = 'campusconnect', kind = 'any', uploadedById = null } = {}) {
  if (!file || !file.buffer || file.sizeBytes === 0) {
    const err = new Error('No file provided for upload.');
    err.statusCode = 400;
    throw err;
  }

  const isImage = ALLOWED_IMAGE_TYPES.has(file.mimeType);
  const isDoc = ALLOWED_DOCUMENT_TYPES.has(file.mimeType);

  if (kind === 'image' && !isImage) {
    const err = new Error('Only JPEG, PNG, WebP, or GIF images are permitted.');
    err.statusCode = 400;
    throw err;
  }

  if (kind === 'document' && !isDoc) {
    const err = new Error('Only PDF, Word, PowerPoint, or plain text documents are permitted.');
    err.statusCode = 400;
    throw err;
  }

  if (!isImage && !isDoc) {
    const err = new Error('Unsupported file type.');
    err.statusCode = 400;
    throw err;
  }

  if (!isCloudinaryConfigured()) {
    const err = new Error(
      'Cloudinary credentials are not configured. Set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET.'
    );
    err.statusCode = 503;
    err.code = 'CLOUDINARY_NOT_CONFIGURED';
    throw err;
  }

  configureCloudinary();

  const resourceType = isImage ? 'image' : 'raw';
  const result = await new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder,
        resource_type: resourceType,
        use_filename: true,
        unique_filename: true,
      },
      (error, uploadResult) => {
        if (error) return reject(error);
        resolve(uploadResult);
      }
    );
    stream.end(file.buffer);
  });

  const metadata = await prisma.fileMetadata.create({
    data: {
      publicId: result.public_id,
      url: result.secure_url,
      originalName: file.originalName,
      mimeType: file.mimeType,
      sizeBytes: file.sizeBytes,
      resourceType,
      uploadedById,
    },
  });

  return metadata;
}
