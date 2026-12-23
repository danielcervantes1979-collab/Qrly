import React, { useState } from 'react';
import type { BillingCycle, PlanTier } from '../../shared/types.ts';
import { useAuth } from '../context/AuthContext.tsx';
import { apiClient, ApiError } from '../services/api.ts';

interface PricingPageProps {
  onRequireAuth: () => void;
}

const PLANS: Array<{
  id: Exclude<PlanTier, 'gratis'>;
  name: string;
  desc: string;
  monthly: number;
  annual: number;
  featured?: boolean;
  cta: string;
  features: string[];
}> = [
  {
    id: 'inicial',
    name: 'Inicial',
    desc: 'Para estudios y consultores que lanzan su primer portal QR.',
    monthly: 29,
    annual: 23,
    cta: 'Elegir plan Inicial',
    features: [
      '1 dominio personalizado',
      '5,000 llamadas API REST / mes',
      'Exportación PNG y SVG hasta 2048px',
      'Soporte prioritario por correo',
    ],
  },
  {
    id: 'agencia',
    name: 'Agencia',
    desc: 'Control total de marca y subcuentas para equipos y clientes.',
    monthly: 79,
    annual: 63,
    featured: true,
    cta: 'Comenzar con Agencia',
    features: [
      'Hasta 10 subcuentas de clientes',
      '100% Marca Blanca sin mención a Qrly',
      '50,000 llamadas API REST / mes',
      'Facturación CFDI 4.0 y analíticas en vivo',
    ],
  },
  {
    id: 'enterprise',
    name: 'Enterprise',
    desc: 'Infraestructura dedicada para plataformas SaaS de alto volumen.',
    monthly: 199,
    annual: 159,
    cta: 'Contratar Enterprise',
    features: [
      'Subcuentas y dominios ilimitados',
      '500,000 llamadas API REST / mes',
      'Webhooks dedicados y SLA 99.9%',
      'Gerente de cuenta y soporte CFDI',
    ],
  },
];

