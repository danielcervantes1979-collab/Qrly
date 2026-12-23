import cookieParser from 'cookie-parser';
import express, { type NextFunction, type Request, type Response } from 'express';
import { stripeWebhookController } from './controllers/billing.controller.ts';
import {
  securityHeadersMiddleware,
  strictCorsMiddleware,
} from './middleware/security.middleware.ts';
import accountRoutes from './routes/account.routes.ts';
import apiKeysRoutes from './routes/apiKeys.routes.ts';
import authRoutes from './routes/auth.routes.ts';
import billingRoutes from './routes/billing.routes.ts';
import publicRoutes from './routes/public.routes.ts';

/**
 * Aplicación Express principal de Qrly.
 * Separa estrictamente la capa de seguridad HTTP, webhooks raw de Stripe, rutas públicas y rutas privadas.
 */
export function createBackendApp(): express.Express {
  const app = express();

  // Necesario detrás de proxy reverso (Cloud Run / Nginx) para cookies Secure y rate limit por IP real
  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  // Encabezados de seguridad y CORS estricto
  app.use(securityHeadersMiddleware);
  app.use('/api', strictCorsMiddleware);

  // Webhook de Stripe: DEBE montarse ANTES de express.json() para verificar la firma HMAC sobre el cuerpo raw
  app.post(
    '/api/stripe-webhook',
    express.raw({ type: 'application/json' }),
    stripeWebhookController
  );

  // Parseo de JSON con límite controlado (5MB para soportar data URLs de logotipos validados) y cookies
  app.use(express.json({ limit: '5mb' }));
  app.use(cookieParser());

  // Healthcheck simple sin exponer detalles internos
  app.get('/api/health', (_req, res) => {
    res.status(200).json({ status: 'ok' });
  });

  // Rutas públicas (SIN autenticación)
  app.use('/api/public', publicRoutes);

  // Rutas de autenticación
  app.use('/api/auth', authRoutes);

  // Rutas privadas de cuenta, QR guardados, Marca Blanca y API Keys
  app.use('/api', accountRoutes);
  app.use('/api', apiKeysRoutes);
  app.use('/api/billing', billingRoutes);

  // Manejo global de errores: nunca filtra stack traces ni detalles sensibles al usuario final
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    console.error('[ExpressError]', err);
    if (err instanceof Error && err.message.includes('CORS')) {
      res.status(403).json({ error: 'Origen no permitido.' });
      return;
    }
    res.status(500).json({ error: 'Ocurrió un error inesperado. Intenta nuevamente.' });
  });

  return app;
}
