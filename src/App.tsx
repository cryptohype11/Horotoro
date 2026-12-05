import { FormEvent, Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, Loader2 } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { AuthFormErrors, AuthMode, UserAccount } from './types/auth';
import { translations } from './i18n/translations';
import { GlassInput } from './components/GlassInput';
import { GlassCheckbox } from './components/GlassCheckbox';

const TermsModal = lazy(() =>
  import('./components/TermsModal').then((m) => ({ default: m.TermsModal }))
);
const ForgotPasswordModal = lazy(() =>
  import('./components/ForgotPasswordModal').then((m) => ({ default: m.ForgotPasswordModal }))
);
import { EcoVoltDashboard } from './components/dashboard/EcoVoltDashboard';
import {
  deriveReferralCode,
  fetchUserAccountFromSupabase,
  isSupabaseConfigured,
  isValidStrictComEmail,
  normalizeInviteCodeInput,
  signInWithSupabase,
  signUpWithSupabase,
  supabase,
  verifyAndUpdateLoginPasswordInSupabase,
} from './lib/supabase';
import { clearPersistedDashboardNav } from './lib/navPersistence';

const AUTH_MODE_SESSION_KEY = 'equinix_auth_mode_v1';
const CACHED_ACCOUNT_KEY = 'equinix_cached_account_v1';

const STORAGE_ACCOUNTS_KEY = 'sobuj_prantor_accounts_v1';
const STORAGE_REMEMBER_KEY = 'sobuj_prantor_remembered_user_v1';
const STORAGE_SESSION_KEY = 'sobuj_prantor_active_user_id_v1';

function hasSupabaseAuthSessionHint(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const hash = window.location.hash.toLowerCase();
    const search = window.location.search.toLowerCase();
    if (
      hash.includes('access_token=') ||
      hash.includes('refresh_token=') ||
      hash.includes('type=recovery') ||
      search.includes('code=')
    ) {
      return true;
    }
    for (let i = 0; i < localStorage.length; i += 1) {
      const key = localStorage.key(i);
      if (key && key.startsWith('sb-') && key.endsWith('-auth-token')) {
        const val = localStorage.getItem(key);
        if (val && val.includes('access_token')) return true;
      }
    }
  } catch {
    // Ignore storage access issues
  }
  return false;
}

