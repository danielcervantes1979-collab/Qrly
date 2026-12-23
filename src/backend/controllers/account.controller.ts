import type { Response } from 'express';
import type { QrConfig } from '../../shared/types.ts';
import type { AuthenticatedRequest } from '../middleware/auth.middleware.ts';
import { dbService } from '../services/database.service.ts';
import { sanitizePlainText, sanitizeQrText } from '../utils/sanitize.ts';

/**
 * Controlador de cuenta privada.
 * Todos los accesos leen el ID de usuario EXCLUSIVAMENTE desde req.authUser.userId (JWT verificado).
 */

export function getProfileController(req: AuthenticatedRequest, res: Response): void {
  const userId = req.authUser!.userId;
  const profile = dbService.getUserProfile(userId);
  if (!profile) {
    res.status(404).json({ error: 'Perfil no encontrado.' });
    return;
  }
  const subscription = dbService.getSubscriptionByUserId(userId);
  res.status(200).json({
    user: profile,
    subscription,
  });
}

export function updateFiscalProfileController(req: AuthenticatedRequest, res: Response): void {
  const userId = req.authUser!.userId;
  const { regimenFiscal, rfc, razonSocial, codigoPostal } = req.body as {
    regimenFiscal: string;
    rfc: string;
    razonSocial: string;
    codigoPostal: string;
  };

  const updated = dbService.updateFiscalProfile(userId, {
    regimenFiscal: sanitizePlainText(regimenFiscal, 10),
    rfc: sanitizePlainText(rfc, 13).toUpperCase(),
    razonSocial: sanitizePlainText(razonSocial, 150),
    codigoPostal: sanitizePlainText(codigoPostal, 5),
  });

  if (!updated) {
    res.status(404).json({ error: 'Usuario no encontrado.' });
    return;
  }

  res.status(200).json({ user: updated });
}

export function listSavedQrsController(req: AuthenticatedRequest, res: Response): void {
  const userId = req.authUser!.userId;
  const qrs = dbService.listSavedQrs(userId);
  res.status(200).json({ qrCodes: qrs });
}

export function saveQrController(req: AuthenticatedRequest, res: Response): void {
  const userId = req.authUser!.userId;
  const { name, config } = req.body as { name: string; config: QrConfig };

  const sanitized: QrConfig = {
    ...config,
    content: sanitizeQrText(config.content),
    frameText: sanitizePlainText(config.frameText || '', 32),
  };

  const saved = dbService.saveQrCode(userId, sanitizePlainText(name, 80), sanitized);
  res.status(201).json({ qrCode: saved });
}

export function deleteQrController(req: AuthenticatedRequest, res: Response): void {
  const userId = req.authUser!.userId;
  const qrId = String(req.params.id || '');
  const deleted = dbService.deleteQrCode(userId, qrId);
  if (!deleted) {
    res.status(404).json({ error: 'Código QR no encontrado.' });
    return;
  }
  res.status(200).json({ success: true });
}

export function getWhiteLabelController(req: AuthenticatedRequest, res: Response): void {
  const userId = req.authUser!.userId;
  const settings = dbService.getWhiteLabelSettings(userId);
  res.status(200).json({ whiteLabel: settings });
}

export function updateWhiteLabelController(req: AuthenticatedRequest, res: Response): void {
  const userId = req.authUser!.userId;
  const { brandName, customDomain, primaryColor, hideQrlyBranding, supportEmail } = req.body as {
    brandName: string;
    customDomain: string;
    primaryColor: string;
    hideQrlyBranding: boolean;
    supportEmail: string;
  };

  const settings = dbService.updateWhiteLabelSettings(userId, {
    brandName: sanitizePlainText(brandName, 60),
    customDomain: sanitizePlainText(customDomain, 120).toLowerCase(),
    primaryColor,
    hideQrlyBranding: Boolean(hideQrlyBranding),
    supportEmail: sanitizePlainText(supportEmail, 120),
  });

  res.status(200).json({ whiteLabel: settings });
}
