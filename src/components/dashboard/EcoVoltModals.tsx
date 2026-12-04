import { FormEvent, useEffect, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  ChevronLeft,
  Copy,
  Headphones,
  Landmark,
  MessageCircle,
  Minus,
  Plus,
  Send,
  Share2,
  Wallet,
} from 'lucide-react';
import { AnnouncementItem, ContainerPlan } from '../../types/dashboard';
import { formatTaka } from '../../data/containerData';
import type { BankCardInfo } from '../../lib/profileExtras';
import type { PaymentSettings } from '../../lib/supabase';

async function copyToClipboardSafe(text: string): Promise<void> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return;
    }
  } catch {
    // Fall through to execCommand
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    ta.remove();
  } catch {
    // Ignore clipboard unavailability
  }
}

interface ModalShellProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}

function ModalShell({ open, onClose, title, subtitle, children }: ModalShellProps) {
  useEffect(() => {
    if (!open) return;
    window.scrollTo(0, 0);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="min-h-screen w-full bg-[#f3f8f4] text-[#10291a]">
      <header className="sticky top-0 z-30 bg-[#e8f3eb]">
        <div className="relative mx-auto flex h-[54px] w-full max-w-2xl items-center justify-center px-12">
          <button
            type="button"
            onClick={onClose}
            aria-label="পিছনে যান"
            className="absolute left-2 flex h-[44px] w-[44px] cursor-pointer items-center justify-center rounded-full text-[#143320] transition-colors hover:bg-[#dcecdf]"
          >
            <ChevronLeft className="h-6 w-6" strokeWidth={2} />
          </button>

          <h1 className="truncate text-[17px] font-bold text-[#10291a]">{title}</h1>
        </div>
      </header>

      <main className="mx-auto w-full max-w-2xl px-4 pb-12 pt-4 sm:px-5">
        <div className="rounded-[18px] bg-white p-5 shadow-[0_6px_20px_-10px_rgba(12,48,26,0.08)] sm:p-6">
          {subtitle && (
            <p className="mb-4 border-b border-[#edf3ee] pb-3 text-[13.5px] font-medium text-[#54705e]">
              {subtitle}
            </p>
          )}
          {children}
        </div>
      </main>
    </div>
  );
}

/* 1. Real Recharge Modal (Requires Sender Number & TrxID -> Pending Verification) */
interface RechargeModalProps {
  open: boolean;
  onClose: () => void;
  balance: number;
  paymentSettings?: PaymentSettings;
  onConfirmRecharge: (payload: {
    amount: number;
    method: string;
    senderNumber: string;
    trxId: string;
  }) => Promise<{ ok: boolean; error?: string }> | { ok: boolean; error?: string };
}

const RECHARGE_PRESETS = [600, 1500, 3200, 6500];
const PAYMENT_METHODS = ['বিকাশ', 'নগদ', 'রকেট'];

export function RechargeModal({
  open,
  onClose,
  balance,
  paymentSettings,
  onConfirmRecharge,
}: RechargeModalProps) {
  const [amount, setAmount] = useState('600');
  const [method, setMethod] = useState('বিকাশ');
  const [senderNumber, setSenderNumber] = useState('');
  const [trxId, setTrxId] = useState('');
  const [copiedNum, setCopiedNum] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) {
      setSenderNumber('');
      setTrxId('');
      setError('');
      setSubmitting(false);
    }
  }, [open]);

  const merchantNumber =
    method === 'বিকাশ'
      ? paymentSettings?.bkashNumber
      : method === 'নগদ'
        ? paymentSettings?.nagadNumber
        : paymentSettings?.rocketNumber;

  const handleCopyMerchant = async () => {
    if (!merchantNumber) return;
    await copyToClipboardSafe(merchantNumber);
    setCopiedNum(true);
    window.setTimeout(() => setCopiedNum(false), 1800);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const numeric = Number(amount);
    if (!Number.isFinite(numeric) || numeric < 100) {
      setError('সর্বনিম্ন ৳100.00 রিচার্জ করতে হবে।');
      return;
    }
    const cleanSender = senderNumber.replace(/[\s-]/g, '');
    if (!/^01[3-9]\d{8}$/.test(cleanSender)) {
      setError('সঠিক ১১ সংখ্যার প্রেরকের মোবাইল নম্বর লিখুন।');
      return;
    }
    const cleanTrx = trxId.trim().toUpperCase();
    if (cleanTrx.length < 4) {
      setError('সঠিক ট্রানজেকশন আইডি (TrxID) লিখুন।');
      return;
    }

    setSubmitting(true);
    setError('');
    const result = await onConfirmRecharge({
      amount: numeric,
      method,
      senderNumber: cleanSender,
      trxId: cleanTrx,
    });
    setSubmitting(false);

    if (!result.ok) {
      setError(result.error ?? 'রিচার্জ অনুরোধ জমা দেওয়া যায়নি।');
      return;
    }
    onClose();
  };

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      title="ব্যালেন্স রিচার্জ"
      subtitle={`বর্তমান ব্যালেন্স: ${formatTaka(balance)}`}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="mb-2 block text-xs font-semibold text-[#476452]">
            পেমেন্ট মাধ্যম নির্বাচন করুন
          </label>
          <div className="grid grid-cols-3 gap-2">
            {PAYMENT_METHODS.map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => {
                  setMethod(item);
                  setCopiedNum(false);
                }}
                className={`h-[44px] cursor-pointer rounded-xl border text-sm font-semibold transition-all whitespace-nowrap ${
                  method === item
                    ? 'border-[#16a85c] bg-[#eaf8ee] text-[#0b7e47]'
                    : 'border-emerald-950/10 bg-[#f6faf7] text-[#4a6655] hover:border-emerald-600/30'
                }`}
              >
                {item}
              </button>
            ))}
          </div>
        </div>

        {/* Receiver Agent / Merchant Number Box */}
        <div className="rounded-xl border border-emerald-950/10 bg-[#f4faf5] p-3.5">
          <p className="text-xs font-semibold text-[#476452]">
            {method} ক্যাশ-ইন / সেন্ড মানি নম্বর
          </p>
          {merchantNumber ? (
            <div className="mt-1.5 flex items-center justify-between gap-2">
              <span className="font-mono text-[17px] font-bold tracking-wide text-[#0d7a47]">
                {merchantNumber}
              </span>
              <button
                type="button"
                onClick={handleCopyMerchant}
                className="flex h-[32px] cursor-pointer items-center gap-1 rounded-lg bg-white px-2.5 text-xs font-semibold text-[#0d7a47] shadow-xs"
              >
                {copiedNum ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copiedNum ? 'কপি হয়েছে' : 'কপি'}</span>
              </button>
            </div>
          ) : (
            <p className="mt-1 text-xs text-[#647e6e]">
              প্রাপকের নম্বর এখনো সেট করা হয়নি। পেমেন্ট করে নিচের ঘরে তথ্য জমা দিন অথবা সাপোর্টে
              যোগাযোগ করুন।
            </p>
          )}
        </div>

        <div>
          <label className="mb-2 block text-xs font-semibold text-[#476452]">
            পরিমাণ নির্ধারণ করুন (টাকা)
          </label>
          <div className="grid grid-cols-2 gap-2">
            {RECHARGE_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => {
                  setAmount(String(preset));
                  setError('');
                }}
                className={`h-[44px] cursor-pointer rounded-xl border text-sm font-bold tabular-nums transition-all ${
                  Number(amount) === preset
                    ? 'border-[#16a85c] bg-[#eaf8ee] text-[#0b7e47]'
                    : 'border-emerald-950/10 bg-[#f6faf7] text-[#1a3a26] hover:border-emerald-600/30'
                }`}
              >
                {formatTaka(preset)}
              </button>
            ))}
          </div>
        </div>

        <input
          type="number"
          min={100}
          value={amount}
          onChange={(e) => {
            setAmount(e.target.value);
            if (error) setError('');
          }}
          placeholder="রিচার্জের পরিমাণ (সর্বনিম্ন ১০০৳)"
          disabled={submitting}
          className="h-[48px] w-full rounded-xl border border-emerald-950/15 bg-[#f7fbf8] px-4 text-base font-semibold tabular-nums text-[#0f291a] focus:border-[#18b163] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#55ca3a]/25"
        />

        <input
          type="tel"
          inputMode="numeric"
          maxLength={11}
          value={senderNumber}
          onChange={(e) => {
            setSenderNumber(e.target.value.replace(/\D/g, '').slice(0, 11));
            if (error) setError('');
          }}
          placeholder="আপনার যে নম্বর থেকে টাকা পাঠিয়েছেন (০১...)"
          disabled={submitting}
          className="h-[48px] w-full rounded-xl border border-emerald-950/15 bg-[#f7fbf8] px-4 text-sm font-medium tabular-nums text-[#0f291a] focus:border-[#18b163] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#55ca3a]/25"
        />

        <div>
          <input
            type="text"
            value={trxId}
            onChange={(e) => {
              setTrxId(e.target.value.toUpperCase());
              if (error) setError('');
            }}
            placeholder="ট্রানজেকশন আইডি (TrxID) লিখুন"
            disabled={submitting}
            className="h-[48px] w-full rounded-xl border border-emerald-950/15 bg-[#f7fbf8] px-4 text-sm font-semibold uppercase tracking-wide text-[#0f291a] focus:border-[#18b163] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#55ca3a]/25"
          />
          {error && (
            <p className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-rose-600">
              <AlertCircle className="h-3.5 w-3.5 shrink-0" />
              <span>{error}</span>
            </p>
          )}
        </div>

        <p className="text-xs leading-relaxed text-[#54705e]">
          অনুরোধ জমা দেওয়ার পর পেমেন্ট যাচাই সম্পন্ন হলে ব্যালেন্স স্বয়ংক্রিয়ভাবে যুক্ত হবে।
        </p>

        <button
          type="submit"
          disabled={submitting}
          className="h-[50px] w-full cursor-pointer rounded-full bg-[#15945b] text-[16px] font-bold text-white transition-colors hover:bg-[#117e4d] disabled:opacity-70"
        >
          {submitting ? 'জমা হচ্ছে...' : 'রিচার্জ অনুরোধ জমা দিন'}
        </button>
      </form>
    </ModalShell>
  );
}

