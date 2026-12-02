import { v2 as cloudinary } from 'cloudinary';

export function isCloudinaryConfigured(): boolean {
  return Boolean(
    process.env.CLOUDINARY_CLOUD_NAME &&
      process.env.CLOUDINARY_API_KEY &&
      process.env.CLOUDINARY_API_SECRET
  );
}

function configureCloudinary(): void {
  if (!isCloudinaryConfigured()) {
    throw new Error(
      'Cloudinary environment variables (CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET) are not configured.'
    );
  }

  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
    secure: true,
  });
}

/**
 * Uploads an image buffer to Cloudinary using base64 data URI (binary string)
 * and returns the secure Cloudinary URL.
 */
export async function uploadToCloudinary(
  buffer: Buffer,
  mimeType: string = 'image/webp'
): Promise<string> {
  configureCloudinary();

  const base64Data = `data:${mimeType};base64,${buffer.toString('base64')}`;

  const result = await cloudinary.uploader.upload(base64Data, {
    resource_type: 'image',
    folder: 'skillset',
  });

  return result.secure_url;
}

/**
 * Deletes an image from Cloudinary by its public URL.
 */
export async function deleteImageByUrl(url: string): Promise<void> {
  if (!url || !url.includes('cloudinary') || !isCloudinaryConfigured()) return;

  try {
    configureCloudinary();

    const urlParts = url.split('/');
    const uploadIndex = urlParts.indexOf('upload');
    if (uploadIndex === -1) return;

    const afterUpload = urlParts.slice(uploadIndex + 1);
    const startIdx = afterUpload[0]?.startsWith('v') && /^v\d+$/.test(afterUpload[0]) ? 1 : 0;
    const publicId = afterUpload
      .slice(startIdx)
      .join('/')
      .replace(/\.[^.]+$/, '');

    await cloudinary.uploader.destroy(publicId);
  } catch (err) {
    console.warn('[Cloudinary] Failed to delete image:', err);
  }
}
