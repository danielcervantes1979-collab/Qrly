import React, { useState } from 'react';
import { loginSchema, registerSchema } from '../../shared/validation.ts';
import { useAuth } from '../context/AuthContext.tsx';
import { ApiError } from '../services/api.ts';

interface AuthPageProps {
  onBackToGenerator: () => void;
  onSuccess: () => void;
}

const REGIMENES_SAT = [
  { code: '', label: 'Seleccionar después (opcional)' },
  { code: '601', label: '601 — General de Ley Personas Morales' },
  { code: '612', label: '612 — Personas Físicas con Actividades Empresariales' },
  { code: '626', label: '626 — Régimen Simplificado de Confianza (RESICO)' },
  { code: '605', label: '605 — Sueldos y Salarios' },
];

export const AuthPage: React.FC<AuthPageProps> = ({ onBackToGenerator, onSuccess }) => {
  const { login, register } = useAuth();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [showPassword, setShowPassword] = useState(false);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [regimenFiscal, setRegimenFiscal] = useState('');
  const [rfc, setRfc] = useState('');

  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (mode === 'login') {
      const parsed = loginSchema.safeParse({ email, password });
      if (!parsed.success) {
        setError(parsed.error.issues[0]?.message || 'Revisa tus datos');
        return;
      }
      setSubmitting(true);
      try {
        await login(parsed.data.email, parsed.data.password);
        onSuccess();
      } catch (err) {
        setError(err instanceof ApiError ? err.message : 'No se pudo iniciar sesión.');
      } finally {
        setSubmitting(false);
      }
    } else {
      const parsed = registerSchema.safeParse({
        name,
        email,
        password,
        regimenFiscal,
        rfc,
      });
      if (!parsed.success) {
        setError(parsed.error.issues[0]?.message || 'Revisa los campos del formulario');
        return;
      }
      setSubmitting(true);
      try {
        await register(parsed.data);
        onSuccess();
      } catch (err) {
        setError(err instanceof ApiError ? err.message : 'No se pudo crear la cuenta.');
      } finally {
        setSubmitting(false);
      }
    }
  };

  return (
    <section className="flex-1 flex flex-col justify-between px-4 py-6 max-w-7xl w-full mx-auto">
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={onBackToGenerator}
          className="inline-flex items-center gap-2 text-on-surface-variant dark:text-[#C4C7C7] hover:text-primary dark:hover:text-[#3B82F6] transition-colors duration-150 cursor-pointer"
        >
          <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
            arrow_back
          </span>
          <span className="font-label text-[13px] font-semibold">Volver al generador</span>
        </button>
      </div>

      <div className="flex-1 flex items-center justify-center py-8">
        <article className="bg-surface dark:bg-[#242728] border border-outline-variant dark:border-[#444749] rounded-xl p-6 sm:p-8 shadow-md w-full max-w-md flex flex-col gap-6 transition-colors duration-300 ease-in-out">
          <div className="flex flex-col items-center text-center gap-2">
            <span
              className="w-12 h-12 rounded-full bg-brand-vibrant dark:bg-[#3B82F6] flex items-center justify-center shadow-sm"
              aria-hidden="true"
            >
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
                <rect x="3" y="3" width="7" height="7" rx="2" stroke="#FFFFFF" strokeWidth="2.2" />
                <rect x="5.5" y="5.5" width="2" height="2" rx="0.5" fill="#FFFFFF" />
                <rect x="14" y="3" width="7" height="7" rx="2" stroke="#FFFFFF" strokeWidth="2.2" />
                <rect x="16.5" y="5.5" width="2" height="2" rx="0.5" fill="#FFFFFF" />
                <rect x="3" y="14" width="7" height="7" rx="2" stroke="#FFFFFF" strokeWidth="2.2" />
                <rect x="5.5" y="16.5" width="2" height="2" rx="0.5" fill="#FFFFFF" />
                <circle cx="15.5" cy="15.5" r="1.5" fill="#FFFFFF" />
                <circle cx="19.5" cy="15.5" r="1.5" fill="#FFFFFF" />
                <circle cx="15.5" cy="19.5" r="1.5" fill="#FFFFFF" />
                <rect x="18.5" y="18.5" width="2.5" height="2.5" rx="0.8" fill="#FFFFFF" />
              </svg>
            </span>

            <h1 className="font-headline text-[24px] leading-8 font-bold text-on-surface dark:text-[#E2E3E3]">
              {mode === 'login' ? 'Inicia sesión en Qrly' : 'Crea tu cuenta en Qrly'}
            </h1>
            <p className="font-body text-[14px] leading-5 text-on-surface-variant dark:text-[#C4C7C7] text-pretty">
              Administra tus códigos guardados, claves API REST y portal de Marca Blanca.
            </p>
          </div>

          {/* Selector de modo */}
          <div className="grid grid-cols-2 gap-1 p-1 bg-surface-container-low dark:bg-[#191C1E] rounded-md border border-outline-variant dark:border-[#444749]">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError(null);
              }}
              className={`py-2 px-3 rounded-sm font-label text-[13px] font-semibold transition-colors cursor-pointer ${
                mode === 'login'
                  ? 'bg-[#1E40AF] dark:bg-[#3B82F6] text-white shadow-sm'
                  : 'text-on-surface-variant dark:text-[#C4C7C7] hover:text-on-surface dark:hover:text-[#E2E3E3]'
              }`}
            >
              Iniciar Sesión
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError(null);
              }}
              className={`py-2 px-3 rounded-sm font-label text-[13px] font-semibold transition-colors cursor-pointer ${
                mode === 'register'
                  ? 'bg-[#1E40AF] dark:bg-[#3B82F6] text-white shadow-sm'
                  : 'text-on-surface-variant dark:text-[#C4C7C7] hover:text-on-surface dark:hover:text-[#E2E3E3]'
              }`}
            >
              Crear Cuenta
            </button>
          </div>

          {error && (
            <div
              role="alert"
              className="p-3 rounded-md bg-error/10 border border-error/30 text-error font-body text-[13px]"
            >
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            {mode === 'register' && (
              <label className="flex flex-col gap-1 w-full">
                <span className="font-label text-[13px] font-semibold text-on-surface dark:text-[#E2E3E3]">
                  Nombre completo o agencia
                </span>
                <div className="relative flex items-center">
                  <span
                    className="material-symbols-outlined text-[20px] text-on-surface-variant dark:text-[#C4C7C7] absolute left-3 pointer-events-none"
                    aria-hidden="true"
                  >
                    person
                  </span>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Ej. Sofía Mendoza"
                    className="w-full rounded-[10px] border border-outline-variant dark:border-[#444749] bg-surface dark:bg-[#191C1E] pl-10 pr-4 py-2 font-body text-[14px] text-on-surface dark:text-[#E2E3E3] placeholder:text-outline dark:placeholder:text-[#C4C7C7]/60 focus:border-brand-vibrant dark:focus:border-[#3B82F6] focus:ring-2 focus:ring-brand-vibrant/20 focus:outline-none"
                  />
                </div>
              </label>
            )}

            <label className="flex flex-col gap-1 w-full">
              <span className="font-label text-[13px] font-semibold text-on-surface dark:text-[#E2E3E3]">
                Correo electrónico
              </span>
              <div className="relative flex items-center">
                <span
                  className="material-symbols-outlined text-[20px] text-on-surface-variant dark:text-[#C4C7C7] absolute left-3 pointer-events-none"
                  aria-hidden="true"
                >
                  mail
                </span>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="tu@correo.com"
                  autoComplete="email"
                  className="w-full rounded-[10px] border border-outline-variant dark:border-[#444749] bg-surface dark:bg-[#191C1E] pl-10 pr-4 py-2 font-body text-[14px] text-on-surface dark:text-[#E2E3E3] placeholder:text-outline dark:placeholder:text-[#C4C7C7]/60 focus:border-brand-vibrant dark:focus:border-[#3B82F6] focus:ring-2 focus:ring-brand-vibrant/20 focus:outline-none"
                />
              </div>
            </label>

            <div className="flex flex-col gap-1 w-full">
              <label htmlFor="auth-password" className="font-label text-[13px] font-semibold text-on-surface dark:text-[#E2E3E3]">
                Contraseña
              </label>
              <div className="relative flex items-center">
                <span
                  className="material-symbols-outlined text-[20px] text-on-surface-variant dark:text-[#C4C7C7] absolute left-3 pointer-events-none"
                  aria-hidden="true"
                >
                  lock
                </span>
                <input
                  id="auth-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  className="w-full rounded-[10px] border border-outline-variant dark:border-[#444749] bg-surface dark:bg-[#191C1E] pl-10 pr-10 py-2 font-body text-[14px] text-on-surface dark:text-[#E2E3E3] focus:border-brand-vibrant dark:focus:border-[#3B82F6] focus:ring-2 focus:ring-brand-vibrant/20 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label="Mostrar u ocultar contraseña"
                  className="absolute right-3 text-on-surface-variant dark:text-[#C4C7C7] hover:text-on-surface dark:hover:text-[#E2E3E3] cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                    {showPassword ? 'visibility_off' : 'visibility'}
                  </span>
                </button>
              </div>
              {mode === 'register' && (
                <span className="font-body text-[12px] text-on-surface-variant dark:text-[#C4C7C7]">
                  Mínimo 8 caracteres, una mayúscula, una minúscula y un número.
                </span>
              )}
            </div>

            {mode === 'register' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1 border-t border-outline-variant dark:border-[#444749]">
                <label className="flex flex-col gap-1">
                  <span className="font-label text-[12px] font-medium text-on-surface-variant dark:text-[#C4C7C7]">
                    Régimen Fiscal (opcional)
                  </span>
                  <select
                    value={regimenFiscal}
                    onChange={(e) => setRegimenFiscal(e.target.value)}
                    className="w-full rounded-[10px] border border-outline-variant dark:border-[#444749] bg-surface dark:bg-[#191C1E] px-3 py-2 font-body text-[13px] text-on-surface dark:text-[#E2E3E3] focus:border-brand-vibrant focus:outline-none"
                  >
                    {REGIMENES_SAT.map((r) => (
                      <option key={r.code} value={r.code}>
                        {r.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="flex flex-col gap-1">
                  <span className="font-label text-[12px] font-medium text-on-surface-variant dark:text-[#C4C7C7]">
                    RFC México (opcional)
                  </span>
                  <input
                    type="text"
                    maxLength={13}
                    value={rfc}
                    onChange={(e) => setRfc(e.target.value.toUpperCase())}
                    placeholder="XAXX010101000"
                    className="w-full rounded-[10px] border border-outline-variant dark:border-[#444749] bg-surface dark:bg-[#191C1E] px-3 py-2 font-body text-[13px] uppercase text-on-surface dark:text-[#E2E3E3] focus:border-brand-vibrant focus:outline-none"
                  />
                </label>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full inline-flex items-center justify-center gap-2 px-6 py-3 rounded-md bg-primary dark:bg-[#3B82F6] text-on-primary shadow-md hover:bg-brand-vibrant dark:hover:bg-[#2563EB] disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-vibrant transition-colors duration-150 cursor-pointer mt-1"
            >
              <span className="font-label text-[15px] font-semibold">
                {submitting
                  ? 'Procesando...'
                  : mode === 'login'
                    ? 'Entrar a mi cuenta'
                    : 'Crear cuenta gratis'}
              </span>
            </button>
          </form>
        </article>
      </div>
    </section>
  );
};
