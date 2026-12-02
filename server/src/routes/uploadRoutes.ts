import { Router, type Request, type Response, type NextFunction } from 'express';
import multer from 'multer';
import {
  isCloudinaryConfigured,
  uploadToCloudinary,
} from '../services/cloudinaryService.js';

const router: Router = Router();

const ALLOWED_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml'];
const MAX_SIZE_BYTES = 25 * 1024 * 1024; // 25MB

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_SIZE_BYTES },
  fileFilter: (_req, file, cb) => {
    if (ALLOWED_TYPES.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Invalid file type. Only PNG, JPG, WebP, and SVG are allowed.'));
    }
  },
});

// ─── POST /api/upload ─────────────────────────────────────────────────────────

router.post('/', (req: Request, res: Response, next: NextFunction) => {
  upload.single('image')(req, res, async (err: unknown) => {
    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        res.status(400).json({ success: false, error: 'File size exceeds 25MB limit' });
        return;
      }
      res.status(400).json({ success: false, error: err.message });
      return;
    }

    if (err instanceof Error) {
      res.status(400).json({ success: false, error: err.message });
      return;
    }

    try {
      if (!req.file) {
        res.status(400).json({ success: false, error: 'No image file provided' });
        return;
      }

      if (!isCloudinaryConfigured()) {
        res.status(500).json({
          success: false,
          error:
            'Cloudinary is not configured. Please provide CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET in server/.env',
        });
        return;
      }

      const url = await uploadToCloudinary(req.file.buffer, req.file.mimetype);
      res.json({ success: true, data: { url } });
    } catch (uploadError: unknown) {
      const errObj =
        typeof uploadError === 'object' && uploadError !== null
          ? (uploadError as Record<string, unknown>)
          : {};
      const msg =
        uploadError instanceof Error
          ? uploadError.message
          : typeof errObj.message === 'string'
            ? errObj.message
            : JSON.stringify(uploadError);

      console.error('[Upload Error]', msg, errObj);

      const isForbidden =
        errObj.http_code === 403 ||
        msg.includes('403') ||
        msg.includes('actions=["create"]') ||
        msg.includes('missing permissions');

      if (isForbidden) {
        res.status(403).json({
          success: false,
          error:
            'Cloudinary 403 Forbidden: The current API key in server/.env lacks upload permissions (actions=["create"]). In Cloudinary Console, go to Settings -> API Keys (or Access Keys) and use an API key with Upload/Admin permissions.',
        });
        return;
      }

      res.status(500).json({
        success: false,
        error: `Cloudinary upload failed: ${msg}`,
      });
    }
  });
});

export default router;