/* 2. Invest Modal */
interface InvestModalProps {
  plan: ContainerPlan | null;
  balance: number;
  onClose: () => void;
  onConfirmInvest: (
    plan: ContainerPlan,
    units: number
  ) => Promise<{ ok: boolean; error?: string }> | { ok: boolean; error?: string };
  onOpenRecharge: () => void;
}

export function InvestModal({
  plan,
  balance,
  onClose,
  onConfirmInvest,
  onOpenRecharge,
}: InvestModalProps) {
  const [units, setUnits] = useState(1);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setUnits(1);
    setSubmitting(false);
    setError('');
  }, [plan]);

  if (!plan) return null;

  const totalCost = plan.unitPrice * units;
  const dailyReturn = plan.dailyDividend * units;
  const totalReturn = plan.totalDividend * units;
  const insufficient = totalCost > balance;

  const handleConfirm = async () => {
    setSubmitting(true);
    setError('');
    const res = await onConfirmInvest(plan, units);
    setSubmitting(false);
    if (!res.ok) {
      setError(res.error ?? 'বিনিয়োগ সম্পন্ন করা যায়নি।');
      return;
    }
    onClose();
  };

  return (
    <ModalShell
      open={Boolean(plan)}
      onClose={onClose}
      title={plan.titleBn}
      subtitle={`${plan.code} · ${plan.subtitle}`}
    >
      <div className="space-y-5">
        <div className="flex items-center gap-4">
          <img
            src={plan.image}
            alt={plan.code}
            decoding="async"
            referrerPolicy="no-referrer"
            style={{ objectPosition: plan.imagePosition ?? 'center' }}
            className="h-20 w-24 shrink-0 rounded-xl object-cover"
          />
          <div className="flex-1 space-y-1 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-[#567060]">ইউনিট মূল্য</span>
              <span className="font-bold tabular-nums text-[#0b9459]">
                {formatTaka(plan.unitPrice)}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[#567060]">দৈনিক লভ্যাংশ</span>
              <span className="font-bold tabular-nums text-[#0b9459]">
                {formatTaka(dailyReturn)}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[#567060]">মোট লভ্যাংশ ({plan.cycleDays} দিন)</span>
              <span className="font-bold tabular-nums text-[#0f291a]">
                {formatTaka(totalReturn)}
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between border-y border-emerald-950/[0.08] py-3.5">
          <span className="text-sm font-semibold text-[#183724]">ইউনিট সংখ্যা</span>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setUnits((u) => Math.max(1, u - 1))}
              aria-label="ইউনিট কমান"
              className="flex h-[40px] w-[40px] cursor-pointer items-center justify-center rounded-xl border border-emerald-950/15 bg-[#f4faf5] text-[#0f291a] hover:bg-emerald-50"
            >
              <Minus className="h-4 w-4" />
            </button>
            <span className="min-w-[28px] text-center text-lg font-bold tabular-nums text-[#0f291a]">
              {units}
            </span>
            <button
              type="button"
              onClick={() => setUnits((u) => Math.min(20, u + 1))}
              aria-label="ইউনিট বাড়ান"
              className="flex h-[40px] w-[40px] cursor-pointer items-center justify-center rounded-xl border border-emerald-950/15 bg-[#f4faf5] text-[#0f291a] hover:bg-emerald-50"
            >
              <Plus className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="space-y-1.5 text-sm">
          <div className="flex items-center justify-between">
            <span className="text-[#567060]">মোট বিনিয়োগ</span>
            <span className="text-lg font-bold tabular-nums text-[#0b9459]">
              {formatTaka(totalCost)}
            </span>
          </div>
          <div className="flex items-center justify-between text-xs text-[#567060]">
            <span>আপনার বর্তমান ব্যালেন্স</span>
            <span className="font-semibold tabular-nums">{formatTaka(balance)}</span>
          </div>
        </div>

        {error && (
          <p className="flex items-center gap-1.5 text-xs font-medium text-rose-600">
            <AlertCircle className="h-3.5 w-3.5 shrink-0" />
            <span>{error}</span>
          </p>
        )}

        {insufficient ? (
          <div className="space-y-3">
            <p className="flex items-center gap-2 rounded-xl bg-amber-50 px-3.5 py-2.5 text-xs font-medium text-amber-800">
              <AlertCircle className="h-4 w-4 shrink-0 text-amber-600" />
              <span>পর্যাপ্ত ব্যালেন্স নেই। বিনিয়োগ করতে আগে ব্যালেন্স রিচার্জ করুন।</span>
            </p>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenRecharge();
              }}
              className="h-[50px] w-full cursor-pointer rounded-full bg-[#15945b] text-[16px] font-bold text-white transition-colors hover:bg-[#117e4d]"
            >
              এখনই রিচার্জ করুন
            </button>
          </div>
        ) : (
          <button
            type="button"
            disabled={submitting}
            onClick={handleConfirm}
            className="h-[50px] w-full cursor-pointer rounded-full bg-[#15945b] text-[16px] font-bold text-white transition-colors hover:bg-[#117e4d] disabled:opacity-70"
          >
            {submitting ? 'প্রক্রিয়াধীন...' : 'বিনিয়োগ নিশ্চিত করুন'}
          </button>
        )}
      </div>
    </ModalShell>
  );
}

