import { Router } from 'express';
import { checkoutSchema } from '../../shared/validation.ts';
import {
  cfdiSyncController,
  createCheckoutSessionController,
} from '../controllers/billing.controller.ts';
import { requireAuth } from '../middleware/auth.middleware.ts';
import { privateRateLimiter, validateBody } from '../middleware/security.middleware.ts';

const router = Router();

router.post(
  '/create-checkout-session',
  requireAuth,
  privateRateLimiter,
  validateBody(checkoutSchema),
  createCheckoutSessionController
);

router.post('/cfdi-sync', requireAuth, privateRateLimiter, cfdiSyncController);

export default router;
