import { Router } from 'express';
import { qrGenerateSchema } from '../../shared/validation.ts';
import {
  generatePublicQrController,
  validateLogoUploadController,
} from '../controllers/public.controller.ts';
import { publicRateLimiter, validateBody } from '../middleware/security.middleware.ts';
import { uploadLogoMiddleware } from '../middleware/upload.middleware.ts';

const router = Router();

router.post(
  '/generate-qr',
  publicRateLimiter,
  validateBody(qrGenerateSchema),
  generatePublicQrController
);

router.post(
  '/validate-logo',
  publicRateLimiter,
  uploadLogoMiddleware,
  validateLogoUploadController
);

export default router;
