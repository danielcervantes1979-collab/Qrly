import { Router } from 'express';
import { loginSchema, registerSchema } from '../../shared/validation.ts';
import {
  loginController,
  logoutController,
  refreshController,
  registerController,
} from '../controllers/auth.controller.ts';
import {
  authRateLimiter,
  validateBody,
  verifyCookieOrigin,
} from '../middleware/security.middleware.ts';

const router = Router();

router.post('/register', authRateLimiter, validateBody(registerSchema), registerController);
router.post('/login', authRateLimiter, validateBody(loginSchema), loginController);
router.post('/refresh', authRateLimiter, verifyCookieOrigin, refreshController);
router.post('/logout', verifyCookieOrigin, logoutController);

export default router;
