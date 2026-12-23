import { z } from 'zod';

// Bloquea esquemas peligrosos como javascript:, vbscript: o data:text/html
export function isSafeQrContent(value: string): boolean {
  const trimmed = value.trim().toLowerCase();
  if (
    trimmed.startsWith('javascript:') ||
    trimmed.startsWith('vbscript:') ||
    trimmed.startsWith('data:text/html')
  ) {
    return false;
  }
  return true;
}

export const hexColorSchema = z
  .string()
  .regex(/^#[0-9A-Fa-f]{6}$/, 'Color hexadecimal inválido (ej. #1E40AF)');

export const qrGenerateSchema = z.object({
  content: z
    .string()
    .trim()
    .min(1, 'Ingresa un texto o enlace para el QR')
    .max(2048, 'El contenido no puede superar 2048 caracteres')
    .refine(isSafeQrContent, 'Esquema de URL no permitido por seguridad'),
  colorMode: z.enum(['solid', 'gradient']).default('solid'),
  fgColor: hexColorSchema.default('#1E40AF'),
  gradientSecondaryColor: hexColorSchema.default('#3B82F6'),
  gradientTertiaryColor: hexColorSchema.default('#0EA5E9'),
  useTertiaryColor: z.boolean().default(false),
  gradientDirection: z.enum(['vertical', 'horizontal', 'diagonal', 'radial']).default('vertical'),
  bgColor: hexColorSchema.default('#FFFFFF'),
  dotShape: z.enum(['square', 'round', 'diamond']).default('round'),
  eyeStyle: z.enum(['square', 'rounded', 'circle']).default('rounded'),
  logoSize: z.number().int().min(10).max(40).default(22),
  frameText: z.string().trim().max(32, 'El texto del marco es muy largo').default('Escanea aquí'),
  frameTextColor: hexColorSchema.default('#191C1E'),
  frameFont: z.enum(['sans', 'serif', 'mono']).default('sans'),
  framePos: z.enum(['none', 'top', 'bottom']).default('bottom'),
  resolution: z
    .union([z.literal(512), z.literal(1024), z.literal(2048)])
    .default(1024),
  logoDataUrl: z
    .string()
    .max(3_000_000, 'El logotipo excede el tamaño permitido')
    .refine(
      (val) =>
        val.startsWith('data:image/png;base64,') ||
        val.startsWith('data:image/jpeg;base64,') ||
        val.startsWith('data:image/jpg;base64,'),
      'Solo se permiten logotipos PNG o JPG'
    )
    .nullable()
    .optional(),
});

export const rfcRegex = /^([A-ZÑ&]{3,4}) ?(?:- ?)?(\d{2}(?:0[1-9]|1[0-2])(?:0[1-9]|[12]\d|3[01])) ?(?:- ?)?([A-Z\d]{2})([A\d])$/;

export const registerSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Ingresa tu nombre completo (mínimo 2 caracteres)')
    .max(80, 'El nombre no debe exceder 80 caracteres'),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email('Correo electrónico inválido')
    .max(120),
  password: z
    .string()
    .min(8, 'La contraseña debe tener al menos 8 caracteres')
    .max(128, 'La contraseña es demasiado larga')
    .regex(/[A-Z]/, 'Incluye al menos una letra mayúscula')
    .regex(/[a-z]/, 'Incluye al menos una letra minúscula')
    .regex(/[0-9]/, 'Incluye al menos un número'),
  regimenFiscal: z.string().trim().max(10).optional().or(z.literal('')),
  rfc: z
    .string()
    .trim()
    .toUpperCase()
    .refine((val) => val === '' || rfcRegex.test(val), 'Formato de RFC mexicano inválido')
    .optional()
    .or(z.literal('')),
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email('Correo electrónico inválido'),
  password: z.string().min(1, 'Ingresa tu contraseña').max(128),
});

export const saveQrSchema = z.object({
  name: z.string().trim().min(2, 'Ingresa un nombre para tu QR').max(80),
  config: qrGenerateSchema,
});

export const createApiKeySchema = z.object({
  label: z
    .string()
    .trim()
    .min(2, 'El nombre de la clave debe tener al menos 2 caracteres')
    .max(50, 'Máximo 50 caracteres'),
});

export const toggleApiKeySchema = z.object({
  active: z.boolean(),
});

export const whiteLabelSchema = z.object({
  brandName: z.string().trim().min(2, 'Nombre de marca requerido').max(60),
  customDomain: z
    .string()
    .trim()
    .toLowerCase()
    .max(120)
    .refine(
      (val) =>
        val === '' ||
        /^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?(\.[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?)+$/.test(val),
      'Dominio inválido (ej. qr.miagencia.mx)'
    ),
  primaryColor: hexColorSchema,
  hideQrlyBranding: z.boolean(),
  supportEmail: z.string().trim().email('Correo de soporte inválido').or(z.literal('')),
});

export const cfdiProfileSchema = z.object({
  regimenFiscal: z.string().trim().min(3, 'Selecciona un régimen fiscal SAT').max(10),
  rfc: z
    .string()
    .trim()
    .toUpperCase()
    .regex(rfcRegex, 'RFC mexicano inválido (12 o 13 caracteres)'),
  razonSocial: z.string().trim().min(2, 'Razón social requerida').max(150),
  codigoPostal: z.string().trim().regex(/^\d{5}$/, 'Código postal de 5 dígitos'),
});

export const checkoutSchema = z.object({
  plan: z.enum(['inicial', 'agencia', 'enterprise']),
  cycle: z.enum(['monthly', 'annual']).default('monthly'),
});
