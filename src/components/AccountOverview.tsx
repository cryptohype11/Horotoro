import { FormEvent, useState } from 'react';
import {
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  LogOut,
  Mail,
  ShieldCheck,
  User,
} from 'lucide-react';
import { motion } from 'motion/react';
import { Language, UserAccount } from '../types/auth';
import { TranslationBundle } from '../i18n/translations';
import { GlassInput } from './GlassInput';

interface AccountOverviewProps {
  account: UserAccount;
  lang: Language;
  t: TranslationBundle;
  onUpdateWithdrawalPassword: (newWithdrawalPassword: string) => void;
  onLogout: () => void;
}

export function AccountOverview({
  account,
  lang,
  t,
  onUpdateWithdrawalPassword,
  onLogout,
}: AccountOverviewProps) {
  const [showVerifyBox, setShowVerifyBox] = useState(false);
  const [verifyPassword, setVerifyPassword] = useState('');
  const [verifyError, setVerifyError] = useState('');
  const [withdrawalRevealed, setWithdrawalRevealed] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newWithdrawal, setNewWithdrawal] = useState('');
  const [updateError, setUpdateError] = useState('');
  const [updateSuccess, setUpdateSuccess] = useState(false);

  const formattedDate = new Intl.DateTimeFormat(lang === 'bn' ? 'bn-BD' : 'en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  }).format(new Date(account.createdAt));

  const handleToggleReveal = () => {
    if (withdrawalRevealed) {
      setWithdrawalRevealed(false);
      setShowVerifyBox(false);
      setVerifyPassword('');
      setVerifyError('');
      return;
    }
    setShowVerifyBox((prev) => !prev);
    setVerifyError('');
  };

  const handleVerifySubmit = (e: FormEvent) => {
    e.preventDefault();
    if (verifyPassword !== account.password) {
      setVerifyError(t.dashboard.verifyError);
      return;
    }
    setVerifyError('');
    setVerifyPassword('');
    setShowVerifyBox(false);
    setWithdrawalRevealed(true);
  };

  const handleUpdateSubmit = (e: FormEvent) => {
    e.preventDefault();
    setUpdateSuccess(false);
    if (currentPassword !== account.password) {
      setUpdateError(t.dashboard.verifyError);
      return;
    }
    if (!/^\d{6}$/.test(newWithdrawal.trim())) {
      setUpdateError(t.errors.withdrawalMin);
      return;
    }
    if (
      newWithdrawal.trim() === account.password.trim() ||
      newWithdrawal.trim() === currentPassword.trim()
    ) {
      setUpdateError(t.errors.withdrawalSame);
      return;
    }
    onUpdateWithdrawalPassword(newWithdrawal.trim());
    setCurrentPassword('');
    setNewWithdrawal('');
    setUpdateError('');
    setUpdateSuccess(true);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
      className="glass-card mx-auto w-full max-w-2xl rounded-[28px] p-6 sm:p-9"
    >
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-white/20 pb-6">
        <div className="flex items-center gap-4">
          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#c6db11] via-[#54c83a] to-[#08b47c] text-white shadow-lg">
            <ShieldCheck className="h-7 w-7" strokeWidth={2} />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
              {t.dashboard.welcomePrefix} {account.username}
            </h1>
            <p className="mt-1 text-[15px] text-white/85">{t.dashboard.subtitle}</p>
          </div>
        </div>

        <button
          type="button"
          onClick={onLogout}
          className="flex h-[44px] cursor-pointer items-center gap-2 rounded-xl border border-white/35 bg-black/20 px-4 text-sm font-semibold text-white transition-colors hover:bg-black/35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7ce83b] whitespace-nowrap shrink-0"
        >
          <LogOut className="h-4 w-4" />
          <span>{t.dashboard.logoutBtn}</span>
        </button>
      </div>

      <div className="mt-6 grid gap-8 md:grid-cols-2">
        {/* Account Details Column */}
        <section className="space-y-4">
          <h2 className="text-base font-semibold text-[#96f55d]">{t.dashboard.accountInfoTitle}</h2>

          <dl className="divide-y divide-white/15">
            <div className="flex items-center justify-between gap-3 py-3">
              <dt className="flex items-center gap-2 text-sm text-white/75">
                <User className="h-4 w-4 text-white/70" aria-hidden="true" />
                <span>{t.dashboard.usernameLabel}</span>
              </dt>
              <dd className="text-sm font-semibold text-white">{account.username}</dd>
            </div>

            <div className="flex items-center justify-between gap-3 py-3">
              <dt className="flex items-center gap-2 text-sm text-white/75">
                <Mail className="h-4 w-4 text-white/70" aria-hidden="true" />
                <span>{t.dashboard.emailLabel}</span>
              </dt>
              <dd className="truncate text-sm font-semibold text-white">{account.email}</dd>
            </div>

            <div className="flex items-center justify-between gap-3 py-3">
              <dt className="text-sm text-white/75">{t.dashboard.joinedLabel}</dt>
              <dd className="text-sm font-medium text-white tabular-nums">{formattedDate}</dd>
            </div>

            <div className="py-3">
              <div className="flex items-center justify-between gap-3">
                <dt className="flex items-center gap-2 text-sm text-white/75">
                  <KeyRound className="h-4 w-4 text-white/70" aria-hidden="true" />
                  <span>{t.dashboard.withdrawalLabel}</span>
                </dt>
                <div className="flex items-center gap-2">
                  <dd className="font-mono text-sm font-semibold tracking-wider text-white">
                    {withdrawalRevealed ? account.withdrawalPassword : '••••••••'}
                  </dd>
                  <button
                    type="button"
                    onClick={handleToggleReveal}
                    className="flex h-[36px] cursor-pointer items-center gap-1 rounded-lg border border-white/25 px-2.5 text-xs font-medium text-[#7ff45c] transition-colors hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7ce83b] whitespace-nowrap shrink-0"
                  >
                    {withdrawalRevealed ? (
                      <>
                        <EyeOff className="h-3.5 w-3.5" />
                        <span>{t.dashboard.hideWithdrawal}</span>
                      </>
                    ) : (
                      <>
                        <Eye className="h-3.5 w-3.5" />
                        <span>{t.dashboard.revealWithdrawal}</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              {showVerifyBox && !withdrawalRevealed && (
                <form onSubmit={handleVerifySubmit} className="mt-3 space-y-2.5">
                  <p className="text-xs text-white/80">{t.dashboard.verifyPrompt}</p>
                  <GlassInput
                    icon={<Lock className="h-4 w-4" />}
                    type="password"
                    value={verifyPassword}
                    onChange={(val) => {
                      setVerifyPassword(val);
                      if (verifyError) setVerifyError('');
                    }}
                    placeholder={t.dashboard.verifyPlaceholder}
                    error={verifyError}
                    showPasswordLabel={t.showPassword}
                    hidePasswordLabel={t.hidePassword}
                  />
                  <button
                    type="submit"
                    className="btn-emerald-gradient h-[42px] w-full cursor-pointer rounded-xl text-sm font-semibold text-white"
                  >
                    {t.dashboard.verifyBtn}
                  </button>
                </form>
              )}
            </div>
          </dl>
        </section>

        {/* Update Withdrawal Password Column */}
        <section className="space-y-4">
          <h2 className="text-base font-semibold text-[#96f55d]">
            {t.dashboard.updateSecurityTitle}
          </h2>

          <form onSubmit={handleUpdateSubmit} className="space-y-3.5">
            <GlassInput
              icon={<Lock className="h-4 w-4" />}
              type="password"
              value={currentPassword}
              onChange={(val) => {
                setCurrentPassword(val);
                if (updateError) setUpdateError('');
                if (updateSuccess) setUpdateSuccess(false);
              }}
              placeholder={t.dashboard.currentPasswordPlaceholder}
              showPasswordLabel={t.showPassword}
              hidePasswordLabel={t.hidePassword}
            />

            <GlassInput
              icon={<KeyRound className="h-4 w-4" />}
              type="password"
              inputMode="numeric"
              pattern="[0-9]*"
              maxLength={6}
              value={newWithdrawal}
              onChange={(val) => {
                const digitsOnly = val.replace(/\D/g, '').slice(0, 6);
                setNewWithdrawal(digitsOnly);
                if (digitsOnly && digitsOnly === account.password.trim()) {
                  setUpdateError(t.errors.withdrawalSame);
                } else if (updateError) {
                  setUpdateError('');
                }
                if (updateSuccess) setUpdateSuccess(false);
              }}
              placeholder={t.dashboard.newWithdrawalPlaceholder}
              error={updateError}
              showPasswordLabel={t.showPassword}
              hidePasswordLabel={t.hidePassword}
            />

            {updateSuccess && (
              <p
                role="status"
                className="flex items-center gap-2 text-sm font-medium text-[#84f766]"
              >
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>{t.dashboard.savedSuccess}</span>
              </p>
            )}

            <button
              type="submit"
              className="btn-emerald-gradient h-[48px] w-full cursor-pointer rounded-[14px] text-[15px] font-semibold text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              {t.dashboard.saveChangesBtn}
            </button>
          </form>
        </section>
      </div>
    </motion.div>
  );
}