function loadCachedSupabaseAccount(): UserAccount | null {
  if (!isSupabaseConfigured || typeof window === 'undefined') return null;
  if (!hasSupabaseAuthSessionHint()) return null;
  try {
    const raw = localStorage.getItem(CACHED_ACCOUNT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<UserAccount>;
    if (typeof parsed.id === 'string' && typeof parsed.username === 'string' && typeof parsed.email === 'string') {
      return {
        id: parsed.id,
        username: parsed.username,
        email: parsed.email,
        password: '',
        withdrawalPassword: '',
        referralCode: typeof parsed.referralCode === 'string' ? parsed.referralCode : '',
        isAdmin: Boolean(parsed.isAdmin),
        createdAt: typeof parsed.createdAt === 'string' ? parsed.createdAt : new Date().toISOString(),
      };
    }
  } catch {
    // Ignore parse errors
  }
  return null;
}

function saveCachedSupabaseAccount(account: UserAccount | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (!account) {
      localStorage.removeItem(CACHED_ACCOUNT_KEY);
      return;
    }
    localStorage.setItem(
      CACHED_ACCOUNT_KEY,
      JSON.stringify({
        id: account.id,
        username: account.username,
        email: account.email,
        referralCode: account.referralCode ?? '',
        isAdmin: Boolean(account.isAdmin),
        createdAt: account.createdAt,
      })
    );
  } catch {
    // Ignore storage quota errors
  }
}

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
  const [initialInviteCode] = useState(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      return (params.get('invite') || params.get('ref') || '').trim().toUpperCase();
    } catch {
      return '';
    }
  });
  const [mode, setMode] = useState<AuthMode>(() => {
    if (initialInviteCode) return 'register';
    try {
      const saved = sessionStorage.getItem(AUTH_MODE_SESSION_KEY);
      return saved === 'register' || saved === 'login' ? saved : 'login';
    } catch {
      return 'login';
    }
  });
  const [accounts, setAccounts] = useState<UserAccount[]>(() => loadStoredAccounts());
  const [activeUserId, setActiveUserId] = useState<string | null>(() => {
    if (isSupabaseConfigured) return null;
    try {
      return localStorage.getItem(STORAGE_SESSION_KEY);
    } catch {
      return null;
    }
  });
  const [initialCachedAccount] = useState<UserAccount | null>(() => loadCachedSupabaseAccount());
  const [supabaseAccount, setSupabaseAccount] = useState<UserAccount | null>(initialCachedAccount);
  const [isAuthChecking, setIsAuthChecking] = useState<boolean>(
    () => isSupabaseConfigured && !initialCachedAccount && hasSupabaseAuthSessionHint()
  );
  const [recoveryOpen, setRecoveryOpen] = useState(false);
  const [infoNotice, setInfoNotice] = useState<string | null>(null);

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
  const [inviteCode, setInviteCode] = useState(initialInviteCode);
  const [rememberMe, setRememberMe] = useState(true);
  const [agreedTerms, setAgreedTerms] = useState(true);
  const [errors, setErrors] = useState<AuthFormErrors>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const isAuthSubmissionRef = useRef(false);

  // Modals
  const [termsOpen, setTermsOpen] = useState(false);
  const [forgotOpen, setForgotOpen] = useState(false);

  const t = translations.bn;

  useEffect(() => {
    document.documentElement.lang = 'bn';
  }, []);

  useEffect(() => {
    if (isSupabaseConfigured) return;
    try {
      localStorage.setItem(STORAGE_ACCOUNTS_KEY, JSON.stringify(accounts));
    } catch {
      // Ignore storage quota errors
    }
  }, [accounts]);

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) {
      setIsAuthChecking(false);
      return;
    }

    let cancelled = false;

    const hydrateSessionUser = async (
      user: { id: string; email?: string; user_metadata?: Record<string, unknown>; created_at?: string } | null
    ) => {
      if (!user) {
        if (!cancelled) {
          setSupabaseAccount(null);
          saveCachedSupabaseAccount(null);
          setIsAuthChecking(false);
        }
        return;
      }

      const meta = (user.user_metadata ?? {}) as Record<string, string | undefined>;
      const profile = await fetchUserAccountFromSupabase(user.id, {
        username: meta.username,
        email: user.email,
        withdrawalPassword: meta.withdrawal_password,
        inviteCode: meta.invite_code,
        createdAt: user.created_at,
      });

      if (!cancelled) {
        setSupabaseAccount(profile);
        saveCachedSupabaseAccount(profile);
        setIsAuthChecking(false);
      }
    };

    supabase.auth
      .getSession()
      .then(({ data }) => hydrateSessionUser(data.session?.user ?? null))
      .catch(() => {
        if (!cancelled) setIsAuthChecking(false);
      });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'INITIAL_SESSION') {
        return;
      }
      if (event === 'PASSWORD_RECOVERY') {
        setRecoveryOpen(true);
        setForgotOpen(true);
        return;
      }
      if (event === 'SIGNED_OUT') {
        if (!cancelled) {
          setSupabaseAccount(null);
          saveCachedSupabaseAccount(null);
          setIsAuthChecking(false);
        }
        return;
      }
      if (session?.user) {
        if (isAuthSubmissionRef.current) {
          return;
        }
        void hydrateSessionUser(session.user);
      }
    });

    return () => {
      cancelled = true;
      subscription.unsubscribe();
    };
  }, []);

  const activeAccount = useMemo(() => {
    if (isSupabaseConfigured) return supabaseAccount;
    return accounts.find((acc) => acc.id === activeUserId) ?? null;
  }, [accounts, activeUserId, supabaseAccount]);

  const switchMode = (nextMode: AuthMode) => {
    setMode(nextMode);
    try {
      sessionStorage.setItem(AUTH_MODE_SESSION_KEY, nextMode);
    } catch {
      // Ignore storage errors
    }
    setErrors({});
    setInfoNotice(null);
    setPassword('');
    setWithdrawalPassword('');
  };

  const clearFieldError = (field: keyof AuthFormErrors) => {
    if (errors[field] || errors.general) {
      setErrors((prev) => ({ ...prev, [field]: undefined, general: undefined }));
    }
    if (infoNotice) {
      setInfoNotice(null);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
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
      } else if (!isValidStrictComEmail(trimmedEmail)) {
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
    setInfoNotice(null);

    if (isSupabaseConfigured) {
      isAuthSubmissionRef.current = true;
      try {
        if (mode === 'register') {
          const normalizedInvite = normalizeInviteCodeInput(inviteCode);
          const result = await signUpWithSupabase({
            username: trimmedUser,
            email: trimmedEmail,
            password,
            withdrawalPassword: withdrawalPassword.trim(),
            inviteCode: normalizedInvite || undefined,
          });

          if (result.errorMessage) {
            setErrors({
              [result.errorField ?? 'general']: result.errorMessage,
            });
            setIsSubmitting(false);
            return;
          }

          if (result.needsEmailConfirmation) {
            setInfoNotice(
              'নিবন্ধন সম্পন্ন হয়েছে! অনুগ্রহ করে আপনার ইমেইলের ইনবক্স বা স্প্যাম ফোল্ডার থেকে ভেরিফিকেশন লিংকে ক্লিক করে তারপর লগইন করুন।'
            );
            setMode('login');
            setPassword('');
            setWithdrawalPassword('');
            setIsSubmitting(false);
            return;
          }

          if (result.account) {
            setSupabaseAccount(result.account);
            try {
              localStorage.setItem(STORAGE_REMEMBER_KEY, result.account.username);
            } catch {
              // Ignore storage errors
            }
            setPassword('');
            setWithdrawalPassword('');
          }
          setIsSubmitting(false);
          return;
        }

        const signInResult = await signInWithSupabase({
          identifier: trimmedUser,
          password,
        });

        if (signInResult.errorMessage || !signInResult.account) {
          setErrors({
            general: signInResult.errorMessage ?? t.errors.invalidCredentials,
          });
          setIsSubmitting(false);
          return;
        }

        setSupabaseAccount(signInResult.account);
        try {
          if (rememberMe) {
            localStorage.setItem(STORAGE_REMEMBER_KEY, signInResult.account.username);
          } else {
            localStorage.removeItem(STORAGE_REMEMBER_KEY);
          }
        } catch {
          // Ignore storage errors
        }
        setPassword('');
        setIsSubmitting(false);
        return;
      } catch {
        setErrors({
          general: 'সার্ভারের সাথে সংযোগ করতে সমস্যা হয়েছে। কিছুক্ষণ পর আবার চেষ্টা করুন।',
        });
        setIsSubmitting(false);
        return;
      } finally {
        isAuthSubmissionRef.current = false;
      }
    }

    // Local fallback mode when Supabase env vars are not configured
    window.setTimeout(() => {
      if (mode === 'register') {
        const duplicateUsername = accounts.some(
          (acc) => acc.username.trim().toLowerCase() === trimmedUser.toLowerCase()
        );
        if (duplicateUsername) {
          setErrors({ username: t.errors.usernameExists });
          setIsSubmitting(false);
          return;
        }

        const duplicateEmail = accounts.some(
          (acc) => acc.email.trim().toLowerCase() === trimmedEmail.toLowerCase()
        );
        if (duplicateEmail) {
          setErrors({ email: t.errors.emailExists });
          setIsSubmitting(false);
          return;
        }

        const newId = crypto.randomUUID ? crypto.randomUUID() : `usr_${Date.now()}`;
        const created: UserAccount = {
          id: newId,
          username: trimmedUser,
          email: trimmedEmail.toLowerCase(),
          password,
          withdrawalPassword: withdrawalPassword.trim(),
          referralCode: deriveReferralCode(newId),
          isAdmin: false,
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

  const handleUpdateLoginPassword = async (
    currentLoginPassword: string,
    newLoginPassword: string
  ): Promise<{ ok: boolean; error?: string }> => {
    if (!activeAccount) {
      return { ok: false, error: 'কোনো সক্রিয় অ্যাকাউন্ট পাওয়া যায়নি।' };
    }

    if (newLoginPassword.length < 6) {
      return { ok: false, error: 'নতুন লগইন পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।' };
    }
    if (newLoginPassword === currentLoginPassword) {
      return { ok: false, error: 'নতুন লগইন পাসওয়ার্ড বর্তমান পাসওয়ার্ড থেকে আলাদা হতে হবে।' };
    }
    if (
      activeAccount.withdrawalPassword &&
      newLoginPassword.trim() === activeAccount.withdrawalPassword.trim()
    ) {
      return { ok: false, error: 'লগইন পাসওয়ার্ড এবং উত্তোলন পাসওয়ার্ড একই হবে না।' };
    }

    if (isSupabaseConfigured) {
      return await verifyAndUpdateLoginPasswordInSupabase({
        email: activeAccount.email,
        currentLoginPassword,
        newLoginPassword,
        withdrawalPassword: activeAccount.withdrawalPassword,
      });
    }

    if (currentLoginPassword !== activeAccount.password) {
      return { ok: false, error: 'বর্তমান লগইন পাসওয়ার্ড সঠিক নয়।' };
    }

    setAccounts((prev) =>
      prev.map((acc) =>
        acc.id === activeAccount.id ? { ...acc, password: newLoginPassword } : acc
      )
    );
    return { ok: true };
  };

  const handleLogout = async () => {
    const logoutUserId = activeAccount?.id;
    if (isSupabaseConfigured && supabase) {
      try {
        await supabase.auth.signOut();
      } catch {
        // Ignore signOut network errors
      }
      setSupabaseAccount(null);
    }
    clearPersistedDashboardNav(logoutUserId);
    saveCachedSupabaseAccount(null);
    setActiveUserId(null);
    setMode('login');
    setPassword('');
    setErrors({});
    setInfoNotice(null);
    try {
      sessionStorage.removeItem(AUTH_MODE_SESSION_KEY);
      localStorage.removeItem(STORAGE_SESSION_KEY);
    } catch {
      // Ignore storage errors
    }
  };

  if (isAuthChecking) {
    return (
      <div className="flex min-h-[100dvh] w-full items-center justify-center bg-white text-[#14171f]">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="h-7 w-7 animate-spin text-[#0d192b]" aria-hidden="true" />
          <p className="text-sm font-medium text-[#6b7280]">অ্যাকাউন্ট লোড হচ্ছে...</p>
        </div>
      </div>
    );
  }

  if (activeAccount && !recoveryOpen) {
    return (
      <EcoVoltDashboard
        account={activeAccount}
        onUpdateLoginPassword={handleUpdateLoginPassword}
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

          {/* Clean Rounded Equinix Brand Banner */}
          <div className="mx-auto mt-4 mb-6 w-full max-w-[260px] overflow-hidden rounded-[12px] border border-[#e5e7eb] bg-[#f8fafc]">
            <img
              src="./assets/aistudio/b82c9f3b339abf08fffa7639d049d843_500de122.webp"
              alt="Equinix ডাটা সেন্টার প্ল্যাটফর্ম"
              width={736}
              height={368}
              loading="eager"
              decoding="async"
              fetchPriority="high"
              referrerPolicy="no-referrer"
              className="aspect-[2/1] w-full object-cover object-center"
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
              {/* Info Notice (e.g. Email Verification Needed) */}
              {infoNotice && (
                <div
                  role="status"
                  className="mb-3.5 flex items-start gap-2 rounded-[8px] border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-[13px] leading-snug text-emerald-800"
                >
                  <CheckCircle2
                    className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600"
                    aria-hidden="true"
                  />
                  <span>{infoNotice}</span>
                </div>
              )}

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

                {mode === 'register' && (
                  <GlassInput
                    value={inviteCode}
                    onChange={(val) => {
                      const next =
                        val.includes('invite=') || val.includes('ref=')
                          ? normalizeInviteCodeInput(val)
                          : val.toUpperCase();
                      setInviteCode(next);
                      clearFieldError('inviteCode');
                    }}
                    placeholder="আমন্ত্রণ কোড (ঐচ্ছিক)"
                    autoComplete="off"
                    error={errors.inviteCode}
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
      <Suspense fallback={null}>
        {termsOpen && (
          <TermsModal
            open={termsOpen}
            onClose={() => setTermsOpen(false)}
            onAccept={() => {
              setAgreedTerms(true);
              clearFieldError('terms');
            }}
            t={t.termsModal}
          />
        )}

        {forgotOpen && (
          <ForgotPasswordModal
            open={forgotOpen}
            onClose={() => {
              setForgotOpen(false);
              setRecoveryOpen(false);
            }}
            accounts={accounts}
            onResetPassword={handleResetPassword}
            recoveryMode={recoveryOpen}
            onRecoveryComplete={() => setRecoveryOpen(false)}
            t={t}
          />
        )}
      </Suspense>
    </div>
  );
}