/* 3. Withdraw Modal (Requires Bound Bank Card + Server Verification) */
interface WithdrawModalProps {
  open: boolean;
  onClose: () => void;
  balance: number;
  boundBankCard: BankCardInfo | null;
  expectedWithdrawalPassword: string;
  onOpenBindBank: () => void;
  onConfirmWithdraw: (
    amount: number,
    walletNumber: string,
    method: string,
    accountHolder: string,
    withdrawalPassword: string
  ) => Promise<{ ok: boolean; error?: string }> | { ok: boolean; error?: string };
}

export function WithdrawModal({
  open,
  onClose,
  balance,
  boundBankCard,
  expectedWithdrawalPassword,
  onOpenBindBank,
  onConfirmWithdraw,
}: WithdrawModalProps) {
  const [amount, setAmount] = useState('');
  const [withdrawalPass, setWithdrawalPass] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) {
      setAmount('');
      setWithdrawalPass('');
      setError('');
      setSubmitting(false);
    }
  }, [open]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!boundBankCard) return;

    const numeric = Number(amount);
    if (!Number.isFinite(numeric) || numeric < 250) {
      setError('সর্বনিম্ন ২৫০৳ উত্তোলন করা যাবে।');
      return;
    }
    if (numeric > balance) {
      setError('আপনার বর্তমান ব্যালেন্স পর্যাপ্ত নয়।');
      return;
    }
    const cleanPass = withdrawalPass.trim();
    if (!/^\d{6}$/.test(cleanPass)) {
      setError('সঠিক ৬ ডিজিটের উত্তোলন পাসওয়ার্ড লিখুন।');
      return;
    }
    if (expectedWithdrawalPassword && cleanPass !== expectedWithdrawalPassword) {
      setError('উত্তোলন পাসওয়ার্ড সঠিক নয়।');
      return;
    }

    setSubmitting(true);
    setError('');
    const result = await onConfirmWithdraw(
      numeric,
      boundBankCard.accountNumber,
      boundBankCard.provider,
      boundBankCard.accountName,
      withdrawalPass.trim()
    );
    setSubmitting(false);

    if (!result.ok) {
      setError(result.error ?? 'উত্তোলন অনুরোধ জমা দেওয়া যায়নি।');
      return;
    }
    onClose();
  };

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      title="তহবিল উত্তোলন"
      subtitle={`উত্তোলনযোগ্য ব্যালেন্স: ${formatTaka(balance)}`}
    >
      {!boundBankCard ? (
        <div className="space-y-4 py-4 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#edf7f1] text-[#0d7a47]">
            <Landmark className="h-7 w-7" strokeWidth={1.9} />
          </div>
          <div>
            <h2 className="text-[18px] font-bold text-[#10291a]">ব্যাংক কার্ড বাঁধাই করুন</h2>
            <p className="mx-auto mt-1.5 max-w-xs text-[13.5px] leading-relaxed text-[#54705e]">
              নগদ উত্তোলন করার আগে আপনার বিকাশ, নগদ, রকেট অথবা ব্যাংক কার্ডটি বাঁধাই করুন।
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenBindBank}
            className="h-[48px] w-full cursor-pointer rounded-full bg-[#15945b] text-[15px] font-bold text-white transition-colors hover:bg-[#117e4d]"
          >
            ব্যাংক কার্ড বাঁধাই করুন
          </button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="rounded-[16px] bg-[#14422a] p-4.5 text-white">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[13px] font-semibold text-[#cbe9d6]">
                {boundBankCard.provider}
              </span>
              <span className="text-[11.5px] font-medium text-white/75">সংরক্ষিত কার্ড</span>
            </div>
            <p className="mt-2.5 text-[20px] font-bold tracking-wider tabular-nums text-white">
              {boundBankCard.accountNumber}
            </p>
            <p className="mt-1 text-[13.5px] font-medium text-white/85">
              {boundBankCard.accountName}
            </p>
          </div>

          <input
            type="number"
            min={250}
            value={amount}
            onChange={(e) => {
              setAmount(e.target.value);
              if (error) setError('');
            }}
            placeholder="উত্তোলনের পরিমাণ (সর্বনিম্ন ২৫০৳)"
            disabled={submitting}
            className="h-[48px] w-full rounded-xl border border-emerald-950/15 bg-[#f7fbf8] px-4 text-sm font-semibold tabular-nums text-[#0f291a] focus:border-[#18b163] focus:bg-white focus:outline-none"
          />

          <input
            type="password"
            inputMode="numeric"
            pattern="[0-9]*"
            maxLength={6}
            value={withdrawalPass}
            onChange={(e) => {
              setWithdrawalPass(e.target.value.replace(/\D/g, '').slice(0, 6));
              if (error) setError('');
            }}
            placeholder="আপনার ৬ ডিজিটের উত্তোলন পাসওয়ার্ড"
            disabled={submitting}
            className="h-[48px] w-full rounded-xl border border-emerald-950/15 bg-[#f7fbf8] px-4 text-sm font-medium text-[#0f291a] focus:border-[#18b163] focus:bg-white focus:outline-none"
          />

          {error && (
            <p className="flex items-center gap-1.5 text-xs font-medium text-rose-600">
              <AlertCircle className="h-3.5 w-3.5 shrink-0" />
              <span>{error}</span>
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="h-[50px] w-full cursor-pointer rounded-full bg-[#15945b] text-[16px] font-bold text-white transition-colors hover:bg-[#117e4d] disabled:opacity-70"
          >
            {submitting ? 'জমা হচ্ছে...' : 'উত্তোলন নিশ্চিত করুন'}
          </button>

          <section className="rounded-[14px] border border-[#e3efe7] bg-[#f7fbf8] p-4 text-[13.5px] leading-[1.7] text-[#284533]">
            <h3 className="text-[14.5px] font-bold text-[#10291a]">
              💳 উত্তোলন নীতিমালা (Withdrawal Policy)
            </h3>
            <p className="mt-1.5 text-[#43604e]">
              সদস্যদের সুবিধার্থে আমাদের উত্তোলন কার্যক্রম নির্দিষ্ট নিয়ম ও সময়সূচি অনুযায়ী পরিচালিত
              হয়।
            </p>
            <ul className="mt-2.5 space-y-1 pl-4 text-[#1f3b2a] list-disc">
              <li>সর্বনিম্ন উত্তোলন: ২৫০৳</li>
              <li>উত্তোলন প্রক্রিয়াকরণের সময়: ০–২৪ ঘণ্টা</li>
              <li>দৈনিক উত্তোলন সীমা: সর্বোচ্চ ৩ বার</li>
              <li>উত্তোলনের সময়: সকাল ১০:০০টা – সন্ধ্যা ৬:০০টা</li>
              <li>উত্তোলন কার্যক্রম: রবিবার থেকে শুক্রবার</li>
            </ul>
            <p className="mt-2.5 border-t border-[#e3efe7] pt-2.5 text-[12.5px] text-[#43604e]">
              <strong className="font-semibold text-[#10291a]">বিশেষ দ্রষ্টব্য:</strong> নির্ধারিত
              সময়ের মধ্যে উত্তোলনের অনুরোধ জমা দিন। সকল উত্তোলন অনুরোধ নির্ধারিত নিয়ম ও প্রক্রিয়া
              অনুযায়ী সম্পন্ন করা হবে।
            </p>
          </section>
        </form>
      )}
    </ModalShell>
  );
}

