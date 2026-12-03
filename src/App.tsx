import { FormEvent, useEffect, useMemo, useState } from 'react';
import { AlertCircle, Loader2, Lock, Mail, User } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { AuthFormErrors, AuthMode, UserAccount } from './types/auth';
import { translations } from './i18n/translations';
import { EmeraldHillsBackdrop } from './components/EmeraldHillsBackdrop';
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
      } else if (withdrawalPassword.trim().length < 4) {
        nextErrors.withdrawalPassword = t.errors.withdrawalMin;
      } else if (withdrawalPassword.trim() === password) {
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
    <div className="relative flex min-h-screen w-full items-center justify-center overflow-x-hidden px-5 py-6 text-white selection:bg-[#49e656]/40 selection:text-white">
      <EmeraldHillsBackdrop />

      <main className="relative z-10 flex w-full items-center justify-center">
        <section className="w-full max-w-[404px]">
            <div className="glass-card overflow-hidden rounded-[26px]">
              {/* Top Evergreen Ship Banner */}
              <div className="relative aspect-[16/9] w-full overflow-hidden border-b border-white/20">
                <img
                  src="./assets/aistudio/images__6__d9867b2c.jpeg"
                  alt="এভারগ্রিন কন্টেইনার জাহাজ"
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover object-[center_62%]"
                />
              </div>

              <div className="px-7 pb-8 pt-5 sm:px-8 sm:pb-9 sm:pt-6">
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={mode}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                >
                  {/* Title & Subtitle */}
                  <div className="mb-6">
                    <h1 className="text-[34px] font-bold leading-[1.12] tracking-tight text-white drop-shadow-[0_2px_10px_rgba(0,0,0,0.16)] sm:text-[38px]">
                      {mode === 'login' ? t.loginTitle : t.registerTitle}
                    </h1>
                    <p className="mt-1.5 text-[16px] font-normal text-white/95 drop-shadow-[0_1px_4px_rgba(0,0,0,0.2)]">
                      {mode === 'login' ? t.loginSubtitle : t.registerSubtitle}
                    </p>
                  </div>

                  {/* General Auth Error */}
                  {errors.general && (
                    <div
                      role="alert"
                      className="mb-4 flex items-start gap-2.5 rounded-[14px] border border-rose-300/70 bg-rose-950/45 px-4 py-3 text-[13.5px] leading-snug text-rose-100"
                    >
                      <AlertCircle
                        className="mt-0.5 h-4 w-4 shrink-0 text-rose-300"
                        aria-hidden="true"
                      />
                      <span>{errors.general}</span>
                    </div>
                  )}

                  {/* Form */}
                  <form onSubmit={handleSubmit} noValidate className="space-y-4">
                    <GlassInput
                      icon={<User className="h-[22px] w-[22px]" strokeWidth={1.65} />}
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
                        icon={<Mail className="h-[22px] w-[22px]" strokeWidth={1.65} />}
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
                      icon={<Lock className="h-[22px] w-[22px]" strokeWidth={1.65} />}
                      type="password"
                      value={password}
                      onChange={(val) => {
                        setPassword(val);
                        clearFieldError('password');
                      }}
                      placeholder={t.passwordPlaceholder}
                      autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                      error={errors.password}
                      showPasswordLabel={t.showPassword}
                      hidePasswordLabel={t.hidePassword}
                      disabled={isSubmitting}
                    />

                    {mode === 'register' && (
                      <GlassInput
                        icon={<Lock className="h-[22px] w-[22px]" strokeWidth={1.65} />}
                        type="password"
                        value={withdrawalPassword}
                        onChange={(val) => {
                          setWithdrawalPassword(val);
                          clearFieldError('withdrawalPassword');
                        }}
                        placeholder={t.withdrawalPasswordPlaceholder}
                        autoComplete="new-password"
                        error={errors.withdrawalPassword}
                        showPasswordLabel={t.showPassword}
                        hidePasswordLabel={t.hidePassword}
                        disabled={isSubmitting}
                      />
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
                          className="min-h-[44px] cursor-pointer text-right text-[14.5px] font-semibold text-[#29f24a] drop-shadow-[0_1px_3px_rgba(0,0,0,0.28)] transition-colors hover:text-[#6cff83] focus-visible:outline-none focus-visible:underline whitespace-nowrap shrink-0"
                        >
                          {t.forgotPassword}
                        </button>
                      </div>
                    ) : (
                      <div className="space-y-1.5 pt-1">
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
                            className="cursor-pointer font-bold text-[#29f24a] underline-offset-4 drop-shadow-[0_1px_3px_rgba(0,0,0,0.28)] transition-colors hover:text-[#6cff83] hover:underline focus-visible:outline-none focus-visible:underline"
                          >
                            {t.termsLink}
                          </button>
                          <span>{t.termsSuffix}</span>
                        </GlassCheckbox>

                        {errors.terms && (
                          <p
                            role="alert"
                            className="flex items-center gap-1.5 pl-1 text-[13px] font-medium text-rose-100 drop-shadow-[0_1px_2px_rgba(0,0,0,0.45)]"
                          >
                            <AlertCircle
                              className="h-3.5 w-3.5 shrink-0 text-rose-300"
                              aria-hidden="true"
                            />
                            <span>{errors.terms}</span>
                          </p>
                        )}
                      </div>
                    )}

                    {/* Primary Lime-to-Emerald Gradient CTA Button */}
                    <div className="pt-2">
                      <button
                        type="submit"
                        disabled={isSubmitting}
                        className="btn-emerald-gradient flex h-[56px] w-full cursor-pointer items-center justify-center gap-2 rounded-[16px] text-[20px] font-bold tracking-wide text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white disabled:cursor-wait disabled:opacity-80"
                      >
                        {isSubmitting ? (
                          <>
                            <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
                            <span className="text-[16px] font-semibold">{t.submitting}</span>
                          </>
                        ) : mode === 'login' ? (
                          t.loginButton
                        ) : (
                          t.registerButton
                        )}
                      </button>
                    </div>
                  </form>

                  {/* Hairline Divider & Mode Switch */}
                  <div className="mt-7 flex items-center gap-3">
                    <span className="h-px flex-1 bg-white/45" aria-hidden="true" />
                    <div className="flex items-center gap-1.5 text-[15px] text-white drop-shadow-[0_1px_3px_rgba(0,0,0,0.24)]">
                      <span>{mode === 'login' ? t.noAccountPrompt : t.haveAccountPrompt}</span>
                      <button
                        type="button"
                        onClick={() => switchMode(mode === 'login' ? 'register' : 'login')}
                        className="min-h-[44px] cursor-pointer font-bold text-[#29f24a] transition-colors hover:text-[#6cff83] focus-visible:outline-none focus-visible:underline whitespace-nowrap shrink-0"
                      >
                        {mode === 'login' ? t.registerNowLink : t.loginNowLink}
                      </button>
                    </div>
                    <span className="h-px flex-1 bg-white/45" aria-hidden="true" />
                  </div>
                </motion.div>
              </AnimatePresence>
              </div>
            </div>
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
