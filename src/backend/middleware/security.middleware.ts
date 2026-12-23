import cors, { type CorsOptions } from 'cors';
import type { NextFunction, Request, Response } from 'express';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import type { ZodSchema } from 'zod';
import type { AuthenticatedRequest } from './auth.middleware.ts';

/**
 * Capa de seguridad HTTP:
 * - Encabezados de seguridad con Helmet (CSP + X-Content-Type-Options: nosniff)
 * - CORS estricto por lista blanca de orígenes (nunca '*' en rutas autenticadas)
 * - Rate limiting diferenciado para rutas públicas (IP) y privadas (usuario)
 * - Validación estricta de esquemas con Zod
 * - Verificación de Origin / X-Requested-With en rutas basadas en cookie
 */

function getAllowedOrigins(): string[] {
  const origins = new Set<string>([
    'http://localhost:3000',
    'http://127.0.0.1:3000',
  ]);
  if (process.env.APP_URL && process.env.APP_URL !== 'MY_APP_URL') {
    origins.add(process.env.APP_URL.replace(/\/$/, ''));
  }
  if (process.env.ALLOWED_ORIGIN) {
    process.env.ALLOWED_ORIGIN.split(',')
      .map((s) => s.trim().replace(/\/$/, ''))
      .filter(Boolean)
      .forEach((o) => origins.add(o));
  }
  return Array.from(origins);
}

export const securityHeadersMiddleware = helmet({
  // Permitimos el iframe de previsualización mientras mantenemos CSP y nosniff activos;
  // en producción independiente puede restringirse frameAncestors a ["'self'"].
  frameguard: false,
  crossOriginEmbedderPolicy: false,
  crossOriginOpenerPolicy: false,
  crossOriginResourcePolicy: false,
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'", "'unsafe-inline'", 'https://pagead2.googlesyndication.com'],
      styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
      fontSrc: ["'self'", 'https://fonts.gstatic.com', 'data:'],
      imgSrc: ["'self'", 'data:', 'blob:', 'https://pagead2.googlesyndication.com'],
      connectSrc: ["'self'", 'data:', 'blob:', 'https://api.stripe.com', 'https://pagead2.googlesyndication.com'],
      objectSrc: ["'none'"],
      baseUri: ["'self'"],
      frameAncestors: ['*'],
      formAction: ["'self'", 'https://checkout.stripe.com'],
      upgradeInsecureRequests: null,
    },
  },
});

export const strictCorsMiddleware = cors((req, callback) => {
  const allowed = getAllowedOrigins();
  const originHeader = req.headers.origin;
  const origin = Array.isArray(originHeader) ? originHeader[0] : originHeader;
  const forwardedHost = req.headers['x-forwarded-host'];
  const rawHost = Array.isArray(forwardedHost) ? forwardedHost[0] : forwardedHost || req.headers.host;
  const host = Array.isArray(rawHost) ? rawHost[0] : rawHost;

  // Peticiones del mismo origen o sin header Origin (ej. curl / servidor a servidor)
  if (!origin) {
    const opts: CorsOptions = { origin: false, credentials: true };
    return callback(null, opts);
  }

  let isSameHost = false;
  if (host) {
    try {
      const originHost = new URL(origin).host;
      isSameHost = originHost === host;
    } catch {
      isSameHost = false;
    }
  }

  if (isSameHost || allowed.includes(origin)) {
    const opts: CorsOptions = {
      origin: true,
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization', 'X-API-Key', 'X-Requested-With'],
    };
    return callback(null, opts);
  }

  return callback(new Error('Origen no autorizado por política CORS'));
});

// Límite público: 100 solicitudes por IP cada 15 minutos
export const publicRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: 'Has alcanzado el límite temporal de solicitudes. Intenta de nuevo en unos minutos.',
  },
});

// Límite de autenticación: protege contra fuerza bruta en login/registro
export const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 25,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: 'Demasiados intentos de acceso. Espera unos minutos antes de reintentar.',
  },
});

// Límite privado: 200 solicitudes cada 15 minutos por usuario autenticado (JWT)
export const privateRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 200,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req: AuthenticatedRequest) => {
    return req.authUser?.userId || req.ip || 'anonymous';
  },
  message: {
    error: 'Límite de solicitudes de cuenta alcanzado. Intenta de nuevo en breve.',
  },
});

/**
 * Valida el cuerpo JSON con un esquema Zod y reemplaza req.body con el resultado sanitizado/tipado.
 */
export function validateBody<T>(schema: ZodSchema<T>) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0];
      res.status(400).json({
        error: firstIssue?.message || 'Datos de entrada inválidos',
        field: firstIssue?.path?.join('.') || undefined,
      });
      return;
    }
    req.body = parsed.data;
    next();
  };
}

/**
 * Protección CSRF para rutas autenticadas mediante cookie HttpOnly (refresh/logout):
 * exige que Origin coincida con Host/X-Forwarded-Host o incluya X-Requested-With.
 */
export function verifyCookieOrigin(req: Request, res: Response, next: NextFunction): void {
  const origin = req.header('Origin');
  const host = req.header('X-Forwarded-Host') || req.header('Host');
  const requestedWith = req.header('X-Requested-With');

  if (requestedWith === 'QrlyApp') {
    next();
    return;
  }

  if (origin && host) {
    try {
      const originHost = new URL(origin).host;
      if (originHost === host) {
        next();
        return;
      }
    } catch {
      // fall through
    }
  }

  res.status(403).json({ error: 'Solicitud rechazada por verificación de origen' });
}
