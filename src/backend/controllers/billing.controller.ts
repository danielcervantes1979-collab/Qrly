import type { Request, Response } from 'express';
import type { BillingCycle, PlanTier } from '../../shared/types.ts';
import type { AuthenticatedRequest } from '../middleware/auth.middleware.ts';
import { dbService } from '../services/database.service.ts';
import {
  createCfdiInvoicePreview,
  createStripeCheckoutSession,
  handleStripeWebhookEvent,
} from '../services/stripe.service.ts';

export async function createCheckoutSessionController(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  try {
    const userId = req.authUser!.userId;
    const user = dbService.findUserById(userId);
    if (!user) {
      res.status(404).json({ error: 'Usuario no encontrado.' });
      return;
    }

    const { plan, cycle } = req.body as {
      plan: Exclude<PlanTier, 'gratis'>;
      cycle: BillingCycle;
    };

    const protocol = req.header('x-forwarded-proto') || req.protocol || 'https';
    const host = req.header('x-forwarded-host') || req.header('host') || 'localhost:3000';
    const originUrl =
      process.env.APP_URL && process.env.APP_URL !== 'MY_APP_URL'
        ? process.env.APP_URL.replace(/\/$/, '')
        : `${protocol}://${host}`;

    const result = await createStripeCheckoutSession({
      userId,
      userEmail: user.email,
      plan,
      cycle,
      originUrl,
    });

    if (!result.configured) {
      res.status(200).json({
        configured: false,
        message: result.message,
      });
      return;
    }

    res.status(200).json({
      configured: true,
      checkoutUrl: result.checkoutUrl,
    });
  } catch (err) {
    console.error('[Billing] Error creando sesión de Stripe:', err);
    res.status(500).json({ error: 'No se pudo iniciar la sesión de pago con Stripe.' });
  }
}

export function stripeWebhookController(req: Request, res: Response): void {
  try {
    const rawBody = req.body as Buffer;
    const signature = req.header('stripe-signature');
    handleStripeWebhookEvent(rawBody, signature);
    res.status(200).json({ received: true });
  } catch (err) {
    console.error('[StripeWebhook] Error validando webhook:', err);
    res.status(400).json({ error: 'Firma de webhook inválida o configuración faltante.' });
  }
}

export async function cfdiSyncController(req: AuthenticatedRequest, res: Response): Promise<void> {
  try {
    const userId = req.authUser!.userId;
    const profile = dbService.getUserProfile(userId);
    if (!profile) {
      res.status(404).json({ error: 'Usuario no encontrado.' });
      return;
    }

    if (!profile.rfc || !profile.razonSocial || !profile.regimenFiscal || !profile.codigoPostal) {
      res.status(400).json({
        error: 'Completa primero tu RFC, Razón Social, Régimen Fiscal y Código Postal.',
      });
      return;
    }

    const result = await createCfdiInvoicePreview({
      rfc: profile.rfc,
      razonSocial: profile.razonSocial,
      regimenFiscal: profile.regimenFiscal,
      codigoPostal: profile.codigoPostal,
      plan: profile.plan,
    });

    res.status(200).json(result);
  } catch (err) {
    console.error('[Billing] Error en sincronización CFDI:', err);
    res.status(500).json({ error: 'No se pudo consultar el servicio de facturación CFDI.' });
  }
}