/* 4. Share Friends Modal (Real Referral Code & Working Invite Link) */
interface ShareModalProps {
  open: boolean;
  onClose: () => void;
  referralCode: string;
}

export function ShareModal({ open, onClose, referralCode }: ShareModalProps) {
  const [copied, setCopied] = useState(false);
  const [codeCopied, setCodeCopied] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState('');
  const inviteLink = `${window.location.origin}${window.location.pathname}?invite=${encodeURIComponent(
    referralCode
  )}`;

  useEffect(() => {
    if (!open || !inviteLink) return;
    let cancelled = false;
    import('qrcode')
      .then((QRCode) =>
        QRCode.default.toDataURL(inviteLink, {
          width: 280,
          margin: 1,
          color: { dark: '#0f291a', light: '#ffffff' },
          errorCorrectionLevel: 'M',
        })
      )
      .then((url) => {
        if (!cancelled) setQrDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setQrDataUrl('');
      });
    return () => {
      cancelled = true;
    };
  }, [open, inviteLink]);

  const handleCopy = async () => {
    await copyToClipboardSafe(inviteLink);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  };

  const handleCopyCode = async () => {
    await copyToClipboardSafe(referralCode);
    setCodeCopied(true);
    window.setTimeout(() => setCodeCopied(false), 2000);
  };

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      title="বন্ধুদের আমন্ত্রণ জানান"
      subtitle="প্রতি সফল আমন্ত্রণে বিশেষ ফ্যাসিলিটি বোনাস উপভোগ করুন"
    >
      <div className="space-y-4">
        <div className="rounded-2xl bg-[#f2f8f4] p-4 text-center">
          <div className="mx-auto mb-3 flex h-[176px] w-[176px] items-center justify-center rounded-2xl border border-emerald-950/10 bg-white p-2.5 shadow-sm">
            {qrDataUrl ? (
              <img
                src={qrDataUrl}
                alt="আমন্ত্রণ QR কোড"
                width={156}
                height={156}
                className="h-[156px] w-[156px]"
              />
            ) : (
              <Share2 className="h-7 w-7 text-[#0e9b5c]" />
            )}
          </div>
          <p className="text-xs text-[#4b6856]">আপনার ব্যক্তিগত আমন্ত্রণ কোড</p>
          <div className="mt-1 flex items-center justify-center gap-2">
            <p className="font-mono text-xl font-bold tracking-widest text-[#0f291a]">
              {referralCode}
            </p>
            <button
              type="button"
              onClick={handleCopyCode}
              className="rounded-md border border-emerald-950/10 bg-white px-2.5 py-1 text-[11px] font-semibold text-[#0d7a47] hover:bg-emerald-50 cursor-pointer"
            >
              {codeCopied ? 'কপি হয়েছে' : 'কপি'}
            </button>
          </div>
          {qrDataUrl && (
            <a
              href={qrDataUrl}
              download={`equinix-invite-${referralCode}.png`}
              className="mt-2.5 inline-flex items-center gap-1.5 text-xs font-semibold text-[#0d7a47] hover:underline"
            >
              <span>QR কোড ডাউনলোড করুন</span>
            </a>
          )}
        </div>

        <div className="flex items-center gap-2 rounded-xl border border-emerald-950/10 bg-[#f7fbf8] p-2 pl-3.5">
          <span className="flex-1 truncate text-xs font-medium text-[#3b5745]">{inviteLink}</span>
          <button
            type="button"
            onClick={handleCopy}
            className="flex h-[40px] cursor-pointer items-center gap-1.5 rounded-lg bg-[#15945b] px-3.5 text-xs font-bold text-white transition-colors hover:bg-[#117e4d] whitespace-nowrap shrink-0"
          >
            {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            <span>{copied ? 'কপি হয়েছে' : 'লিংক কপি'}</span>
          </button>
        </div>

        <p className="text-xs leading-relaxed text-[#526e5c]">
          আপনার বন্ধুরা এই QR কোড স্ক্যান করে বা লিংক ব্যবহার করে নিবন্ধন ও ফ্যাসিলিটি প্যাকেজ ভাড়া
          নিলে স্বয়ংক্রিয়ভাবে ৮% ভাগাভাগি মুনাফা আপনার অ্যাকাউন্টে যুক্ত হবে।
        </p>
      </div>
    </ModalShell>
  );
}

