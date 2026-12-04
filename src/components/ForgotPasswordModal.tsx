import { FormEvent, useEffect, useState } from 'react';
import { CheckCircle2, KeyRound, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { TranslationBundle } from '../i18n/translations';
import { UserAccount } from '../types/auth';
import { GlassInput } from './GlassInput';
import {
  isSupabaseConfigured,
  sendPasswordResetViaSupabase,
  supabase,
} from '../lib/supabase';

interface ForgotPasswordModalProps {
  open: boolean;
  onClose: () => void;
  accounts: UserAccount[];
  onResetPassword: (accountId: string, newPassword: string) => void;
  recoveryMode?: boolean;
  onRecoveryComplete?: () => void;
  t: TranslationBundle;
}

export function ForgotPasswordModal({
  open,
  onClose,
  accounts,
  onResetPassword,
  recoveryMode = false,
  onRecoveryComplete,
  t,
}: ForgotPasswordModalProps) {
  const [step, setStep] = useState<'lookup' | 'reset' | 'done'>(
    recoveryMode ? 'reset' : 'lookup'
  );
  const [identifier, setIdentifier] = useState('');
  const [matchedAccount, setMatchedAccount] = useState<UserAccount | null>(null);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [isBusy, setIsBusy] = useState(false);
  const [customDoneMessage, setCustomDoneMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!open) {
      setStep('lookup');
      setIdentifier('');
      setMatchedAccount(null);
      setNewPassword('');
      setConfirmPassword('');
      setError('');
      setIsBusy(false);
      setCustomDoneMessage(null);
      return;
    }
    if (recoveryMode) {
      setStep('reset');
    }
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, recoveryMode, onClose]);

  const handleLookup = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = identifier.trim();
    if (!trimmed) {
      setError('অনুগ্রহ করে ইউজার নাম বা ইমেইল লিখুন।');
      return;
    }

    if (isSupabaseConfigured) {
      setIsBusy(true);
      setError('');
      const res = await sendPasswordResetViaSupabase(trimmed);
      setIsBusy(false);
      if (!res.ok) {
        setError(res.error ?? t.forgotModal.notFound);
        return;
      }
      setCustomDoneMessage(
        'আপনার নিবন্ধিত ইমেইলে পাসওয়ার্ড রিসেট লিংক পাঠানো হয়েছে। ইমেইলের লিংকে ক্লিক করে নতুন পাসওয়ার্ড সেট করুন।'
      );
      setStep('done');
      return;
    }

    const cleaned = trimmed.toLowerCase();
    const found = accounts.find(
      (acc) => acc.username.toLowerCase() === cleaned || acc.email.toLowerCase() === cleaned
    );
    if (!found) {
      setError(t.forgotModal.notFound);
      return;
    }
    setError('');
    setMatchedAccount(found);
    setStep('reset');
  };

  const handleReset = async (e: FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 6) {
      setError(t.errors.passwordMin);
      return;
    }
    if (newPassword !== confirmPassword) {
      setError(t.forgotModal.mismatch);
      return;
    }

    if (recoveryMode && isSupabaseConfigured && supabase) {
      setIsBusy(true);
      setError('');
      const { error: updateErr } = await supabase.auth.updateUser({
        password: newPassword,
      });
      setIsBusy(false);
      if (updateErr) {
        setError('পাসওয়ার্ড হালনাগাদ করা যায়নি। আবার চেষ্টা করুন।');
        return;
      }
      onRecoveryComplete?.();
      setCustomDoneMessage(t.forgotModal.successMessage);
      setStep('done');
      return;
    }

    if (!matchedAccount) return;
    if (newPassword.trim() === matchedAccount.withdrawalPassword) {
      setError(t.errors.withdrawalSame);
      return;
    }
    onResetPassword(matchedAccount.id, newPassword);
    setError('');
    setStep('done');
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-[2px]"
          onClick={onClose}
          role="dialog"
          aria-modal="true"
          aria-labelledby="forgot-modal-title"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.97, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 10 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md overflow-hidden rounded-[12px] border border-[#e5e7eb] bg-white p-6 text-[#111827] shadow-[0_20px_50px_rgba(0,0,0,0.16)]"
          >
            <div className="mb-5 flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#eef6fb] text-[#2994c1]">
                  <KeyRound className="h-5 w-5" />
                </div>
                <div>
                  <h2 id="forgot-modal-title" className="text-[18px] font-bold tracking-tight">
                    {t.forgotModal.title}
                  </h2>
                  <p className="mt-0.5 text-[13px] text-[#6b7280]">{t.forgotModal.subtitle}</p>
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label={t.forgotModal.close}
                className="flex h-[40px] w-[40px] shrink-0 cursor-pointer items-center justify-center rounded-lg text-[#6b7280] transition-colors hover:bg-[#f3f4f6] hover:text-[#111827] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0d192b]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {step === 'lookup' && (
              <form onSubmit={handleLookup} className="space-y-3.5">
                <GlassInput
                  value={identifier}
                  onChange={(val) => {
                    setIdentifier(val);
                    if (error) setError('');
                  }}
                  placeholder={t.forgotModal.identifierPlaceholder}
                  error={error}
                  disabled={isBusy}
                />
                <button
                  type="submit"
                  disabled={isBusy}
                  className="h-[48px] w-full cursor-pointer rounded-[8px] bg-[#0d192b] text-[15px] font-semibold text-white transition-colors hover:bg-[#172740] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0d192b] disabled:opacity-70"
                >
                  {isBusy
                    ? 'অপেক্ষা করুন...'
                    : isSupabaseConfigured
                      ? 'রিসেট লিংক পাঠান'
                      : t.forgotModal.findAccountBtn}
                </button>
              </form>
            )}

            {step === 'reset' && (matchedAccount || recoveryMode) && (
              <form onSubmit={handleReset} className="space-y-3.5">
                {matchedAccount && (
                  <div className="rounded-[8px] border border-[#e5e7eb] bg-[#f9fafb] px-4 py-2.5 text-sm text-[#4b5563]">
                    <span className="font-semibold text-[#111827]">{matchedAccount.username}</span>
                    <span className="mx-2 text-[#9ca3af]">·</span>
                    <span>{matchedAccount.email}</span>
                  </div>
                )}

                <GlassInput
                  type="password"
                  value={newPassword}
                  onChange={(val) => {
                    setNewPassword(val);
                    if (error) setError('');
                  }}
                  placeholder={t.forgotModal.newPasswordPlaceholder}
                  showPasswordLabel={t.showPassword}
                  hidePasswordLabel={t.hidePassword}
                  disabled={isBusy}
                />

                <GlassInput
                  type="password"
                  value={confirmPassword}
                  onChange={(val) => {
                    setConfirmPassword(val);
                    if (error) setError('');
                  }}
                  placeholder={t.forgotModal.confirmPasswordPlaceholder}
                  showPasswordLabel={t.showPassword}
                  hidePasswordLabel={t.hidePassword}
                  error={error}
                  disabled={isBusy}
                />

                <button
                  type="submit"
                  disabled={isBusy}
                  className="h-[48px] w-full cursor-pointer rounded-[8px] bg-[#0d192b] text-[15px] font-semibold text-white transition-colors hover:bg-[#172740] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0d192b] disabled:opacity-70"
                >
                  {isBusy ? 'অপেক্ষা করুন...' : t.forgotModal.resetBtn}
                </button>
              </form>
            )}

            {step === 'done' && (
              <div className="space-y-5 py-2 text-center">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#eef6fb] text-[#2994c1]">
                  <CheckCircle2 className="h-7 w-7" />
                </div>
                <p className="text-[14px] leading-relaxed text-[#4b5563]">
                  {customDoneMessage ?? t.forgotModal.successMessage}
                </p>
                <button
                  type="button"
                  onClick={onClose}
                  className="h-[48px] w-full cursor-pointer rounded-[8px] bg-[#0d192b] text-[15px] font-semibold text-white transition-colors hover:bg-[#172740] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0d192b]"
                >
                  {t.forgotModal.backToLogin}
                </button>
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