export const PricingPage: React.FC<PricingPageProps> = ({ onRequireAuth }) => {
  const { user } = useAuth();
  const [cycle, setCycle] = useState<BillingCycle>('monthly');
  const [loadingPlan, setLoadingPlan] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const handleSelectPlan = async (planId: Exclude<PlanTier, 'gratis'>) => {
    setStatusMessage(null);
    if (!user) {
      onRequireAuth();
      return;
    }

    setLoadingPlan(planId);
    try {
      const res = await apiClient.createCheckoutSession(planId, cycle);
      if (res.configured && res.checkoutUrl) {
        window.location.assign(res.checkoutUrl);
      } else {
        setStatusMessage(
          res.message ||
            'Para completar el pago con tarjeta, configura STRIPE_SECRET_KEY en el servidor.'
        );
      }
    } catch (err) {
      setStatusMessage(
        err instanceof ApiError ? err.message : 'No se pudo iniciar la sesión de Stripe.'
      );
    } finally {
      setLoadingPlan(null);
    }
  };

  return (
    <section className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col gap-8">
      {/* Encabezado y selector de facturación */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
        <div className="flex flex-col gap-2 max-w-2xl">
          <div className="inline-flex items-center gap-1.5 text-primary dark:text-[#3B82F6] font-label text-[13px] font-semibold">
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              storefront
            </span>
            <span>Programa para Agencias y Revendedores</span>
          </div>
          <h1 className="font-display text-[28px] leading-[34px] lg:text-[36px] lg:leading-[44px] tracking-[-0.75px] font-bold text-on-surface dark:text-[#E2E3E3] text-balance">
            Qrly Marca Blanca bajo tu propia marca
          </h1>
          <p className="font-body text-[16px] leading-6 text-on-surface-variant dark:text-[#C4C7C7] text-pretty">
            Ofrece generación de códigos QR con diseño personalizado usando tu dominio, tu logotipo y pagos seguros mediante Stripe.
          </p>
        </div>

        {/* Selector Mensual / Anual */}
        <div
          role="group"
          aria-label="Ciclo de facturación"
          className="inline-flex items-center gap-1 p-1 bg-surface dark:bg-[#242728] rounded-md border border-outline-variant dark:border-[#444749] shadow-sm self-start"
        >
          <button
            type="button"
            aria-pressed={cycle === 'monthly'}
            onClick={() => setCycle('monthly')}
            className={`py-2 px-4 rounded-sm font-label text-[13px] font-semibold transition-colors duration-150 cursor-pointer ${
              cycle === 'monthly'
                ? 'bg-primary dark:bg-[#3B82F6] text-on-primary'
                : 'text-on-surface-variant dark:text-[#C4C7C7] hover:text-on-surface dark:hover:text-[#E2E3E3]'
            }`}
          >
            Mensual
          </button>
          <button
            type="button"
            aria-pressed={cycle === 'annual'}
            onClick={() => setCycle('annual')}
            className={`inline-flex items-center gap-1.5 py-2 px-4 rounded-sm font-label text-[13px] font-semibold transition-colors duration-150 cursor-pointer ${
              cycle === 'annual'
                ? 'bg-primary dark:bg-[#3B82F6] text-on-primary'
                : 'text-on-surface-variant dark:text-[#C4C7C7] hover:text-on-surface dark:hover:text-[#E2E3E3]'
            }`}
          >
            <span>Anual</span>
            <span className="text-[11px] font-bold opacity-90">-20%</span>
          </button>
        </div>
      </div>

      {statusMessage && (
        <div
          role="status"
          className="p-4 rounded-md bg-primary-container dark:bg-[#3B82F6]/15 text-on-primary-container dark:text-[#E2E3E3] border border-brand-vibrant/30 font-body text-[14px] flex items-start gap-2"
        >
          <span className="material-symbols-outlined text-[20px] text-primary dark:text-[#3B82F6] shrink-0" aria-hidden="true">
            info
          </span>
          <span>{statusMessage}</span>
        </div>
      )}

      {/* Tarjetas de precios */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-stretch">
        {PLANS.map((plan) => {
          const price = cycle === 'annual' ? plan.annual : plan.monthly;
          const isCurrent = user?.plan === plan.id;

          return (
            <article
              key={plan.id}
              className={`bg-surface dark:bg-[#242728] rounded-xl p-6 flex flex-col justify-between gap-6 h-full transition-colors duration-300 ease-in-out ${
                plan.featured
                  ? 'border-2 border-brand-vibrant dark:border-[#3B82F6] shadow-md'
                  : 'border border-outline-variant dark:border-[#444749] shadow-sm'
              }`}
            >
              <div className="flex flex-col gap-4">
                <header className="flex flex-col gap-1">
                  <div className="flex items-center justify-between gap-2">
                    <h2
                      className={`font-headline text-[20px] font-semibold ${
                        plan.featured ? 'text-primary dark:text-[#3B82F6]' : 'text-on-surface dark:text-[#E2E3E3]'
                      }`}
                    >
                      {plan.name}
                    </h2>
                    {plan.featured && (
                      <span className="font-label text-[12px] font-semibold text-primary dark:text-[#3B82F6]">
                        Más popular
                      </span>
                    )}
                  </div>
                  <p className="font-body text-[14px] text-on-surface-variant dark:text-[#C4C7C7]">{plan.desc}</p>
                </header>

                <div className="flex items-baseline gap-1">
                  <span className="font-display text-[36px] leading-[44px] font-bold text-on-surface dark:text-[#E2E3E3] tabular-nums">
                    ${price}
                  </span>
                  <span className="font-body text-[14px] text-on-surface-variant dark:text-[#C4C7C7]">USD / mes</span>
                </div>

                <ul className="flex flex-col gap-2.5 pt-3 border-t border-outline-variant dark:border-[#444749]">
                  {plan.features.map((feat) => (
                    <li key={feat} className="flex items-center gap-2">
                      <span
                        className="material-symbols-outlined text-[18px] text-brand-vibrant dark:text-[#3B82F6] shrink-0"
                        aria-hidden="true"
                      >
                        check_circle
                      </span>
                      <span className="font-body text-[14px] text-on-surface dark:text-[#E2E3E3]">{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <footer>
                <button
                  type="button"
                  disabled={loadingPlan === plan.id || isCurrent}
                  onClick={() => handleSelectPlan(plan.id)}
                  className={`w-full inline-flex items-center justify-center gap-2 px-6 py-3 rounded-md font-label text-[15px] font-semibold transition-colors duration-150 cursor-pointer disabled:opacity-60 ${
                    plan.featured
                      ? 'bg-primary dark:bg-[#3B82F6] text-on-primary shadow-md hover:bg-brand-vibrant dark:hover:bg-[#2563EB]'
                      : 'bg-surface dark:bg-[#191C1E] border border-outline-variant dark:border-[#444749] text-on-surface dark:text-[#E2E3E3] hover:bg-surface-container-low dark:hover:bg-[#191C1E]/80'
                  }`}
                >
                  {isCurrent
                    ? 'Plan actual'
                    : loadingPlan === plan.id
                      ? 'Conectando con Stripe...'
                      : plan.cta}
                </button>
              </footer>
            </article>
          );
        })}
      </div>
    </section>
  );
};
