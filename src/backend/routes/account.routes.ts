import { Router } from 'express';
import {
  cfdiProfileSchema,
  saveQrSchema,
  whiteLabelSchema,
} from '../../shared/validation.ts';
import {
  deleteQrController,
  getProfileController,
  getWhiteLabelController,
  listSavedQrsController,
  saveQrController,
  updateFiscalProfileController,
  updateWhiteLabelController,
} from '../controllers/account.controller.ts';
import { requireAuth } from '../middleware/auth.middleware.ts';
import { privateRateLimiter, validateBody } from '../middleware/security.middleware.ts';

const router = Router();

// Todas las rutas de cuenta requieren token JWT válido y rate limit por usuario
router.use(requireAuth, privateRateLimiter);

router.get('/account/profile', getProfileController);
router.put('/account/fiscal', validateBody(cfdiProfileSchema), updateFiscalProfileController);

router.get('/qr-codes', listSavedQrsController);
router.post('/qr-codes', validateBody(saveQrSchema), saveQrController);
router.delete('/qr-codes/:id', deleteQrController);

router.get('/white-label', getWhiteLabelController);
router.put('/white-label', validateBody(whiteLabelSchema), updateWhiteLabelController);

export default router;