/* 5. Announcement Detail Modal */
interface AnnouncementModalProps {
  open: boolean;
  onClose: () => void;
  announcements: AnnouncementItem[];
  selectedId: string | null;
  onSelect: (id: string) => void;
}

export function AnnouncementModal({
  open,
  onClose,
  announcements,
  selectedId,
  onSelect,
}: AnnouncementModalProps) {
  const active = announcements.find((item) => item.id === selectedId) ?? null;

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      title={active ? active.title : 'সকল ঘোষণা'}
      subtitle={active ? active.date : 'ইকুইনিক্স ডাটা সেন্টার আপডেট ও সংবাদ'}
    >
      {active ? (
        <div className="space-y-4">
          <p className="text-sm font-medium text-[#0c8952]">{active.summary}</p>
          <p className="text-[14.5px] leading-relaxed text-[#2d4837]">{active.details}</p>
          <button
            type="button"
            onClick={() => onSelect('')}
            className="h-[44px] w-full cursor-pointer rounded-xl border border-emerald-900/15 text-sm font-semibold text-[#134427] hover:bg-emerald-50"
          >
            সকল ঘোষণা দেখুন
          </button>
        </div>
      ) : (
        <div className="divide-y divide-emerald-950/[0.08]">
          {announcements.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelect(item.id)}
              className="block w-full cursor-pointer py-3.5 text-left transition-colors hover:text-[#0c8e55]"
            >
              <p className="text-[15px] font-semibold text-[#0f291a]">{item.title}</p>
              <p className="mt-1 text-xs text-[#577361]">{item.summary}</p>
              <p className="mt-1 text-[11px] text-[#7a9483]">{item.date}</p>
            </button>
          ))}
        </div>
      )}
    </ModalShell>
  );
}

