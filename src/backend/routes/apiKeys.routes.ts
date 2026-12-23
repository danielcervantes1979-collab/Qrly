import { Router } from 'express';
import {
  createApiKeySchema,
  qrGenerateSchema,
  toggleApiKeySchema,
} from '../../shared/validation.ts';
import {
  createApiKeyController,
  generateApiQrController,
  listApiKeysController,
  toggleApiKeyController,
} from '../controllers/apiKeys.controller.ts';
import { requireApiKey, requireAuth } from '../middleware/auth.middleware.ts';
import { privateRateLimiter, validateBody } from '../middleware/security.middleware.ts';

const router = Router();

// Gestión de claves API por usuario autenticado (JWT)
router.get('/api-keys', requireAuth, privateRateLimiter, listApiKeysController);
router.post(
  '/api-keys',
  requireAuth,
  privateRateLimiter,
  validateBody(createApiKeySchema),
  createApiKeyController
);
router.patch(
  '/api-keys/:id',
  requireAuth,
  privateRateLimiter,
  validateBody(toggleApiKeySchema),
  toggleApiKeyController
);

// Endpoint programático para clientes API mediante X-API-Key
router.post(
  '/v1/qr',
  requireApiKey,
  validateBody(qrGenerateSchema),
  generateApiQrController
);

export default router;
