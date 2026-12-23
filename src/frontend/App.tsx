import React, { useEffect, useState } from 'react';
import type { QrConfig } from '../shared/types.ts';
import { Footer } from './components/Footer.tsx';
import { Header, type AppView } from './components/Header.tsx';
import { QrStudio } from './components/QrStudio.tsx';
import { AuthProvider, useAuth } from './context/AuthContext.tsx';
import { ApiDocsPage } from './pages/ApiDocsPage.tsx';
import { AuthPage } from './pages/AuthPage.tsx';
import { DashboardPage, type DashboardTab } from './pages/DashboardPage.tsx';
import { PricingPage } from './pages/PricingPage.tsx';

const QrlyShell: React.FC = () => {
  const { user, loading, refreshProfile } = useAuth();
  const [view, setView] = useState<AppView>('generator');
  const [dashboardTab, setDashboardTab] = useState<DashboardTab>('qrs');
  const [studioPreset, setStudioPreset] = useState<QrConfig | null>(null);
  const [checkoutBanner, setCheckoutBanner] = useState<string | null>(null);

  // Detectar retorno desde Stripe Checkout (?checkout=success)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const checkoutState = params.get('checkout');
    if (checkoutState === 'success') {
      setCheckoutBanner('Pago confirmado por Stripe. Tu suscripción y límites se actualizarán al recibir el webhook.');
      refreshProfile().catch(() => {});
      window.history.replaceState({}, '', window.location.pathname);
    } else if (checkoutState === 'canceled') {
      setCheckoutBanner('Proceso de pago cancelado. Puedes elegir un plan cuando lo necesites.');
      window.history.replaceState({}, '', window.location.pathname);
    }
  }, [refreshProfile]);

  // Redirigir fuera de auth si ya inició sesión
  useEffect(() => {
    if (!loading && !user && view === 'dashboard') {
      setView('auth');
    }
  }, [user, loading, view]);

  return (
    <div className="min-h-screen flex flex-col justify-between bg-[#F8FAFC] dark:bg-[#0F172A] text-[#1E293B] dark:text-[#F1F5F9] transition-colors duration-300 ease-in-out">
      <Header
        currentView={view}
        onNavigate={(next) => {
          setView(next);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
      />

      {checkoutBanner && (
        <div className="max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 pt-4">
          <div className="p-3 rounded-md bg-primary-container border border-brand-vibrant/30 text-on-primary-container flex items-center justify-between gap-2 text-[13px]">
            <span>{checkoutBanner}</span>
            <button
              type="button"
              onClick={() => setCheckoutBanner(null)}
              className="font-semibold text-primary hover:underline cursor-pointer"
            >
              Cerrar
            </button>
          </div>
        </div>
      )}

      <main className="flex-1 flex flex-col">
        {view === 'generator' && (
          <QrStudio
            initialConfig={studioPreset}
            onRequireAuth={() => setView('auth')}
          />
        )}

        {view === 'api' && (
          <ApiDocsPage
            onOpenAuth={() => setView('auth')}
            onOpenDashboardApi={() => {
              setDashboardTab('api');
              setView('dashboard');
            }}
          />
        )}

        {view === 'pricing' && (
          <PricingPage onRequireAuth={() => setView('auth')} />
        )}

        {view === 'auth' && (
          <AuthPage
            onBackToGenerator={() => setView('generator')}
            onSuccess={() => {
              setDashboardTab('qrs');
              setView('dashboard');
            }}
          />
        )}

        {view === 'dashboard' && user && (
          <DashboardPage
            initialTab={dashboardTab}
            onCreateNewQr={(preset) => {
              setStudioPreset(preset || null);
              setView('generator');
            }}
            onOpenPricing={() => setView('pricing')}
          />
        )}
      </main>

      <Footer
        onNavigate={(next) => {
          setView(next);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
      />
    </div>
  );
};

export default function FrontendApp() {
  return (
    <AuthProvider>
      <QrlyShell />
    </AuthProvider>
  );
}