/* 6. Real Support Modal (Persists Support Messages in Database) */
interface SupportModalProps {
  channel: 'telegram' | 'whatsapp' | null;
  paymentSettings?: PaymentSettings;
  onSendMessage: (
    channel: 'telegram' | 'whatsapp',
    message: string
  ) => Promise<boolean> | boolean;
  onClose: () => void;
}

export function SupportModal({
  channel,
  paymentSettings,
  onSendMessage,
  onClose,
}: SupportModalProps) {
  const [sent, setSent] = useState(false);
  const [sending, setSending] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    setSent(false);
    setSending(false);
    setMessage('');
  }, [channel]);

  const isTelegram = channel === 'telegram';
  const contactText = isTelegram
    ? paymentSettings?.supportTelegram || '@Equinix_BD_Support'
    : paymentSettings?.supportWhatsapp || 'অনলাইন সাপোর্ট টিকিট';

  const handleSend = async (e: FormEvent) => {
    e.preventDefault();
    if (!channel || !message.trim()) return;
    setSending(true);
    const ok = await onSendMessage(channel, message.trim());
    setSending(false);
    if (ok) {
      setSent(true);
      setMessage('');
    }
  };

  return (
    <ModalShell
      open={Boolean(channel)}
      onClose={onClose}
      title={isTelegram ? 'টেলিগ্রাম সাপোর্ট' : 'হোয়াটসঅ্যাপ সাপোর্ট'}
      subtitle="প্রতিদিন সকাল ৯:০০ — রাত ১১:০০ পর্যন্ত সরাসরি সহায়তা"
    >
      {sent ? (
        <div className="space-y-4 py-3 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-[#0c9458]">
            <CheckCircle2 className="h-6 w-6" />
          </div>
          <p className="text-sm font-medium text-[#1b3a27]">
            আপনার বার্তা সাপোর্ট টিমের কাছে পৌঁছে গেছে। শীঘ্রই আমাদের প্রতিনিধি যোগাযোগ করবেন।
          </p>
          <button
            type="button"
            onClick={onClose}
            className="h-[46px] w-full cursor-pointer rounded-full bg-[#15945b] text-sm font-bold text-white transition-colors hover:bg-[#117e4d]"
          >
            ঠিক আছে
          </button>
        </div>
      ) : (
        <form onSubmit={handleSend} className="space-y-4">
          <div className="flex items-center gap-3 rounded-xl bg-[#f1f9f3] px-4 py-3 text-sm">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-[#0d9458] shadow-sm">
              {isTelegram ? (
                <Send className="h-4.5 w-4.5" />
              ) : (
                <MessageCircle className="h-4.5 w-4.5" />
              )}
            </div>
            <div>
              <p className="font-semibold text-[#0f291a]">{contactText}</p>
              <p className="text-xs text-[#54705e]">অফিশিয়াল কাস্টমার কেয়ার চ্যানেল</p>
            </div>
          </div>

          <textarea
            rows={3}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="আপনার প্রশ্ন বা সহায়তার বিবরণ লিখুন..."
            disabled={sending}
            className="w-full rounded-xl border border-emerald-950/15 bg-[#f7fbf8] p-3.5 text-sm text-[#0f291a] focus:border-[#18b163] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#55ca3a]/25"
          />

          <button
            type="submit"
            disabled={sending || !message.trim()}
            className="flex h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-[#15945b] text-sm font-bold text-white transition-colors hover:bg-[#117e4d] disabled:opacity-70"
          >
            <Headphones className="h-4 w-4" />
            <span>{sending ? 'পাঠানো হচ্ছে...' : 'বার্তা পাঠান'}</span>
          </button>
        </form>
      )}
    </ModalShell>
  );
}

/* Re-export Wallet icon usage check cleanly */
export { Wallet };
