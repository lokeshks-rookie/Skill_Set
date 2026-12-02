/**
 * Client-side smart image compression.
 * Automatically scales down massive images (e.g. 4K/8K photos or huge screenshots)
 * to a crisp, high-DPI display resolution (up to 1600px) and converts to WebP/JPEG,
 * preserving transparent channels and visual clarity while drastically reducing file size.
 */

export interface CompressionOptions {
  maxDimension?: number;
  quality?: number;
}

export async function compressImage(
  file: File,
  options: CompressionOptions = {}
): Promise<File> {
  const { maxDimension = 1600, quality = 0.88 } = options;

  // Don't compress SVGs - they are vector graphics
  if (file.type === 'image/svg+xml' || file.name.endsWith('.svg')) {
    return file;
  }

  // Only compress recognized raster formats
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
    return file;
  }

  return new Promise((resolve) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();

    img.onload = () => {
      URL.revokeObjectURL(objectUrl);

      let width = img.naturalWidth || img.width;
      let height = img.naturalHeight || img.height;

      // If dimensions are within bounds and file is already under 500KB, keep as is
      if (width <= maxDimension && height <= maxDimension && file.size < 500 * 1024) {
        resolve(file);
        return;
      }

      // Proportional downscale if exceeding maxDimension
      if (width > maxDimension || height > maxDimension) {
        if (width > height) {
          height = Math.round((height * maxDimension) / width);
          width = maxDimension;
        } else {
          width = Math.round((width * maxDimension) / height);
          height = maxDimension;
        }
      }

      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;

      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(file);
        return;
      }

      // Use high quality image interpolation
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, 0, 0, width, height);

      // Output as webp if supported, as it retains transparency and has superior compression
      const outputType = file.type === 'image/png' ? 'image/webp' : file.type;

      canvas.toBlob(
        (blob) => {
          if (!blob) {
            resolve(file);
            return;
          }

          // If compression made it larger for any odd reason, keep original
          if (blob.size >= file.size && width === (img.naturalWidth || img.width)) {
            resolve(file);
            return;
          }

          const newFileName = file.name.replace(/\.[^.]+$/, outputType === 'image/webp' ? '.webp' : '');
          const compressedFile = new File([blob], newFileName || file.name, {
            type: outputType,
            lastModified: Date.now(),
          });

          resolve(compressedFile);
        },
        outputType,
        quality
      );
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      // Fallback to original file on error
      resolve(file);
    };

    img.src = objectUrl;
  });
}
