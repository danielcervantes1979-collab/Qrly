export type DotShape = 'square' | 'round' | 'diamond';
export type EyeStyle = 'square' | 'rounded' | 'circle';
export type FramePosition = 'none' | 'top' | 'bottom';
export type FrameFont = 'sans' | 'serif' | 'mono';
export type QrColorMode = 'solid' | 'gradient';
export type GradientDirection = 'vertical' | 'horizontal' | 'diagonal' | 'radial';
export type ExportResolution = 512 | 1024 | 2048;

export type PlanTier = 'gratis' | 'inicial' | 'agencia' | 'enterprise';
export type BillingCycle = 'monthly' | 'annual';

export interface QrConfig {
  content: string;
  colorMode: QrColorMode;
  fgColor: string;
  gradientSecondaryColor: string;
  gradientTertiaryColor: string;
  useTertiaryColor: boolean;
  gradientDirection: GradientDirection;
  bgColor: string;
  dotShape: DotShape;
  eyeStyle: EyeStyle;
  logoDataUrl?: string | null;
  logoSize: number;
  frameText: string;
  frameTextColor: string;
  frameFont: FrameFont;
  framePos: FramePosition;
  resolution: ExportResolution;
}

export interface UserProfile {
  id: string;
  email: string;
  name: string;
  createdAt: string;
  regimenFiscal: string | null;
  rfc: string | null;
  razonSocial: string | null;
  codigoPostal: string | null;
  plan: PlanTier;
  subscriptionStatus: 'active' | 'trialing' | 'past_due' | 'canceled' | 'free';
  subscriptionExpiresAt: string | null;
}

export interface ApiKeyRecord {
  id: string;
  userId: string;
  label: string;
  maskedKey: string;
  /** Only returned once on creation or when explicitly revealed by owner */
  keyPreview?: string;
  planName: PlanTier;
  monthlyLimit: number;
  usedThisMonth: number;
  active: boolean;
  createdAt: string;
  lastUsedAt: string | null;
}

export interface ApiUsageLog {
  id: string;
  apiKeyId: string;
  userId: string;
  endpoint: string;
  statusCode: number;
  resolution: number;
  createdAt: string;
}

export interface SubscriptionRecord {
  id: string;
  userId: string;
  stripeCustomerId: string | null;
  stripeSubscriptionId: string | null;
  plan: PlanTier;
  cycle: BillingCycle;
  status: 'active' | 'trialing' | 'past_due' | 'canceled' | 'free';
  expiresAt: string | null;
  updatedAt: string;
}

export interface SavedQrCode {
  id: string;
  userId: string;
  name: string;
  config: QrConfig;
  scansCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface WhiteLabelConfig {
  userId: string;
  brandName: string;
  customDomain: string;
  primaryColor: string;
  hideQrlyBranding: boolean;
  supportEmail: string;
  subAccountsCount: number;
  subAccountsLimit: number;
  updatedAt: string;
}
