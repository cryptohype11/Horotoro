import { FormEvent, useEffect, useState } from 'react';
import { CheckCircle2, KeyRound, Lock, User, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { TranslationBundle } from '../i18n/translations';
import { UserAccount } from '../types/auth';
import { GlassInput } from './GlassInput';

interface ForgotPasswordModalProps {
  open: boolean;
  onClose: () => void;
  accounts: UserAccount[];
  onResetPassword: (accountId: string, newPassword: string) => void;
  t: TranslationBundle;
}

export function ForgotPasswordModal({
  open,
  onClose,
  accounts,
  onResetPassword,
  t,
}: ForgotPasswordModalProps) {
  const [step, setStep] = useState<'lookup' | 'reset' | 'done'>('lookup');
  const [identifier, setIdentifier] = useState('');
  const [matchedAccount, setMatchedAccount] = useState<UserAccount | null>(null);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) {
      setStep('lookup');
      setIdentifier('');
      setMatchedAccount(null);
      setNewPassword('');
      setConfirmPassword('');
      setError('');
      return;
    }
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  const handleLookup = (e: FormEvent) => {
    e.preventDefault();
    const cleaned = identifier.trim().toLowerCase();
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

  const handleReset = (e: FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 6) {
      setError(t.errors.passwordMin);
      return;
    }
    if (newPassword !== confirmPassword) {
      setError(t.forgotModal.mismatch);
      return;
    }
    if (!matchedAccount) return;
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
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-sm"
          onClick={onClose}
          role="dialog"
          aria-modal="true"
          aria-labelledby="forgot-modal-title"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="glass-modal w-full max-w-md overflow-hidden rounded-[24px] p-6 text-white"
          >
            <div className="mb-5 flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-400/20 text-[#53f06a]">
                  <KeyRound className="h-5 w-5" />
                </div>
                <div>
                  <h2 id="forgot-modal-title" className="text-xl font-bold tracking-tight">
                    {t.forgotModal.title}
                  </h2>
                  <p className="mt-0.5 text-sm text-white/75">{t.forgotModal.subtitle}</p>
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label={t.forgotModal.close}
                className="flex h-[44px] w-[44px] shrink-0 cursor-pointer items-center justify-center rounded-xl text-white/75 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7ce83b]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {step === 'lookup' && (
              <form onSubmit={handleLookup} className="space-y-4">
                <GlassInput
                  icon={<User className="h-5 w-5" strokeWidth={1.8} />}
                  value={identifier}
                  onChange={(val) => {
                    setIdentifier(val);
                    if (error) setError('');
                  }}
                  placeholder={t.forgotModal.identifierPlaceholder}
                  error={error}
                />
                <button
                  type="submit"
                  className="btn-emerald-gradient h-[50px] w-full cursor-pointer rounded-[14px] text-[15.5px] font-semibold text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                >
                  {t.forgotModal.findAccountBtn}
                </button>
              </form>
            )}

            {step === 'reset' && matchedAccount && (
              <form onSubmit={handleReset} className="space-y-4">
                <div className="rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-sm text-white/85">
                  <span className="font-semibold text-[#8bf556]">{matchedAccount.username}</span>
                  <span className="mx-2 text-white/40">·</span>
                  <span>{matchedAccount.email}</span>
                </div>

                <GlassInput
                  icon={<Lock className="h-5 w-5" strokeWidth={1.8} />}
                  type="password"
                  value={newPassword}
                  onChange={(val) => {
                    setNewPassword(val);
                    if (error) setError('');
                  }}
                  placeholder={t.forgotModal.newPasswordPlaceholder}
                  showPasswordLabel={t.showPassword}
                  hidePasswordLabel={t.hidePassword}
                />

                <GlassInput
                  icon={<Lock className="h-5 w-5" strokeWidth={1.8} />}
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
                />

                <button
                  type="submit"
                  className="btn-emerald-gradient h-[50px] w-full cursor-pointer rounded-[14px] text-[15.5px] font-semibold text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                >
                  {t.forgotModal.resetBtn}
                </button>
              </form>
            )}

            {step === 'done' && (
              <div className="space-y-5 py-2 text-center">
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-400/20 text-[#53f06a]">
                  <CheckCircle2 className="h-8 w-8" />
                </div>
                <p className="text-[15px] leading-relaxed text-white/90">
                  {t.forgotModal.successMessage}
                </p>
                <button
                  type="button"
                  onClick={onClose}
                  className="btn-emerald-gradient h-[50px] w-full cursor-pointer rounded-[14px] text-[15.5px] font-semibold text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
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
