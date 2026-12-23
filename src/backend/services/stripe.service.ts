import Stripe from 'stripe';
import type { BillingCycle, PlanTier } from '../../shared/types.ts';
import { dbService } from './database.service.ts';

/**
 * Servicio de pagos con Stripe y facturación CFDI con Facturapi.
 * NUNCA procesa datos de tarjetas en el servidor de Qrly; delega todo a Stripe Checkout.
 */

function getStripeClient(): Stripe | null {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key || key.trim() === '') return null;
  return new Stripe(key);
}

const PLAN_PRICES_USD_CENTS: Record<Exclude<PlanTier, 'gratis'>, Record<BillingCycle, number>> = {
  inicial: { monthly: 2900, annual: 27600 },
  agencia: { monthly: 7900, annual: 75600 },
  enterprise: { monthly: 19900, annual: 190800 },
};

const PLAN_LABELS: Record<Exclude<PlanTier, 'gratis'>, string> = {
  inicial: 'Qrly Marca Blanca — Plan Inicial',
  agencia: 'Qrly Marca Blanca — Plan Agencia',
  enterprise: 'Qrly Marca Blanca — Plan Enterprise',
};

function getPriceIdFromEnv(plan: Exclude<PlanTier, 'gratis'>, cycle: BillingCycle): string | undefined {
  const key = `STRIPE_PRICE_${plan.toUpperCase()}_${cycle.toUpperCase()}`;
  const val = process.env[key];
  return val && val.trim() !== '' ? val.trim() : undefined;
}

export async function createStripeCheckoutSession(params: {
  userId: string;
  userEmail: string;
  plan: Exclude<PlanTier, 'gratis'>;
  cycle: BillingCycle;
  originUrl: string;
}): Promise<{ configured: boolean; checkoutUrl?: string; message?: string }> {
  const stripe = getStripeClient();
  if (!stripe) {
    return {
      configured: false,
      message:
        'Stripe no está configurado aún en las variables de entorno del servidor (STRIPE_SECRET_KEY). Agrega tus claves de Stripe para habilitar el cobro real con redirección segura.',
    };
  }

  const envPriceId = getPriceIdFromEnv(params.plan, params.cycle);
  const lineItem: Stripe.Checkout.SessionCreateParams.LineItem = envPriceId
    ? { price: envPriceId, quantity: 1 }
    : {
        price_data: {
          currency: 'usd',
          product_data: {
            name: PLAN_LABELS[params.plan],
            description:
              params.cycle === 'annual'
                ? 'Suscripción anual con 20% de descuento'
                : 'Suscripción mensual recurrente',
          },
          unit_amount: PLAN_PRICES_USD_CENTS[params.plan][params.cycle],
          recurring: {
            interval: params.cycle === 'annual' ? 'year' : 'month',
          },
        },
        quantity: 1,
      };

  const session = await stripe.checkout.sessions.create({
    mode: 'subscription',
    customer_email: params.userEmail,
    line_items: [lineItem],
    success_url: `${params.originUrl}/?checkout=success&plan=${params.plan}`,
    cancel_url: `${params.originUrl}/?checkout=canceled`,
    metadata: {
      userId: params.userId,
      plan: params.plan,
      cycle: params.cycle,
    },
  });

  return {
    configured: true,
    checkoutUrl: session.url ?? undefined,
  };
}

export function handleStripeWebhookEvent(rawBody: Buffer, signatureHeader: string | undefined): void {
  const stripe = getStripeClient();
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

  if (!stripe || !webhookSecret) {
    throw new Error('Stripe webhook no configurado en variables de entorno');
  }
  if (!signatureHeader) {
    throw new Error('Falta encabezado stripe-signature');
  }

  const event = stripe.webhooks.constructEvent(rawBody, signatureHeader, webhookSecret);

  if (event.type === 'checkout.session.completed') {
    const session = event.data.object as Stripe.Checkout.Session;
    const userId = session.metadata?.userId;
    const plan = (session.metadata?.plan as PlanTier) || 'agencia';
    const cycle = (session.metadata?.cycle as BillingCycle) || 'monthly';

    if (userId) {
      const expiresAt = new Date();
      expiresAt.setMonth(expiresAt.getMonth() + (cycle === 'annual' ? 12 : 1));
      dbService.updateSubscription({
        userId,
        plan,
        cycle,
        status: 'active',
        stripeCustomerId: typeof session.customer === 'string' ? session.customer : null,
        stripeSubscriptionId: typeof session.subscription === 'string' ? session.subscription : null,
        expiresAt: expiresAt.toISOString(),
      });
    }
  } else if (
    event.type === 'customer.subscription.deleted' ||
    event.type === 'customer.subscription.updated'
  ) {
    const subscription = event.data.object as Stripe.Subscription;
    const stored = dbService.findSubscriptionByStripeId(subscription.id);
    if (stored) {
      const status =
        subscription.status === 'active'
          ? 'active'
          : subscription.status === 'past_due'
            ? 'past_due'
            : 'canceled';
      dbService.updateSubscription({
        userId: stored.userId,
        plan: status === 'canceled' ? 'gratis' : stored.plan,
        cycle: stored.cycle,
        status,
        stripeSubscriptionId: subscription.id,
      });
    }
  }
}

export async function createCfdiInvoicePreview(params: {
  rfc: string;
  razonSocial: string;
  regimenFiscal: string;
  codigoPostal: string;
  plan: PlanTier;
}): Promise<{ configured: boolean; status: string; message: string; invoiceId?: string }> {
  const facturapiKey = process.env.FACTURAPI_SECRET_KEY;
  if (!facturapiKey || facturapiKey.trim() === '') {
    return {
      configured: false,
      status: 'pending_config',
      message:
        'Perfil fiscal SAT guardado y cifrado. Configura FACTURAPI_SECRET_KEY en el servidor para timbrar CFDIs 4.0 automáticamente.',
    };
  }

  // Llamada real a Facturapi cuando la clave esté configurada
  const response = await fetch('https://www.facturapi.io/v2/customers', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${facturapiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      legal_name: params.razonSocial,
      tax_id: params.rfc,
      tax_system: params.regimenFiscal,
      address: { zip: params.codigoPostal },
    }),
  });

  if (!response.ok) {
    return {
      configured: true,
      status: 'error',
      message: 'No se pudo validar el cliente fiscal ante Facturapi. Verifica los datos SAT.',
    };
  }

  const created = (await response.json()) as { id?: string };
  return {
    configured: true,
    status: 'ready',
    invoiceId: created.id,
    message: 'Cliente fiscal sincronizado con Facturapi para timbrado CFDI 4.0.',
  };
}
