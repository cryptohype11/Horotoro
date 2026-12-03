import { FormEvent, useEffect, useMemo, useState } from 'react';
import { AlertCircle, Loader2 } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { AuthFormErrors, AuthMode, UserAccount } from './types/auth';
import { translations } from './i18n/translations';
import { GlassInput } from './components/GlassInput';
import { GlassCheckbox } from './components/GlassCheckbox';
import { TermsModal } from './components/TermsModal';
import { ForgotPasswordModal } from './components/ForgotPasswordModal';
import { EcoVoltDashboard } from './components/dashboard/EcoVoltDashboard';

const STORAGE_ACCOUNTS_KEY = 'sobuj_prantor_accounts_v1';
const STORAGE_REMEMBER_KEY = 'sobuj_prantor_remembered_user_v1';
const STORAGE_SESSION_KEY = 'sobuj_prantor_active_user_id_v1';

function loadStoredAccounts(): UserAccount[] {
  try {
    const raw = localStorage.getItem(STORAGE_ACCOUNTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export default function App() {
  const [mode, setMode] = useState<AuthMode>('login');
  const [accounts, setAccounts] = useState<UserAccount[]>(() => loadStoredAccounts());
  const [activeUserId, setActiveUserId] = useState<string | null>(() => {
    try {
      return localStorage.getItem(STORAGE_SESSION_KEY);
    } catch {
      return null;
    }
  });

  // Form fields
  const [username, setUsername] = useState(() => {
    try {
      return localStorage.getItem(STORAGE_REMEMBER_KEY) ?? '';
    } catch {
      return '';
    }
  });
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [withdrawalPassword, setWithdrawalPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);
  const [agreedTerms, setAgreedTerms] = useState(true);
  const [errors, setErrors] = useState<AuthFormErrors>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Modals
  const [termsOpen, setTermsOpen] = useState(false);
  const [forgotOpen, setForgotOpen] = useState(false);

  const t = translations.bn;

  useEffect(() => {
    document.documentElement.lang = 'bn';
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_ACCOUNTS_KEY, JSON.stringify(accounts));
    } catch {
      // Ignore storage quota errors
    }
  }, [accounts]);

  const activeAccount = useMemo(
    () => accounts.find((acc) => acc.id === activeUserId) ?? null,
    [accounts, activeUserId]
  );

  const switchMode = (nextMode: AuthMode) => {
    setMode(nextMode);
    setErrors({});
    setPassword('');
    setWithdrawalPassword('');
  };

  const clearFieldError = (field: keyof AuthFormErrors) => {
    if (errors[field] || errors.general) {
      setErrors((prev) => ({ ...prev, [field]: undefined, general: undefined }));
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const nextErrors: AuthFormErrors = {};
    const trimmedUser = username.trim();
    const trimmedEmail = email.trim();

    if (!trimmedUser) {
      nextErrors.username = t.errors.usernameRequired;
    } else if (mode === 'register' && trimmedUser.length < 3) {
      nextErrors.username = t.errors.usernameMin;
    }

    if (mode === 'register') {
      if (!trimmedEmail) {
        nextErrors.email = t.errors.emailRequired;
      } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
        nextErrors.email = t.errors.emailInvalid;
      }
    }

    if (!password) {
      nextErrors.password = t.errors.passwordRequired;
    } else if (mode === 'register' && password.length < 6) {
      nextErrors.password = t.errors.passwordMin;
    }

    if (mode === 'register') {
      if (!withdrawalPassword.trim()) {
        nextErrors.withdrawalPassword = t.errors.withdrawalRequired;
      } else if (!/^\d{6}$/.test(withdrawalPassword.trim())) {
        nextErrors.withdrawalPassword = t.errors.withdrawalMin;
      } else if (withdrawalPassword.trim() === password.trim()) {
        nextErrors.withdrawalPassword = t.errors.withdrawalSame;
      }

      if (!agreedTerms) {
        nextErrors.terms = t.errors.termsRequired;
      }
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    setIsSubmitting(true);
    setErrors({});

    window.setTimeout(() => {
      if (mode === 'register') {
        const duplicate = accounts.some(
          (acc) => acc.username.toLowerCase() === trimmedUser.toLowerCase()
        );
        if (duplicate) {
          setErrors({ username: t.errors.usernameExists });
          setIsSubmitting(false);
          return;
        }

        const created: UserAccount = {
          id: crypto.randomUUID ? crypto.randomUUID() : `usr_${Date.now()}`,
          username: trimmedUser,
          email: trimmedEmail,
          password,
          withdrawalPassword: withdrawalPassword.trim(),
          createdAt: new Date().toISOString(),
        };

        setAccounts((prev) => [...prev, created]);
        setActiveUserId(created.id);
        try {
          localStorage.setItem(STORAGE_SESSION_KEY, created.id);
          localStorage.setItem(STORAGE_REMEMBER_KEY, created.username);
        } catch {
          // Ignore storage errors
        }
        setPassword('');
        setWithdrawalPassword('');
        setIsSubmitting(false);
        return;
      }

      const matched = accounts.find(
        (acc) =>
          (acc.username.toLowerCase() === trimmedUser.toLowerCase() ||
            acc.email.toLowerCase() === trimmedUser.toLowerCase()) &&
          acc.password === password
      );

      if (!matched) {
        setErrors({ general: t.errors.invalidCredentials });
        setIsSubmitting(false);
        return;
      }

      setActiveUserId(matched.id);
      try {
        localStorage.setItem(STORAGE_SESSION_KEY, matched.id);
        if (rememberMe) {
          localStorage.setItem(STORAGE_REMEMBER_KEY, matched.username);
        } else {
          localStorage.removeItem(STORAGE_REMEMBER_KEY);
        }
      } catch {
        // Ignore storage errors
      }
      setPassword('');
      setIsSubmitting(false);
    }, 220);
  };

  const handleResetPassword = (accountId: string, newPassword: string) => {
    setAccounts((prev) =>
      prev.map((acc) => (acc.id === accountId ? { ...acc, password: newPassword } : acc))
    );
  };

  const handleUpdateWithdrawalPassword = (newWithdrawalPassword: string) => {
    if (!activeAccount) return;
    setAccounts((prev) =>
      prev.map((acc) =>
        acc.id === activeAccount.id ? { ...acc, withdrawalPassword: newWithdrawalPassword } : acc
      )
    );
  };

  const handleLogout = () => {
    setActiveUserId(null);
    setMode('login');
    setPassword('');
    setErrors({});
    try {
      localStorage.removeItem(STORAGE_SESSION_KEY);
    } catch {
      // Ignore storage errors
    }
  };

  if (activeAccount) {
    return (
      <EcoVoltDashboard
        account={activeAccount}
        onUpdateWithdrawalPassword={handleUpdateWithdrawalPassword}
        onLogout={handleLogout}
      />
    );
  }

  return (
    <div className="flex min-h-[100dvh] w-full flex-col items-center justify-center bg-white px-6 py-8 text-[#111827] selection:bg-[#0d192b]/15 selection:text-[#111827]">
      <main className="w-full max-w-[380px]">
        <section>
          {/* Centered Page Title */}
          <h1 className="text-center text-[22px] font-bold tracking-tight text-[#14171f]">
            {mode === 'login' ? t.loginTitle : t.registerTitle}
          </h1>

          {/* Clean Rounded Ship Photo */}
          <div className="mx-auto mt-4 mb-6 w-full max-w-[260px] overflow-hidden rounded-[12px] border border-[#e5e7eb] bg-[#f8fafc]">
            <img
              src="./assets/aistudio/images__6__d9867b2c.jpeg"
              alt="এভারগ্রিন কন্টেইনার জাহাজ"
              referrerPolicy="no-referrer"
              className="aspect-[16/9.5] w-full object-cover object-[center_62%]"
            />
          </div>

          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={mode}
              initial={{ opacity: 0, y: 5 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -5 }}
              transition={{ duration: 0.15, ease: [0.16, 1, 0.3, 1] }}
            >
              {/* General Auth Error */}
              {errors.general && (
                <div
                  role="alert"
                  className="mb-3.5 flex items-start gap-2 rounded-[8px] border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-[13px] leading-snug text-rose-700"
                >
                  <AlertCircle
                    className="mt-0.5 h-4 w-4 shrink-0 text-rose-600"
                    aria-hidden="true"
                  />
                  <span>{errors.general}</span>
                </div>
              )}

              {/* Form */}
              <form onSubmit={handleSubmit} noValidate className="space-y-3.5">
                <GlassInput
                  value={username}
                  onChange={(val) => {
                    setUsername(val);
                    clearFieldError('username');
                  }}
                  placeholder={t.usernamePlaceholder}
                  autoComplete="username"
                  error={errors.username}
                  disabled={isSubmitting}
                />

                {mode === 'register' && (
                  <GlassInput
                    type="email"
                    value={email}
                    onChange={(val) => {
                      setEmail(val);
                      clearFieldError('email');
                    }}
                    placeholder={t.emailPlaceholder}
                    autoComplete="email"
                    error={errors.email}
                    disabled={isSubmitting}
                  />
                )}

                <GlassInput
                  type="password"
                  value={password}
                  onChange={(val) => {
                    setPassword(val);
                    clearFieldError('password');
                  }}
                  placeholder={mode === 'register' ? 'লগইন পাসওয়ার্ড' : t.passwordPlaceholder}
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  error={errors.password}
                  showPasswordLabel={t.showPassword}
                  hidePasswordLabel={t.hidePassword}
                  disabled={isSubmitting}
                />

                {mode === 'register' && (
                  <div className="space-y-1.5">
                    <GlassInput
                      type="password"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      maxLength={6}
                      value={withdrawalPassword}
                      onChange={(val) => {
                        const digitsOnly = val.replace(/\D/g, '').slice(0, 6);
                        setWithdrawalPassword(digitsOnly);
                        if (digitsOnly && password.trim() && digitsOnly === password.trim()) {
                          setErrors((prev) => ({
                            ...prev,
                            withdrawalPassword: t.errors.withdrawalSame,
                            general: undefined,
                          }));
                        } else {
                          clearFieldError('withdrawalPassword');
                        }
                      }}
                      placeholder="উত্তোলন পাসওয়ার্ড"
                      autoComplete="new-password"
                      error={errors.withdrawalPassword}
                      showPasswordLabel={t.showPassword}
                      hidePasswordLabel={t.hidePassword}
                      disabled={isSubmitting}
                    />
                    <p className="pl-0.5 text-[12px] text-[#7b818c]">
                      উত্তোলন পাসওয়ার্ড ৬ ডিজিটের সংখ্যা হবে এবং লগইন পাসওয়ার্ড থেকে আলাদা হবে
                    </p>
                  </div>
                )}

                {/* Login Options OR Register Terms */}
                {mode === 'login' ? (
                  <div className="flex items-center justify-between gap-2 pt-0.5">
                    <GlassCheckbox checked={rememberMe} onChange={setRememberMe}>
                      {t.rememberMe}
                    </GlassCheckbox>

                    <button
                      type="button"
                      onClick={() => setForgotOpen(true)}
                      className="min-h-[40px] cursor-pointer text-right text-[13px] font-medium text-[#2994c1] transition-colors hover:underline focus-visible:outline-none focus-visible:underline whitespace-nowrap shrink-0"
                    >
                      {t.forgotPassword}
                    </button>
                  </div>
                ) : (
                  <div className="space-y-1.5 pt-0.5">
                    <GlassCheckbox
                      checked={agreedTerms}
                      onChange={(val) => {
                        setAgreedTerms(val);
                        clearFieldError('terms');
                      }}
                      alignTop
                    >
                      <span>{t.termsPrefix}</span>
                      <button
                        type="button"
                        onClick={(ev) => {
                          ev.preventDefault();
                          ev.stopPropagation();
                          setTermsOpen(true);
                        }}
                        className="cursor-pointer font-medium text-[#2994c1] underline-offset-4 transition-colors hover:underline focus-visible:outline-none focus-visible:underline"
                      >
                        {t.termsLink}
                      </button>
                      <span>{t.termsSuffix}</span>
                    </GlassCheckbox>

                    {errors.terms && (
                      <p
                        role="alert"
                        className="flex items-center gap-1.5 pl-0.5 text-[12.5px] font-medium text-rose-600"
                      >
                        <AlertCircle
                          className="h-3.5 w-3.5 shrink-0 text-rose-500"
                          aria-hidden="true"
                        />
                        <span>{errors.terms}</span>
                      </p>
                    )}
                  </div>
                )}

                {/* Solid Deep-Navy Primary CTA Button */}
                <div className="pt-2">
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="flex h-[50px] w-full cursor-pointer items-center justify-center gap-2 rounded-[8px] bg-[#0d192b] text-[15.5px] font-semibold text-white transition-colors hover:bg-[#16253c] active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0d192b] focus-visible:ring-offset-2 disabled:cursor-wait disabled:opacity-80"
                  >
                    {isSubmitting ? (
                      <>
                        <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
                        <span className="text-[14.5px] font-medium">{t.submitting}</span>
                      </>
                    ) : mode === 'login' ? (
                      t.loginButton
                    ) : (
                      'নিবন্ধন'
                    )}
                  </button>
                </div>
              </form>

              {/* Centered Mode Switch Link */}
              <div className="mt-5 text-center">
                <button
                  type="button"
                  onClick={() => switchMode(mode === 'login' ? 'register' : 'login')}
                  className="inline-flex min-h-[40px] cursor-pointer items-center text-[13.5px] font-medium text-[#2994c1] transition-colors hover:underline focus-visible:outline-none focus-visible:underline whitespace-nowrap"
                >
                  {mode === 'login' ? 'নতুন অ্যাকাউন্ট? নিবন্ধন করুন' : 'ইতিমধ্যে নিবন্ধিত'}
                </button>
              </div>
            </motion.div>
          </AnimatePresence>
        </section>
      </main>

      {/* Modals */}
      <TermsModal
        open={termsOpen}
        onClose={() => setTermsOpen(false)}
        onAccept={() => {
          setAgreedTerms(true);
          clearFieldError('terms');
        }}
        t={t.termsModal}
      />

      <ForgotPasswordModal
        open={forgotOpen}
        onClose={() => setForgotOpen(false)}
        accounts={accounts}
        onResetPassword={handleResetPassword}
        t={t}
      />
    </div>
  );
}
