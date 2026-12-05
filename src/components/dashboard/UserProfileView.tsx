import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  Award,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Download,
  Gem,
  Home,
  KeyRound,
  Landmark,
  Loader2,
  Lock,
  LogOut,
  Receipt,
  RefreshCw,
  Settings,
  Share2,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react';
import { UserAccount } from '../../types/auth';
import { UserPortfolio } from '../../types/dashboard';
import { formatCompactTaka, formatTaka } from '../../data/containerData';
import {
  adminDecideDepositInSupabase,
  adminDecideRewardClaimInSupabase,
  adminDecideWithdrawalInSupabase,
  adminListRequestsFromSupabase,
  adminUpdatePaymentSettingsInSupabase,
  convertPointsInSupabase,
  deriveReferralCode,
  ensureInitialExtrasInSupabase,
  fetchMyTeamFromSupabase,
  isSupabaseConfigured,
  isValidStrictComEmail,
  loadExtrasFromSupabase,
  saveBankCardToSupabase,
  sendBankEmailOtpInSupabase,
  spinFortuneWheelInSupabase,
  verifyBankEmailOtpInSupabase,
  type AdminDepositRequest,
  type AdminRewardClaimRequest,
  type AdminWithdrawalRequest,
  type PaymentSettings,
  type RealTeamMember,
} from '../../lib/supabase';
import {
  type BankCardInfo,
  type ProfileExtras,
  type ProfileSheet,
  VIP_TIERS,
  getExtrasKey,
  loadProfileExtras,
} from '../../lib/profileExtras';

export type { BankCardInfo, ProfileSheet };
export { loadProfileExtras };

import { MyTeamView } from './MyTeamView';

interface UserProfileViewProps {
  account: UserAccount;
  portfolio: UserPortfolio;
  paymentSettings?: PaymentSettings;
  initialSheet?: ProfileSheet;
  requestedSheet?: ProfileSheet;
  onClearRequestedSheet?: () => void;
  onSheetChange?: (sheet: ProfileSheet) => void;
  onOpenRecharge: () => void;
  onOpenWithdraw: () => void;
  onOpenBills: () => void;
  onOpenShare: () => void;
  onCreditBonus: (amount: number, title: string, subtitle?: string) => void;
  onPortfolioUpdated?: (portfolio: UserPortfolio) => void;
  onBankCardUpdated?: (card: BankCardInfo | null) => void;
  onPaymentSettingsUpdated?: (settings: PaymentSettings) => void;
  onRefreshRemotePortfolio?: () => Promise<void> | void;
  onUpdateLoginPassword: (
    currentLoginPassword: string,
    newLoginPassword: string
  ) => Promise<{ ok: boolean; error?: string }> | { ok: boolean; error?: string };
  onSubPageChange?: (isOpen: boolean) => void;
  onLogout: () => void;
}

const WHEEL_PRIZES = [
  { label: '৳২০', amount: 20, points: 0, color: '#1b9e62' },
  { label: '৩০ পয়েন্ট', amount: 0, points: 30, color: '#78be3e' },
  { label: '৳৫০', amount: 50, points: 0, color: '#147f4d' },
  { label: '১৫ পয়েন্ট', amount: 0, points: 15, color: '#d6a424' },
  { label: '৳১০০', amount: 100, points: 0, color: '#1b9e62' },
  { label: '৫০ পয়েন্ট', amount: 0, points: 50, color: '#63b546' },
];

const DEFAULT_PAYMENT_SETTINGS: PaymentSettings = {
  bkashNumber: '',
  nagadNumber: '',
  rocketNumber: '',
  supportTelegram: '@Equinix_BD_Support',
  supportWhatsapp: '',
};

function deriveNumericId(seed: string): string {
  let hash = 24251026;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) % 89999999;
  }
  return String(10000000 + Math.abs(hash));
}

const OTP_COOLDOWN_SECONDS = 600;

function getBankOtpStorageKey(userId: string): string {
  return `equinix_bank_otp_until_v1_${userId}`;
}

function readOtpCooldownRemaining(userId: string): number {
  try {
    const raw = sessionStorage.getItem(getBankOtpStorageKey(userId));
    const until = Number(raw);
    if (!Number.isFinite(until) || until <= Date.now()) return 0;
    return Math.ceil((until - Date.now()) / 1000);
  } catch {
    return 0;
  }
}

function formatOtpTimer(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function maskEmailOrName(email: string): string {
  const [name, domain] = email.split('@');
  if (!name || !domain) return email;
  const visible = name.slice(0, 3);
  return `${visible}****@${domain}`;
}

interface CleanSheetProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}

function CleanSheet({ open, onClose, title, subtitle, children }: CleanSheetProps) {
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open) return;
    window.scrollTo(0, 0);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseRef.current();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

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

function MatteWheelGraphic({ rotation = 0, size = 96 }: { rotation?: number; size?: number }) {
  const sliceAngle = 360 / WHEEL_PRIZES.length;
  return (
    <div
      className="relative shrink-0"
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 120 120"
        className="h-full w-full transition-transform duration-[2600ms] ease-[cubic-bezier(0.16,1,0.3,1)]"
        style={{ transform: `rotate(${rotation}deg)` }}
      >
        <circle cx="60" cy="60" r="56" fill="#143a25" />
        {WHEEL_PRIZES.map((prize, idx) => {
          const start = (idx * sliceAngle - 90) * (Math.PI / 180);
          const end = ((idx + 1) * sliceAngle - 90) * (Math.PI / 180);
          const x1 = 60 + 50 * Math.cos(start);
          const y1 = 60 + 50 * Math.sin(start);
          const x2 = 60 + 50 * Math.cos(end);
          const y2 = 60 + 50 * Math.sin(end);
          const mid = ((idx + 0.5) * sliceAngle - 90) * (Math.PI / 180);
          const tx = 60 + 33 * Math.cos(mid);
          const ty = 60 + 33 * Math.sin(mid);
          return (
            <g key={idx}>
              <path
                d={`M60,60 L${x1},${y1} A50,50 0 0,1 ${x2},${y2} Z`}
                fill={prize.color}
              />
              <text
                x={tx}
                y={ty}
                fill="#ffffff"
                fontSize="8.5"
                fontWeight="700"
                textAnchor="middle"
                dominantBaseline="central"
              >
                {prize.label}
              </text>
            </g>
          );
        })}
        <circle cx="60" cy="60" r="13" fill="#ffffff" />
        <circle cx="60" cy="60" r="7" fill="#d6a424" />
      </svg>
    </div>
  );
}

export function UserProfileView({
  account,
  portfolio,
  paymentSettings = DEFAULT_PAYMENT_SETTINGS,
  initialSheet = null,
  requestedSheet = null,
  onClearRequestedSheet,
  onSheetChange,
  onOpenRecharge,
  onOpenWithdraw,
  onOpenBills,
  onOpenShare,
  onCreditBonus,
  onPortfolioUpdated,
  onBankCardUpdated,
  onPaymentSettingsUpdated,
  onRefreshRemotePortfolio,
  onUpdateLoginPassword,
  onSubPageChange,
  onLogout,
}: UserProfileViewProps) {
  const [extras, setExtras] = useState<ProfileExtras>(() => loadProfileExtras(account.id));
  const [activeSheet, setActiveSheet] = useState<ProfileSheet>(
    () => requestedSheet ?? initialSheet ?? null
  );
  const [teamMembers, setTeamMembers] = useState<RealTeamMember[]>([]);

  useEffect(() => {
    if (!requestedSheet) return;
    setActiveSheet(requestedSheet);
    onClearRequestedSheet?.();
  }, [requestedSheet, onClearRequestedSheet]);

  useEffect(() => {
    onSubPageChange?.(activeSheet !== null);
    onSheetChange?.(activeSheet);
  }, [activeSheet, onSubPageChange, onSheetChange]);

  useEffect(() => {
    if (activeSheet !== 'points') return;
    window.scrollTo(0, 0);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setActiveSheet(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeSheet]);

  useEffect(() => {
    return () => {
      onSubPageChange?.(false);
    };
  }, [onSubPageChange]);

  // Wheel spinner state
  const [wheelRotation, setWheelRotation] = useState(0);
  const [isSpinning, setIsSpinning] = useState(false);
  const [spinResult, setSpinResult] = useState<string | null>(null);
  const spinTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (spinTimerRef.current) {
        window.clearTimeout(spinTimerRef.current);
      }
    };
  }, []);

  // Points converter state
  const [pointsInput, setPointsInput] = useState('');
  const [isConvertingPoints, setIsConvertingPoints] = useState(false);
  const [pointsFeedback, setPointsFeedback] = useState<{
    type: 'ok' | 'err';
    text: string;
  } | null>(null);

  // Bank bind form state
  const [bankProvider, setBankProvider] = useState(extras.bankCard?.provider ?? '');
  const [walletMenuOpen, setWalletMenuOpen] = useState(false);
  const [bankHolder, setBankHolder] = useState(extras.bankCard?.accountName ?? '');
  const [bankNumber, setBankNumber] = useState(extras.bankCard?.accountNumber ?? '');
  const registeredBankEmail = account.email.trim();
  const [otpSent, setOtpSent] = useState(() => readOtpCooldownRemaining(account.id) > 0);
  const [otpInput, setOtpInput] = useState('');
  const [otpCooldown, setOtpCooldown] = useState(() => readOtpCooldownRemaining(account.id));
  const [isSendingOtp, setIsSendingOtp] = useState(false);
  const [isSavingBank, setIsSavingBank] = useState(false);
  const [bankError, setBankError] = useState('');
  const onBankCardUpdatedRef = useRef(onBankCardUpdated);
  onBankCardUpdatedRef.current = onBankCardUpdated;

  // Settings / Login password state
  const [currentLoginPass, setCurrentLoginPass] = useState('');
  const [newLoginPass, setNewLoginPass] = useState('');
  const [confirmNewLoginPass, setConfirmNewLoginPass] = useState('');
  const [isUpdatingSecurity, setIsUpdatingSecurity] = useState(false);
  const [securityFeedback, setSecurityFeedback] = useState<{
    type: 'ok' | 'err';
    text: string;
  } | null>(null);

  // Admin panel state
  const [adminDeposits, setAdminDeposits] = useState<AdminDepositRequest[]>([]);
  const [adminWithdrawals, setAdminWithdrawals] = useState<AdminWithdrawalRequest[]>([]);
  const [adminRewards, setAdminRewards] = useState<AdminRewardClaimRequest[]>([]);
  const [isLoadingAdmin, setIsLoadingAdmin] = useState(false);
  const [adminBusyId, setAdminBusyId] = useState<string | null>(null);
  const [adminFeedback, setAdminFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null
  );
  const [adminTab, setAdminTab] = useState<'deposits' | 'withdrawals' | 'rewards' | 'settings'>(
    () => {
      try {
        const saved = sessionStorage.getItem(`equinix_admin_tab_v1_${account.id}`);
        if (
          saved === 'deposits' ||
          saved === 'withdrawals' ||
          saved === 'rewards' ||
          saved === 'settings'
        ) {
          return saved;
        }
      } catch {
        // Ignore storage errors
      }
      return 'deposits';
    }
  );
  useEffect(() => {
    try {
      sessionStorage.setItem(`equinix_admin_tab_v1_${account.id}`, adminTab);
    } catch {
      // Ignore storage errors
    }
  }, [account.id, adminTab]);
  const [settingsForm, setSettingsForm] = useState<PaymentSettings>(paymentSettings);
  const [isSavingAdminSettings, setIsSavingAdminSettings] = useState(false);
  const [commissionQrUrl, setCommissionQrUrl] = useState('');
  const [commissionLinkCopied, setCommissionLinkCopied] = useState(false);

  const shareReferralCode = account.referralCode || deriveReferralCode(account.id);
  const shareInviteLink =
    typeof window !== 'undefined' && window.location
      ? `${window.location.origin}${window.location.pathname}?invite=${encodeURIComponent(
          shareReferralCode
        )}`
      : '';

  useEffect(() => {
    if (activeSheet !== 'commission' || !shareInviteLink) return;
    let cancelled = false;
    import('qrcode')
      .then((QRCode) =>
        QRCode.default.toDataURL(shareInviteLink, {
          width: 260,
          margin: 1,
          color: { dark: '#0f291a', light: '#ffffff' },
          errorCorrectionLevel: 'M',
        })
      )
      .then((url) => {
        if (!cancelled) setCommissionQrUrl(url);
      })
      .catch(() => {
        if (!cancelled) setCommissionQrUrl('');
      });
    return () => {
      cancelled = true;
    };
  }, [activeSheet, shareInviteLink]);

  useEffect(() => {
    setSettingsForm(paymentSettings);
  }, [paymentSettings]);

  const loadAdminData = useCallback(async () => {
    if (!account.isAdmin || !isSupabaseConfigured) return;
    setIsLoadingAdmin(true);
    const res = await adminListRequestsFromSupabase();
    if (res.ok) {
      setAdminDeposits(res.deposits);
      setAdminWithdrawals(res.withdrawals);
      setAdminRewards(res.rewards);
    }
    setIsLoadingAdmin(false);
  }, [account.isAdmin]);

  useEffect(() => {
    if (activeSheet === 'admin' && account.isAdmin) {
      void loadAdminData();
    }
  }, [activeSheet, account.isAdmin, loadAdminData]);

  useEffect(() => {
    if (otpCooldown <= 0) return;
    const timer = window.setInterval(() => {
      const remaining = readOtpCooldownRemaining(account.id);
      setOtpCooldown((prev) => (remaining > 0 ? remaining : prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [otpCooldown, account.id]);

  useEffect(() => {
    const nextExtras = loadProfileExtras(account.id);
    setExtras(nextExtras);
    if (nextExtras.bankCard) {
      setBankProvider(nextExtras.bankCard.provider);
      setBankHolder(nextExtras.bankCard.accountName);
      setBankNumber(nextExtras.bankCard.accountNumber);
    } else {
      setBankProvider('');
      setBankHolder('');
      setBankNumber('');
    }
    const existingRemaining = readOtpCooldownRemaining(account.id);
    setOtpSent(existingRemaining > 0);
    setOtpInput('');
    setOtpCooldown(existingRemaining);
    setWalletMenuOpen(false);
    setBankError('');

    if (!isSupabaseConfigured) {
      setTeamMembers([]);
      return;
    }

    let cancelled = false;
    loadExtrasFromSupabase(account.id)
      .then((remote) => {
        if (cancelled) return;
        if (remote) {
          const mergedExtras: ProfileExtras = {
            points: remote.points,
            bankCard: remote.bankCard,
            spinsUsedToday: remote.spinsUsedToday,
            tier1SpinsUsed: remote.tier1SpinsUsed,
          };
          setExtras(mergedExtras);
          onBankCardUpdatedRef.current?.(remote.bankCard);
          if (remote.bankCard) {
            setBankProvider(remote.bankCard.provider);
            setBankHolder(remote.bankCard.accountName);
            setBankNumber(remote.bankCard.accountNumber);
          }
          try {
            localStorage.setItem(getExtrasKey(account.id), JSON.stringify(mergedExtras));
          } catch {
            // Ignore quota errors
          }
        } else {
          void ensureInitialExtrasInSupabase(account.id);
        }
      })
      .catch(() => {});

    fetchMyTeamFromSupabase()
      .then((res) => {
        if (!cancelled && res) {
          setTeamMembers(res.members);
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [account.id, account.email]);

  useEffect(() => {
    try {
      localStorage.setItem(getExtrasKey(account.id), JSON.stringify(extras));
    } catch {
      // Ignore quota errors
    }
  }, [account.id, extras]);

  const numericId = useMemo(() => deriveNumericId(account.id + account.username), [account]);

  const tier1ActiveCount = useMemo(
    () => teamMembers.filter((m) => m.lv === 1 && m.active).length,
    [teamMembers]
  );

  const vipRank = useMemo(() => {
    let rank = 0;
    for (let i = 0; i < VIP_TIERS.length; i++) {
      if (tier1ActiveCount >= VIP_TIERS[i].goal) {
        rank = i + 1;
      }
    }
    return rank;
  }, [tier1ActiveCount]);

  const vipLevel = `V${vipRank}`;
  const levelShort = `Lv${vipRank}`;

  const earnedWheelSpins = useMemo(
    () => teamMembers.filter((m) => m.lv === 1 && m.active && m.amount > 0).length,
    [teamMembers]
  );
  const usedWheelSpins = extras.tier1SpinsUsed ?? 0;
  const remainingWheelSpins = Math.max(0, earnedWheelSpins - usedWheelSpins);

  const referralProfitTotal = useMemo(
    () =>
      portfolio.bills
        .filter((bill) => bill.type === 'dividend' && bill.title.includes('ভাগাভাগি'))
        .reduce((sum, bill) => sum + bill.amount, 0),
    [portfolio.bills]
  );

  const handleSpinWheel = async () => {
    if (isSpinning) return;

    if (isSupabaseConfigured) {
      setIsSpinning(true);
      setSpinResult(null);

      const res = await spinFortuneWheelInSupabase();
      if (!res.ok || res.prizeIndex === undefined || !res.portfolio) {
        setSpinResult(
          res.error ??
            'ভাগ্যের চাকা ঘুরাতে প্রথম লেভেলের (প্রথম অধিনস্তর) কোনো সদস্যের প্যাকেজ ক্রয় থাকতে হবে।'
        );
        setIsSpinning(false);
        return;
      }

      const sliceAngle = 360 / WHEEL_PRIZES.length;
      const targetOffset = 360 - (res.prizeIndex * sliceAngle + sliceAngle / 2);
      const nextRotation = wheelRotation + 1440 + targetOffset - (wheelRotation % 360);
      setWheelRotation(nextRotation);

      if (spinTimerRef.current) window.clearTimeout(spinTimerRef.current);
      spinTimerRef.current = window.setTimeout(() => {
        setExtras((prev) => ({
          ...prev,
          points: res.points ?? prev.points,
          spinsUsedToday: res.spinsUsedToday ?? prev.spinsUsedToday + 1,
          tier1SpinsUsed: res.tier1SpinsUsed ?? (prev.tier1SpinsUsed ?? 0) + 1,
        }));
        onPortfolioUpdated?.(res.portfolio!);
        setSpinResult(`অভিনন্দন! আপনি জিতেছেন ${res.label}`);
        setIsSpinning(false);
      }, 2650);
      return;
    }

    if (remainingWheelSpins <= 0) {
      setSpinResult(
        'ভাগ্যের চাকা ঘুরাতে প্রথম লেভেলের (প্রথম অধিনস্তর) কোনো সদস্যের প্যাকেজ ক্রয় থাকতে হবে।'
      );
      return;
    }

    setIsSpinning(true);
    setSpinResult(null);

    const prizeIdx = Math.floor(Math.random() * WHEEL_PRIZES.length);
    const sliceAngle = 360 / WHEEL_PRIZES.length;
    const targetOffset = 360 - (prizeIdx * sliceAngle + sliceAngle / 2);
    const nextRotation = wheelRotation + 1440 + targetOffset - (wheelRotation % 360);
    setWheelRotation(nextRotation);

    if (spinTimerRef.current) window.clearTimeout(spinTimerRef.current);
    spinTimerRef.current = window.setTimeout(() => {
      const won = WHEEL_PRIZES[prizeIdx];
      setExtras((prev) => ({
        ...prev,
        points: prev.points + won.points,
        spinsUsedToday: prev.spinsUsedToday + 1,
        tier1SpinsUsed: (prev.tier1SpinsUsed ?? 0) + 1,
      }));
      if (won.amount > 0) {
        onCreditBonus(won.amount, `ভাগ্যের চাকা বোনাস (${won.label})`);
      }
      setSpinResult(`অভিনন্দন! আপনি জিতেছেন ${won.label}`);
      setIsSpinning(false);
    }, 2650);
  };

  const isValidWalletNumber = (provider: string, rawNumber: string) => {
    const clean = rawNumber.replace(/[\s-]/g, '');
    if (provider === 'ব্যাংক') {
      return /^[A-Za-z0-9]{8,24}$/.test(clean);
    }
    return /^01[3-9]\d{8}$/.test(clean);
  };

  const handleSendEmailOtp = async () => {
    if (extras.bankCard || otpCooldown > 0 || isSendingOtp) return;
    const trimmedEmail = registeredBankEmail;
    if (!isValidStrictComEmail(trimmedEmail)) {
      setBankError('আপনার প্রদত্ত মেইল সঠিক নয়');
      return;
    }
    if (!isSupabaseConfigured) {
      setBankError('ইমেইল ওটিপি পাঠাতে সার্ভার সংযোগ প্রয়োজন।');
      return;
    }

    setIsSendingOtp(true);
    setBankError('');
    const res = await sendBankEmailOtpInSupabase(trimmedEmail);
    setIsSendingOtp(false);
    if (!res.ok) {
      setBankError(res.error ?? 'ইমেইলে ওটিপি পাঠানো যায়নি।');
      return;
    }

    const until = Date.now() + OTP_COOLDOWN_SECONDS * 1000;
    try {
      sessionStorage.setItem(getBankOtpStorageKey(account.id), String(until));
    } catch {
      // Ignore storage errors
    }
    setOtpSent(true);
    setOtpInput('');
    setOtpCooldown(OTP_COOLDOWN_SECONDS);
  };

  const handleSaveBank = async (e: FormEvent) => {
    e.preventDefault();
    if (extras.bankCard || isSavingBank) return;

    if (bankHolder.trim().length < 2) {
      setBankError('অ্যাকাউন্ট নাম লিখুন।');
      return;
    }
    if (!bankProvider) {
      setBankError('ওয়ালেট যাচাই করুন থেকে একটি মাধ্যম নির্বাচন করুন।');
      return;
    }
    if (!isValidWalletNumber(bankProvider, bankNumber)) {
      setBankError(
        bankProvider === 'ব্যাংক'
          ? 'সঠিক ব্যাংক অ্যাকাউন্ট নাম্বার দিন (কমপক্ষে ৮ সংখ্যা)।'
          : 'সঠিক ১১ সংখ্যার মোবাইল ওয়ালেট নাম্বার দিন।'
      );
      return;
    }
    const trimmedEmail = registeredBankEmail;
    if (!isValidStrictComEmail(trimmedEmail)) {
      setBankError('আপনার প্রদত্ত মেইল সঠিক নয়');
      return;
    }
    if (!otpSent) {
      setBankError('প্রথমে ইমেইলে ওটিপি পাঠান।');
      return;
    }
    if (!/^\d{6,8}$/.test(otpInput.trim())) {
      setBankError('আপনার ইমেইলে পাঠানো ৬ সংখ্যার ওটিপি কোড লিখুন।');
      return;
    }
    if (!isSupabaseConfigured) {
      setBankError('সার্ভার সংযোগ পাওয়া যায়নি।');
      return;
    }

    setIsSavingBank(true);
    setBankError('');

    const verifyRes = await verifyBankEmailOtpInSupabase(trimmedEmail, otpInput.trim());
    if (!verifyRes.ok) {
      setIsSavingBank(false);
      setBankError(verifyRes.error ?? 'ওটিপি কোডটি সঠিক নয়।');
      return;
    }

    const newCard: BankCardInfo = {
      provider: bankProvider,
      accountName: bankHolder.trim(),
      accountNumber: bankNumber.replace(/[\s-]/g, ''),
      email: trimmedEmail,
      boundAt: new Date().toISOString(),
    };

    const saved = await saveBankCardToSupabase(account.id, newCard);
    setIsSavingBank(false);
    if (!saved) {
      setBankError('ব্যাংক কার্ড সংরক্ষণ করা যায়নি। আবার চেষ্টা করুন।');
      return;
    }

    try {
      sessionStorage.removeItem(getBankOtpStorageKey(account.id));
    } catch {
      // Ignore storage errors
    }

    setExtras((prev) => {
      if (prev.bankCard) return prev;
      return {
        ...prev,
        bankCard: newCard,
      };
    });
    onBankCardUpdatedRef.current?.(newCard);
    setOtpInput('');
    setWalletMenuOpen(false);
    setBankError('');
  };

  const normalizePointDigits = (raw: string) => {
    const bnToEn: Record<string, string> = {
      '০': '0',
      '১': '1',
      '২': '2',
      '৩': '3',
      '৪': '4',
      '৫': '5',
      '৬': '6',
      '৭': '7',
      '৮': '8',
      '৯': '9',
    };
    return raw
      .replace(/[০-৯]/g, (d) => bnToEn[d] ?? d)
      .replace(/\D/g, '');
  };

  const parsedPointsToConvert = Number(pointsInput || '0');
  const convertedTakaAmount = Number(((parsedPointsToConvert / 1000) * 100).toFixed(2));

  const handleConvertPoints = async (e: FormEvent) => {
    e.preventDefault();
    if (isConvertingPoints) return;

    if (!Number.isFinite(parsedPointsToConvert) || parsedPointsToConvert <= 0) {
      setPointsFeedback({ type: 'err', text: 'কনভার্ট করার জন্য সঠিক পয়েন্ট সংখ্যা লিখুন।' });
      return;
    }
    if (parsedPointsToConvert < 1000) {
      setPointsFeedback({ type: 'err', text: 'কমপক্ষে ১,০০০ পয়েন্ট ছাড়া কনভার্ট হবে না।' });
      return;
    }
    if (parsedPointsToConvert > extras.points) {
      setPointsFeedback({ type: 'err', text: 'আপনার অ্যাকাউন্টে পর্যাপ্ত পয়েন্ট নেই।' });
      return;
    }

    if (isSupabaseConfigured) {
      setIsConvertingPoints(true);
      const res = await convertPointsInSupabase(parsedPointsToConvert);
      setIsConvertingPoints(false);
      if (!res.ok || !res.portfolio) {
        setPointsFeedback({ type: 'err', text: res.error ?? 'পয়েন্ট কনভার্ট করা যায়নি।' });
        return;
      }
      setExtras((prev) => ({
        ...prev,
        points: res.points ?? Math.max(0, prev.points - parsedPointsToConvert),
      }));
      onPortfolioUpdated?.(res.portfolio);
      setPointsInput('');
      setPointsFeedback({
        type: 'ok',
        text: `${parsedPointsToConvert} পয়েন্ট থেকে ${formatCompactTaka(
          res.taka ?? convertedTakaAmount
        )} আপনার ব্যালেন্সে যোগ হয়েছে।`,
      });
      return;
    }

    setExtras((prev) => ({
      ...prev,
      points: prev.points - parsedPointsToConvert,
    }));
    onCreditBonus(
      convertedTakaAmount,
      `পয়েন্ট কনভার্ট (${parsedPointsToConvert} পয়েন্ট)`,
      'পয়েন্ট থেকে টাকায় রূপান্তর'
    );
    setPointsInput('');
    setPointsFeedback({
      type: 'ok',
      text: `${parsedPointsToConvert} পয়েন্ট থেকে ${formatCompactTaka(convertedTakaAmount)} আপনার ব্যালেন্সে যোগ হয়েছে।`,
    });
  };

  const handleUpdateSecurity = async (e: FormEvent) => {
    e.preventDefault();
    if (!currentLoginPass) {
      setSecurityFeedback({ type: 'err', text: 'বর্তমান লগইন পাসওয়ার্ড লিখুন।' });
      return;
    }
    if (!isSupabaseConfigured && currentLoginPass !== account.password) {
      setSecurityFeedback({ type: 'err', text: 'বর্তমান লগইন পাসওয়ার্ড সঠিক নয়।' });
      return;
    }
    if (newLoginPass.length < 6) {
      setSecurityFeedback({
        type: 'err',
        text: 'নতুন লগইন পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।',
      });
      return;
    }
    if (newLoginPass === currentLoginPass) {
      setSecurityFeedback({
        type: 'err',
        text: 'নতুন লগইন পাসওয়ার্ড বর্তমান পাসওয়ার্ড থেকে আলাদা হতে হবে।',
      });
      return;
    }
    if (
      account.withdrawalPassword &&
      newLoginPass.trim() === account.withdrawalPassword.trim()
    ) {
      setSecurityFeedback({
        type: 'err',
        text: 'লগইন পাসওয়ার্ড এবং উত্তোলন পাসওয়ার্ড একই হবে না।',
      });
      return;
    }
    if (newLoginPass !== confirmNewLoginPass) {
      setSecurityFeedback({
        type: 'err',
        text: 'নতুন লগইন পাসওয়ার্ড দুটি মিলছে না।',
      });
      return;
    }

    setIsUpdatingSecurity(true);
    const result = await onUpdateLoginPassword(currentLoginPass, newLoginPass);
    setIsUpdatingSecurity(false);

    if (!result.ok) {
      setSecurityFeedback({
        type: 'err',
        text: result.error ?? 'লগইন পাসওয়ার্ড পরিবর্তন করা যায়নি।',
      });
      return;
    }

    setCurrentLoginPass('');
    setNewLoginPass('');
    setConfirmNewLoginPass('');
    setSecurityFeedback({ type: 'ok', text: 'লগইন পাসওয়ার্ড সফলভাবে পরিবর্তন হয়েছে।' });
  };

  const handleAdminDecideDeposit = async (id: string, action: 'approve' | 'reject') => {
    if (adminBusyId) return;
    setAdminBusyId(id);
    setAdminFeedback(null);
    const res = await adminDecideDepositInSupabase(id, action);
    setAdminBusyId(null);
    if (!res.ok) {
      setAdminFeedback({ type: 'err', text: res.error ?? 'রিচার্জ আপডেট করা যায়নি।' });
      return;
    }
    setAdminFeedback({
      type: 'ok',
      text: action === 'approve' ? 'রিচার্জ অনুমোদন ও ব্যালেন্স যোগ হয়েছে।' : 'রিচার্জ বাতিল করা হয়েছে।',
    });
    await loadAdminData();
    await onRefreshRemotePortfolio?.();
  };

  const handleAdminDecideWithdrawal = async (id: string, action: 'approve' | 'reject') => {
    if (adminBusyId) return;
    setAdminBusyId(id);
    setAdminFeedback(null);
    const res = await adminDecideWithdrawalInSupabase(id, action);
    setAdminBusyId(null);
    if (!res.ok) {
      setAdminFeedback({ type: 'err', text: res.error ?? 'উত্তোলন আপডেট করা যায়নি।' });
      return;
    }
    setAdminFeedback({
      type: 'ok',
      text:
        action === 'approve'
          ? 'উত্তোলন অনুমোদন সম্পন্ন হয়েছে।'
          : 'উত্তোলন বাতিল ও ব্যালেন্স রিফান্ড হয়েছে।',
    });
    await loadAdminData();
    await onRefreshRemotePortfolio?.();
  };

  const handleSaveAdminSettings = async (e: FormEvent) => {
    e.preventDefault();
    if (isSavingAdminSettings) return;
    setIsSavingAdminSettings(true);
    setAdminFeedback(null);
    const cleanSettings: PaymentSettings = {
      bkashNumber: settingsForm.bkashNumber.trim(),
      nagadNumber: settingsForm.nagadNumber.trim(),
      rocketNumber: settingsForm.rocketNumber.trim(),
      supportTelegram: settingsForm.supportTelegram.trim(),
      supportWhatsapp: settingsForm.supportWhatsapp.trim(),
    };
    const res = await adminUpdatePaymentSettingsInSupabase(cleanSettings);
    setIsSavingAdminSettings(false);
    if (!res.ok) {
      setAdminFeedback({ type: 'err', text: res.error ?? 'পেমেন্ট নম্বর সেভ করা যায়নি।' });
      return;
    }
    onPaymentSettingsUpdated?.(cleanSettings);
    setAdminFeedback({ type: 'ok', text: 'পেমেন্ট ও সাপোর্ট নম্বর সফলভাবে সংরক্ষিত হয়েছে।' });
  };

  const handleAdminDecideReward = async (id: string, action: 'approve' | 'reject') => {
    if (adminBusyId) return;
    setAdminBusyId(id);
    setAdminFeedback(null);
    const res = await adminDecideRewardClaimInSupabase(id, action);
    setAdminBusyId(null);
    if (!res.ok) {
      setAdminFeedback({ type: 'err', text: res.error ?? 'আবেদন আপডেট করা যায়নি।' });
      return;
    }
    setAdminFeedback({
      type: 'ok',
      text:
        action === 'approve'
          ? 'বেতন/পুরস্কার অনুমোদন করে ব্যালেন্সে পাঠানো হয়েছে।'
          : 'বেতন/পুরস্কারের আবেদন বাতিল করা হয়েছে।',
    });
    await loadAdminData();
    await onRefreshRemotePortfolio?.();
  };

  const pendingDepositCount = adminDeposits.filter((d) => d.status === 'pending').length;
  const pendingWithdrawalCount = adminWithdrawals.filter((w) => w.auditStatus === 'pending').length;
  const pendingRewardCount = adminRewards.filter((r) => r.status === 'pending').length;
  const totalAdminPending = pendingDepositCount + pendingWithdrawalCount + pendingRewardCount;

  const menuRows = [
    ...(account.isAdmin
      ? [
          {
            id: 'admin',
            label: 'অ্যাডমিন প্যানেল',
            icon: ShieldCheck,
            value:
              totalAdminPending > 0
                ? `${totalAdminPending} টি পেন্ডিং`
                : 'রিচার্জ, উত্তোলন ও বেতন',
            onClick: () => {
              setAdminFeedback(null);
              setActiveSheet('admin');
            },
          },
        ]
      : []),
    {
      id: 'bill',
      label: 'আমার বিল',
      icon: Receipt,
      onClick: onOpenBills,
    },
    {
      id: 'commission',
      label: 'ভাগাভাগি মুনাফা',
      icon: Award,
      onClick: () => setActiveSheet('commission'),
    },
    {
      id: 'friends',
      label: 'আমার বন্ধু',
      icon: Users,
      onClick: () => setActiveSheet('friends'),
    },
    {
      id: 'bank',
      label: 'ব্যাংক কার্ড বাঁধুন',
      icon: Landmark,
      value: extras.bankCard ? `${extras.bankCard.provider} · সংরক্ষিত` : undefined,
      onClick: () => {
        setBankError('');
        setOtpInput('');
        setActiveSheet('bank');
      },
    },
    {
      id: 'about',
      label: 'আমাদের সম্পর্কে',
      icon: Home,
      onClick: () => setActiveSheet('about'),
    },
    {
      id: 'download',
      label: 'অ্যাপ ডাউনলোড করুন',
      icon: Download,
      onClick: () => setActiveSheet('download'),
    },
  ];

  if (activeSheet === null) {
    return (
      <div className="mx-auto w-full max-w-2xl pb-4">
        <div className="overflow-hidden bg-white sm:rounded-[22px]">
          <div className="relative bg-[#158f58] px-5 pb-12 pt-5 text-white sm:px-7">
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setActiveSheet('settings')}
                aria-label="অ্যাকাউন্ট সেটিংস"
                className="flex h-[40px] w-[40px] cursor-pointer items-center justify-center rounded-full text-white/90 transition-colors hover:bg-white/10"
              >
                <Settings className="h-[22px] w-[22px]" strokeWidth={1.85} />
              </button>
            </div>

            <div className="mt-1 flex items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <div className="relative shrink-0">
                  <div className="flex h-[68px] w-[68px] items-center justify-center rounded-full bg-[#e8f6ec] text-[26px] font-bold text-[#146e44]">
                    {account.username.charAt(0).toUpperCase()}
                  </div>
                  <span className="absolute -bottom-0.5 -right-0.5 flex h-[24px] min-w-[28px] items-center justify-center rounded-full bg-[#124029] px-1.5 text-[11px] font-semibold text-[#e6f5c9]">
                    {levelShort}
                  </span>
                </div>

                <div className="min-w-0">
                  <p className="text-[20px] font-bold leading-tight tracking-tight text-white tabular-nums">
                    ID:{numericId}
                  </p>
                  <p className="mt-1 truncate text-[13.5px] font-medium text-white/90">
                    {account.username}
                  </p>
                  <p className="truncate text-[12px] text-white/75">
                    {maskEmailOrName(account.email)}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setPointsInput('');
                  setPointsFeedback(null);
                  setActiveSheet('points');
                }}
                className="flex shrink-0 cursor-pointer items-center gap-1 rounded-full bg-[#e8d15c] px-3.5 py-1.5 text-[13px] leading-normal text-[#15301d] whitespace-nowrap transition-colors hover:bg-[#dec54b] active:scale-[0.98]"
              >
                <span className="font-semibold">পয়েন্ট:</span>
                <span className="font-bold tabular-nums">{extras.points}</span>
              </button>
            </div>
          </div>

          <div className="relative z-10 -mt-7 px-4 sm:px-6">
            <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-t-[18px] bg-[#163826] px-4 py-3 text-white">
              <div className="flex items-center gap-2 whitespace-nowrap">
                <Gem className="h-4 w-4 shrink-0 text-[#c7e055]" strokeWidth={1.9} />
                <span className="text-[13.5px] font-medium leading-normal text-white/95">
                  লেভেল: <strong className="font-bold text-[#d7ee6e]">{vipLevel}</strong>
                </span>
              </div>

              <div className="flex items-center gap-1.5 rounded-full bg-[#e8d15c] px-3.5 py-1.5 text-[13px] leading-normal text-[#15301d] whitespace-nowrap">
                <span className="font-semibold">একাউন্ট ব্যালেন্স:</span>
                <span className="font-bold tabular-nums">{formatTaka(portfolio.balance)}</span>
              </div>
            </div>
          </div>

          <div className="bg-white px-4 pb-2 pt-5 sm:px-6">
            <div className="grid grid-cols-2 gap-3.5">
              <button
                type="button"
                onClick={onOpenRecharge}
                className="h-[46px] cursor-pointer rounded-full bg-[#15945b] text-[15.5px] font-bold text-white transition-colors hover:bg-[#117e4d] active:scale-[0.985]"
              >
                রিচার্জ
              </button>
              <button
                type="button"
                onClick={onOpenWithdraw}
                className="h-[46px] cursor-pointer rounded-full bg-[#dba41d] text-[15.5px] font-bold text-white transition-colors hover:bg-[#c59216] active:scale-[0.985]"
              >
                নগদ উত্তোলন
              </button>
            </div>

            <div className="mt-5 flex items-center justify-between gap-4 overflow-hidden rounded-[18px] bg-[#eaf5ec] px-4 py-4 sm:px-5">
              <MatteWheelGraphic size={92} />

              <div className="flex-1 text-right">
                <p className="text-[12px] font-semibold text-[#13824f]">শেয়ারিং রিওয়ার্ডস</p>
                <h2 className="mt-0.5 text-[20px] font-bold leading-snug tracking-tight text-[#123320]">
                  ভাগ্যের চাকা
                </h2>
                <button
                  type="button"
                  onClick={() => {
                    setSpinResult(null);
                    setActiveSheet('wheel');
                  }}
                  className="mt-3 inline-flex h-[36px] cursor-pointer items-center justify-center rounded-full bg-[#e0b22a] px-5 text-[13px] font-bold text-[#142c1c] transition-colors hover:bg-[#cfa21e]"
                >
                  অংশগ্রহণ করুন
                </button>
              </div>
            </div>

            <div className="mt-4 divide-y divide-[#edf3ee]">
              {menuRows.map((row) => {
                const Icon = row.icon;
                return (
                  <button
                    key={row.id}
                    type="button"
                    onClick={row.onClick}
                    className="flex min-h-[54px] w-full cursor-pointer items-center justify-between gap-3 py-3 text-left transition-colors hover:bg-[#f7fbf8]"
                  >
                    <div className="flex items-center gap-3.5">
                      <Icon
                        className="h-[20px] w-[20px] shrink-0 text-[#14945a]"
                        strokeWidth={1.9}
                        aria-hidden="true"
                      />
                      <span className="text-[15.5px] font-medium text-[#1b3424]">{row.label}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      {row.value && (
                        <span className="text-xs font-medium text-[#14945a]">{row.value}</span>
                      )}
                      <ChevronRight className="h-4.5 w-4.5 text-[#8ea597]" aria-hidden="true" />
                    </div>
                  </button>
                );
              })}

              <button
                type="button"
                onClick={onLogout}
                className="flex min-h-[54px] w-full cursor-pointer items-center justify-between gap-3 py-3 text-left transition-colors hover:bg-[#fdf6f6]"
              >
                <div className="flex items-center gap-3.5">
                  <LogOut
                    className="h-[20px] w-[20px] shrink-0 text-[#c94a4a]"
                    strokeWidth={1.9}
                    aria-hidden="true"
                  />
                  <span className="text-[15.5px] font-medium text-[#b53e3e]">লগআউট</span>
                </div>
                <ChevronRight className="h-4.5 w-4.5 text-[#cfa0a0]" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (activeSheet === 'friends') {
    return <MyTeamView account={account} onClose={() => setActiveSheet(null)} />;
  }

  if (activeSheet === 'points') {
    return (
      <div className="min-h-screen w-full bg-[#f3f8f4] text-[#10291a]">
        <div className="mx-auto w-full max-w-2xl pb-8 sm:pt-4">
          <div className="overflow-hidden bg-white sm:rounded-[22px]">
            <div className="bg-[#158f58] px-4 pb-11 pt-3 text-white sm:px-6">
              <div className="relative flex h-[44px] items-center justify-center">
                <button
                  type="button"
                  onClick={() => setActiveSheet(null)}
                  aria-label="পিছনে যান"
                  className="absolute left-0 flex h-[40px] w-[40px] cursor-pointer items-center justify-center rounded-full text-white transition-colors hover:bg-white/10"
                >
                  <ChevronLeft className="h-6 w-6" strokeWidth={2} />
                </button>
                <h1 className="text-[17px] font-bold text-white">পয়েন্ট কনভার্ট</h1>
              </div>

              <div className="mt-3 flex items-center justify-between gap-3 px-1">
                <div>
                  <p className="text-[12.5px] font-medium text-white/80">রূপান্তর হার</p>
                  <p className="mt-0.5 text-[17px] font-bold text-white">
                    ১,০০০ পয়েন্ট = ১০০ টাকা
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-1 rounded-full bg-[#e8d15c] px-3.5 py-1.5 text-[13px] leading-normal text-[#15301d] whitespace-nowrap">
                  <span className="font-semibold">পয়েন্ট:</span>
                  <span className="font-bold tabular-nums">{extras.points}</span>
                </div>
              </div>
            </div>

            <div className="relative z-10 -mt-6 px-4 sm:px-6">
              <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-t-[18px] bg-[#163826] px-4 py-3 text-white">
                <div className="flex items-center gap-2 whitespace-nowrap">
                  <Gem className="h-4 w-4 shrink-0 text-[#c7e055]" strokeWidth={1.9} />
                  <span className="text-[13.5px] font-medium leading-normal text-white/95">
                    মোট পয়েন্ট: <strong className="font-bold text-[#d7ee6e] tabular-nums">{extras.points}</strong>
                  </span>
                </div>

                <div className="flex items-center gap-1.5 rounded-full bg-[#e8d15c] px-3.5 py-1.5 text-[13px] leading-normal text-[#15301d] whitespace-nowrap">
                  <span className="font-semibold">একাউন্ট ব্যালেন্স:</span>
                  <span className="font-bold tabular-nums">{formatTaka(portfolio.balance)}</span>
                </div>
              </div>
            </div>

            <form onSubmit={handleConvertPoints} className="space-y-4 bg-white px-4 pb-6 pt-5 sm:px-6">
              <div className="rounded-[18px] bg-[#f4f8f5] p-4">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="convert-points-input"
                    className="text-[13.5px] font-semibold text-[#1b3424]"
                  >
                    পয়েন্ট বসান
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setPointsInput(extras.points > 0 ? String(extras.points) : '');
                      if (pointsFeedback) setPointsFeedback(null);
                    }}
                    className="cursor-pointer rounded-full bg-[#e8d15c] px-3 py-1 text-[12px] font-bold text-[#15301d] transition-colors hover:bg-[#dec54b]"
                  >
                    সব পয়েন্ট
                  </button>
                </div>

                <div className="mt-2 flex items-center gap-2">
                  <input
                    id="convert-points-input"
                    type="text"
                    inputMode="numeric"
                    value={pointsInput}
                    onChange={(e) => {
                      setPointsInput(normalizePointDigits(e.target.value));
                      if (pointsFeedback) setPointsFeedback(null);
                    }}
                    placeholder="যেমন: 1000"
                    className="w-full bg-transparent text-[25px] font-bold tabular-nums text-[#10291a] placeholder:text-[18px] placeholder:font-normal placeholder:text-[#8ea597] focus:outline-none"
                  />
                  <span className="shrink-0 text-[14px] font-semibold text-[#14945a]">পয়েন্ট</span>
                </div>
              </div>

              <div className="flex justify-center">
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#163826] text-[#d7ee6e]">
                  <ArrowDown className="h-4.5 w-4.5" strokeWidth={2.2} />
                </span>
              </div>

              <div className="rounded-[18px] bg-[#eaf5ec] p-4">
                <p className="text-[13.5px] font-semibold text-[#13824f]">টাকায় কনভার্ট (৳)</p>
                <p className="mt-1.5 text-[28px] font-bold tabular-nums text-[#10291a]">
                  {formatCompactTaka(convertedTakaAmount)}
                </p>
                <p className="mt-1 text-[12px] text-[#4c6958]">
                  সর্বনিম্ন ১,০০০ পয়েন্ট (১০০৳) হলে টাকায় কনভার্ট করে ব্যালেন্সে যোগ করা যাবে।
                </p>
              </div>

              {pointsFeedback && (
                <p
                  className={`text-xs font-semibold ${
                    pointsFeedback.type === 'ok' ? 'text-[#15945b]' : 'text-rose-600'
                  }`}
                >
                  {pointsFeedback.text}
                </p>
              )}

              <button
                type="submit"
                disabled={isConvertingPoints}
                className="h-[46px] w-full cursor-pointer rounded-full bg-[#15945b] text-[15.5px] font-bold text-white transition-colors hover:bg-[#117e4d] active:scale-[0.985] disabled:opacity-65"
              >
                {isConvertingPoints ? 'কনভার্ট হচ্ছে...' : 'টাকায় কনভার্ট করুন'}
              </button>
            </form>
          </div>
        </div>
      </div>
    );
  }

  return (
    <>
      {/* PAGE 1: Wheel of Fortune */}
      <CleanSheet
        open={activeSheet === 'wheel'}
        onClose={() => setActiveSheet(null)}
        title="ভাগ্যের চাকা"
        subtitle="শুধুমাত্র আপনার প্রথম অধিনস্তর (১ম লেভেল) সদস্যদের প্যাকেজ ক্রয় থেকে স্পিন গণনা হবে"
      >
        <div className="flex flex-col items-center py-2 text-center">
          <div className="mb-4 grid w-full grid-cols-3 gap-2 rounded-2xl bg-[#f3f9f5] px-3 py-3 text-center">
            <div>
              <p className="text-[11.5px] text-[#5d7767]">১ম লেভেল ক্রেতা</p>
              <p className="mt-0.5 text-[16px] font-bold tabular-nums text-[#10291a]">
                {earnedWheelSpins} জন
              </p>
            </div>
            <div className="border-x border-[#e2ede5]">
              <p className="text-[11.5px] text-[#5d7767]">ব্যবহৃত স্পিন</p>
              <p className="mt-0.5 text-[16px] font-bold tabular-nums text-[#10291a]">
                {usedWheelSpins} টি
              </p>
            </div>
            <div>
              <p className="text-[11.5px] text-[#5d7767]">বাকি স্পিন</p>
              <p className="mt-0.5 text-[16px] font-bold tabular-nums text-[#128953]">
                {remainingWheelSpins} টি
              </p>
            </div>
          </div>

          <div className="mb-1 h-0 w-0 border-x-[8px] border-t-[13px] border-x-transparent border-t-[#143a25]" />
          <MatteWheelGraphic rotation={wheelRotation} size={210} />

          {spinResult && (
            <p className="mt-4 rounded-xl bg-[#eef8f0] px-4 py-2 text-sm font-bold text-[#107d4b]">
              {spinResult}
            </p>
          )}

          {remainingWheelSpins <= 0 && !spinResult && (
            <p className="mt-4 rounded-xl bg-[#faf7eb] px-4 py-2 text-xs font-medium text-[#7c5f12]">
              প্রথম লেভেলের কোনো সদস্য প্যাকেজ ক্রয় করলে তবেই আপলাইন হিসেবে ভাগ্যের চাকা ঘুরাতে
              পারবেন।
            </p>
          )}

          <button
            type="button"
            disabled={isSpinning}
            onClick={handleSpinWheel}
            className={`mt-5 flex h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-full text-[15.5px] font-bold transition-colors disabled:opacity-65 ${
              remainingWheelSpins > 0
                ? 'bg-[#15945b] text-white hover:bg-[#117e4d]'
                : 'bg-[#e8f1eb] text-[#6d8776] hover:bg-[#dfece3]'
            }`}
          >
            <Sparkles className="h-4.5 w-4.5" />
            <span>
              {isSpinning
                ? 'চাকা ঘুরছে...'
                : remainingWheelSpins > 0
                  ? `এখনই স্পিন করুন (${remainingWheelSpins} টি বাকি)`
                  : '১ম লেভেলে প্যাকেজ ক্রয় প্রয়োজন'}
            </span>
          </button>
        </div>
      </CleanSheet>

      {/* PAGE 2: Shared Profit */}
      <CleanSheet
        open={activeSheet === 'commission'}
        onClose={() => setActiveSheet(null)}
        title="ভাগাভাগি মুনাফা"
        subtitle="আমন্ত্রিত বন্ধুদের বিনিয়োগ থেকে প্রাপ্ত ভাগাভাগি মুনাফা"
      >
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 rounded-2xl bg-[#f3f9f5] p-4">
            <div>
              <p className="text-xs text-[#5d7767]">মোট ভাগাভাগি মুনাফা</p>
              <p className="mt-1 text-xl font-bold tabular-nums text-[#128953]">
                {formatTaka(referralProfitTotal)}
              </p>
            </div>
            <div>
              <p className="text-xs text-[#5d7767]">মুনাফার হার</p>
              <p className="mt-1 text-xl font-bold tabular-nums text-[#142c1e]">৮%</p>
            </div>
          </div>

          <p className="text-sm leading-relaxed text-[#4f6a5a]">
            আপনার ব্যক্তিগত আমন্ত্রণ লিংক বন্ধুদের সাথে শেয়ার করুন। প্রথম স্তরের বন্ধুদের প্রতিটি
            সার্ভার ও ফ্যাসিলিটি প্যাকেজ ভাড়ায় ৮% সরাসরি ভাগাভাগি মুনাফা আপনার ব্যালেন্সে যোগ হবে।
          </p>

          <div className="rounded-2xl border border-emerald-950/10 bg-[#f6fbf8] p-4 text-center">
            <div className="mx-auto mb-3 flex h-[164px] w-[164px] items-center justify-center rounded-2xl border border-emerald-950/10 bg-white p-2 shadow-xs">
              {commissionQrUrl ? (
                <img
                  src={commissionQrUrl}
                  alt="আমন্ত্রণ QR কোড"
                  width={148}
                  height={148}
                  className="h-[148px] w-[148px]"
                />
              ) : (
                <Loader2 className="h-6 w-6 animate-spin text-[#15945b]" aria-hidden="true" />
              )}
            </div>
            <p className="text-xs text-[#5d7767]">রেফার কোড</p>
            <p className="mt-0.5 font-mono text-lg font-bold tracking-widest text-[#10291a]">
              {shareReferralCode}
            </p>
            {commissionQrUrl && (
              <a
                href={commissionQrUrl}
                download={`equinix-qr-${shareReferralCode}.png`}
                className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-[#0d7a47] hover:underline"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span>QR কোড সেভ করুন</span>
              </a>
            )}
            <div className="mt-3 flex items-center gap-2 rounded-xl border border-emerald-950/10 bg-white p-1.5 pl-3">
              <span className="flex-1 truncate text-left text-xs font-medium text-[#3b5745]">
                {shareInviteLink}
              </span>
              <button
                type="button"
                onClick={async () => {
                  let ok = false;
                  try {
                    if (navigator.clipboard?.writeText) {
                      await navigator.clipboard.writeText(shareInviteLink);
                      ok = true;
                    }
                  } catch {
                    ok = false;
                  }
                  if (!ok) {
                    try {
                      const ta = document.createElement('textarea');
                      ta.value = shareInviteLink;
                      ta.setAttribute('readonly', '');
                      ta.style.position = 'fixed';
                      ta.style.opacity = '0';
                      document.body.appendChild(ta);
                      ta.select();
                      document.execCommand('copy');
                      ta.remove();
                    } catch {
                      // Ignore fallback errors
                    }
                  }
                  setCommissionLinkCopied(true);
                  window.setTimeout(() => setCommissionLinkCopied(false), 2000);
                }}
                className="h-[34px] shrink-0 cursor-pointer rounded-lg bg-[#15945b] px-3 text-xs font-bold text-white hover:bg-[#117e4d]"
              >
                {commissionLinkCopied ? 'কপি হয়েছে' : 'লিংক কপি'}
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              setActiveSheet(null);
              onOpenShare();
            }}
            className="flex h-[46px] w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-[#15945b] text-sm font-bold text-white hover:bg-[#117e4d]"
          >
            <Share2 className="h-4 w-4" />
            <span>আমন্ত্রণ লিংক শেয়ার করুন</span>
          </button>
        </div>
      </CleanSheet>

      {/* SHEET 4: Clean Row-Based Bank Card Binding (Locked Permanently Once Saved) */}
      <CleanSheet
        open={activeSheet === 'bank'}
        onClose={() => {
          setWalletMenuOpen(false);
          setActiveSheet(null);
        }}
        title="ব্যাংক কার্ড বাঁধুন"
      >
        {extras.bankCard ? (
          <div className="space-y-5">
            <dl className="divide-y divide-[#eef3ef]">
              <div className="flex items-center justify-between gap-4 py-3.5 text-[14.5px]">
                <dt className="text-[#5a7364]">অ্যাকাউন্ট নাম</dt>
                <dd className="font-semibold text-[#10291a]">{extras.bankCard.accountName}</dd>
              </div>
              <div className="flex items-center justify-between gap-4 py-3.5 text-[14.5px]">
                <dt className="text-[#5a7364]">অ্যাকাউন্ট নাম্বার</dt>
                <dd className="font-semibold tabular-nums text-[#10291a]">
                  {extras.bankCard.accountNumber}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-4 py-3.5 text-[14.5px]">
                <dt className="text-[#5a7364]">ওয়ালেট</dt>
                <dd className="font-semibold text-[#0d7a47]">{extras.bankCard.provider}</dd>
              </div>
              <div className="flex items-center justify-between gap-4 py-3.5 text-[14.5px]">
                <dt className="text-[#5a7364]">ইমেইল</dt>
                <dd className="truncate font-medium text-[#2c4636]">
                  {registeredBankEmail || extras.bankCard.email}
                </dd>
              </div>
            </dl>

            <p className="text-center text-xs text-[#60796a]">
              কার্ডটি সংরক্ষিত রয়েছে। নিরাপত্তার কারণে পুনরায় আর কার্ড বাঁধা যাবে না।
            </p>

            <button
              type="button"
              onClick={() => setActiveSheet(null)}
              className="h-[46px] w-full cursor-pointer rounded-full bg-[#15945b] text-sm font-semibold text-white transition-colors hover:bg-[#117e4d]"
            >
              ঠিক আছে
            </button>
          </div>
        ) : (
          <form onSubmit={handleSaveBank} className="space-y-4">
            <div className="divide-y divide-[#eef3ef]">
              <div className="py-3">
                <label className="block text-[12.5px] font-medium text-[#5c7566]">
                  অ্যাকাউন্ট নাম
                </label>
                <input
                  type="text"
                  value={bankHolder}
                  onChange={(e) => {
                    setBankHolder(e.target.value);
                    if (bankError) setBankError('');
                  }}
                  placeholder="অ্যাকাউন্টধারীর নাম লিখুন"
                  className="mt-1 w-full bg-transparent py-1 text-[15px] text-[#10291a] placeholder:text-[#9cb0a3] focus:outline-none"
                />
              </div>

              <div className="py-3">
                <label className="block text-[12.5px] font-medium text-[#5c7566]">
                  অ্যাকাউন্ট নাম্বার
                </label>
                <input
                  type="tel"
                  value={bankNumber}
                  onChange={(e) => {
                    setBankNumber(e.target.value);
                    if (bankError) setBankError('');
                  }}
                  placeholder="অ্যাকাউন্ট বা ওয়ালেট নাম্বার লিখুন"
                  className="mt-1 w-full bg-transparent py-1 text-[15px] tabular-nums text-[#10291a] placeholder:text-[#9cb0a3] focus:outline-none"
                />
              </div>

              <div className="py-3">
                <button
                  type="button"
                  onClick={() => setWalletMenuOpen((open) => !open)}
                  className="flex w-full cursor-pointer items-center justify-between gap-3 py-1 text-left focus:outline-none"
                >
                  <div>
                    <span className="block text-[12.5px] font-medium text-[#5c7566]">
                      ওয়ালেট যাচাই করুন
                    </span>
                    <span
                      className={`mt-1 block text-[15px] ${
                        bankProvider ? 'font-semibold text-[#0d7a47]' : 'text-[#9cb0a3]'
                      }`}
                    >
                      {bankProvider || 'বিকাশ / নগদ / রকেট নির্বাচন করুন'}
                    </span>
                  </div>
                  <ChevronDown
                    className={`h-4.5 w-4.5 shrink-0 text-[#6e8778] transition-transform ${
                      walletMenuOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                {walletMenuOpen && (
                  <div className="mt-2 divide-y divide-[#eef3ef] rounded-xl bg-[#f7faf8]">
                    {['বিকাশ', 'নগদ', 'রকেট', 'ব্যাংক'].map((item) => {
                      const selected = bankProvider === item;
                      return (
                        <button
                          key={item}
                          type="button"
                          onClick={() => {
                            setBankProvider(item);
                            setWalletMenuOpen(false);
                            if (bankError) setBankError('');
                          }}
                          className={`flex w-full cursor-pointer items-center justify-between px-4 py-3 text-left text-[14.5px] transition-colors hover:bg-[#edf6f0] ${
                            selected ? 'font-semibold text-[#0d7a47]' : 'text-[#1c3526]'
                          }`}
                        >
                          <span>{item}</span>
                          {selected && <Check className="h-4 w-4 text-[#0d7a47]" />}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="py-3">
                <div className="flex items-center justify-between gap-2">
                  <label className="block text-[12.5px] font-medium text-[#5c7566]">
                    নিবন্ধিত ইমেইল (স্থায়ী)
                  </label>
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#5c7566]">
                    <Lock className="h-3 w-3" />
                    পরিবর্তনযোগ্য নয়
                  </span>
                </div>
                <div className="mt-1 flex items-center justify-between gap-3">
                  <input
                    type="email"
                    value={registeredBankEmail}
                    readOnly
                    aria-readonly="true"
                    className="min-w-0 flex-1 cursor-not-allowed select-none bg-transparent py-1 text-[15px] font-medium text-[#4a6354] focus:outline-none"
                  />
                  <button
                    type="button"
                    disabled={otpCooldown > 0 || isSendingOtp}
                    onClick={() => void handleSendEmailOtp()}
                    className={`shrink-0 cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                      otpCooldown > 0 || isSendingOtp
                        ? 'cursor-not-allowed bg-[#edf3ef] text-[#6d8776]'
                        : 'bg-[#e7f5ed] text-[#0d7a47] hover:bg-[#d9efe2]'
                    }`}
                  >
                    {isSendingOtp
                      ? 'Sending...'
                      : otpCooldown > 0
                        ? formatOtpTimer(otpCooldown)
                        : 'Send OTP'}
                  </button>
                </div>

                {otpSent && (
                  <p className="mt-1.5 text-xs font-medium text-[#0d7a47]">
                    আপনার ইমেইলে ভেরিফিকেশন কোড পাঠানো হয়েছে (মেয়াদ ১০ মিনিট)। ইনবক্স বা স্প্যাম ফোল্ডার চেক করুন।
                  </p>
                )}
              </div>

              <div className="py-3">
                <label className="block text-[12.5px] font-medium text-[#5c7566]">
                  ইমেইল ওটিপি (OTP)
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={8}
                  value={otpInput}
                  onChange={(e) => {
                    setOtpInput(e.target.value.replace(/\D/g, '').slice(0, 8));
                    if (bankError) setBankError('');
                  }}
                  placeholder="ইমেইলে প্রাপ্ত ওটিপি কোড লিখুন"
                  className="mt-1 w-full bg-transparent py-1 font-mono text-[15px] tracking-widest tabular-nums text-[#10291a] placeholder:font-sans placeholder:tracking-normal placeholder:text-[#9cb0a3] focus:outline-none"
                />
              </div>
            </div>

            {bankError && <p className="text-xs font-medium text-rose-600">{bankError}</p>}

            <button
              type="submit"
              disabled={isSavingBank}
              className="h-[46px] w-full cursor-pointer rounded-full bg-[#15945b] text-[15px] font-semibold text-white transition-colors hover:bg-[#117e4d] disabled:opacity-65"
            >
              {isSavingBank ? 'সংরক্ষণ হচ্ছে...' : 'সংরক্ষণ করুন'}
            </button>
          </form>
        )}
      </CleanSheet>

      {/* SHEET: Admin Panel */}
      {account.isAdmin && (
        <CleanSheet
          open={activeSheet === 'admin'}
          onClose={() => setActiveSheet(null)}
          title="অ্যাডমিন প্যানেল"
          subtitle="রিচার্জ অনুমোদন, উত্তোলন অনুমোদন ও পেমেন্ট নম্বর পরিচালনা করুন"
        >
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setAdminTab('deposits')}
                  className={`cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-bold transition-colors ${
                    adminTab === 'deposits'
                      ? 'bg-[#15945b] text-white'
                      : 'bg-[#eef6f0] text-[#285038] hover:bg-[#e1efe6]'
                  }`}
                >
                  রিচার্জ ({pendingDepositCount})
                </button>
                <button
                  type="button"
                  onClick={() => setAdminTab('withdrawals')}
                  className={`cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-bold transition-colors ${
                    adminTab === 'withdrawals'
                      ? 'bg-[#15945b] text-white'
                      : 'bg-[#eef6f0] text-[#285038] hover:bg-[#e1efe6]'
                  }`}
                >
                  উত্তোলন ({pendingWithdrawalCount})
                </button>
                <button
                  type="button"
                  onClick={() => setAdminTab('rewards')}
                  className={`cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-bold transition-colors ${
                    adminTab === 'rewards'
                      ? 'bg-[#15945b] text-white'
                      : 'bg-[#eef6f0] text-[#285038] hover:bg-[#e1efe6]'
                  }`}
                >
                  বেতন ও বোনাস ({pendingRewardCount})
                </button>
                <button
                  type="button"
                  onClick={() => setAdminTab('settings')}
                  className={`cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-bold transition-colors ${
                    adminTab === 'settings'
                      ? 'bg-[#15945b] text-white'
                      : 'bg-[#eef6f0] text-[#285038] hover:bg-[#e1efe6]'
                  }`}
                >
                  নম্বর সেটিংস
                </button>
              </div>

              <button
                type="button"
                onClick={() => void loadAdminData()}
                disabled={isLoadingAdmin}
                aria-label="তালিকা রিফ্রেশ করুন"
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-[#f0f7f2] text-[#147d4d] hover:bg-[#e3f1e7]"
              >
                <RefreshCw className={`h-4 w-4 ${isLoadingAdmin ? 'animate-spin' : ''}`} />
              </button>
            </div>

            {adminFeedback && (
              <p
                className={`rounded-xl px-3.5 py-2.5 text-xs font-semibold ${
                  adminFeedback.type === 'ok'
                    ? 'bg-[#eef8f0] text-[#117e4d]'
                    : 'bg-rose-50 text-rose-600'
                }`}
              >
                {adminFeedback.text}
              </p>
            )}

            {adminTab === 'deposits' && (
              <div className="space-y-3">
                {adminDeposits.length === 0 ? (
                  <p className="rounded-xl bg-[#f4f8f5] py-8 text-center text-sm text-[#567160]">
                    এখনো কোনো রিচার্জ অনুরোধ নেই।
                  </p>
                ) : (
                  adminDeposits.map((dep) => (
                    <div
                      key={dep.id}
                      className="space-y-2 rounded-2xl bg-[#f6faf7] p-4 text-xs sm:text-[13px]"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-[#10291a]">
                          {dep.username} · {dep.method}
                        </span>
                        <span className="text-sm font-bold tabular-nums text-[#0d7a47]">
                          {formatTaka(dep.amount)}
                        </span>
                      </div>
                      <p className="text-[#4a6555]">
                        প্রেরক: <strong className="tabular-nums">{dep.senderNumber}</strong> · TrxID:{' '}
                        <strong className="font-mono text-[#10291a]">{dep.trxId}</strong>
                      </p>
                      <div className="flex items-center justify-between gap-2 pt-1">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                            dep.status === 'successful'
                              ? 'bg-[#dff4e7] text-[#0d7a47]'
                              : dep.status === 'rejected'
                                ? 'bg-rose-100 text-rose-700'
                                : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {dep.status === 'successful'
                            ? 'অনুমোদিত'
                            : dep.status === 'rejected'
                              ? 'বাতিল'
                              : 'অপেক্ষমান'}
                        </span>

                        {dep.status === 'pending' && (
                          <div className="flex gap-2">
                            <button
                              type="button"
                              disabled={adminBusyId === dep.id}
                              onClick={() => void handleAdminDecideDeposit(dep.id, 'approve')}
                              className="cursor-pointer rounded-full bg-[#15945b] px-3.5 py-1.5 text-xs font-bold text-white hover:bg-[#117e4d] disabled:opacity-60"
                            >
                              অনুমোদন
                            </button>
                            <button
                              type="button"
                              disabled={adminBusyId === dep.id}
                              onClick={() => void handleAdminDecideDeposit(dep.id, 'reject')}
                              className="cursor-pointer rounded-full bg-rose-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-rose-700 disabled:opacity-60"
                            >
                              বাতিল
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}

            {adminTab === 'withdrawals' && (
              <div className="space-y-3">
                {adminWithdrawals.length === 0 ? (
                  <p className="rounded-xl bg-[#f4f8f5] py-8 text-center text-sm text-[#567160]">
                    এখনো কোনো উত্তোলন অনুরোধ নেই।
                  </p>
                ) : (
                  adminWithdrawals.map((wd) => (
                    <div
                      key={wd.id}
                      className="space-y-2 rounded-2xl bg-[#f6faf7] p-4 text-xs sm:text-[13px]"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-[#10291a]">
                          {wd.username} · {wd.method}
                        </span>
                        <span className="text-sm font-bold tabular-nums text-[#b58112]">
                          {formatTaka(wd.amount)}
                        </span>
                      </div>
                      <p className="text-[#4a6555]">
                        প্রাপক: <strong>{wd.accountHolder}</strong> · নম্বর:{' '}
                        <strong className="tabular-nums text-[#10291a]">{wd.accountNumber}</strong>
                      </p>
                      <div className="flex items-center justify-between gap-2 pt-1">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                            wd.auditStatus === 'successful'
                              ? 'bg-[#dff4e7] text-[#0d7a47]'
                              : wd.auditStatus === 'rejected'
                                ? 'bg-rose-100 text-rose-700'
                                : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {wd.auditStatus === 'successful'
                            ? 'পরিশোধিত'
                            : wd.auditStatus === 'rejected'
                              ? 'বাতিল (রিফান্ড)'
                              : 'অপেক্ষমান'}
                        </span>

                        {wd.auditStatus === 'pending' && (
                          <div className="flex gap-2">
                            <button
                              type="button"
                              disabled={adminBusyId === wd.id}
                              onClick={() => void handleAdminDecideWithdrawal(wd.id, 'approve')}
                              className="cursor-pointer rounded-full bg-[#15945b] px-3.5 py-1.5 text-xs font-bold text-white hover:bg-[#117e4d] disabled:opacity-60"
                            >
                              অনুমোদন
                            </button>
                            <button
                              type="button"
                              disabled={adminBusyId === wd.id}
                              onClick={() => void handleAdminDecideWithdrawal(wd.id, 'reject')}
                              className="cursor-pointer rounded-full bg-rose-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-rose-700 disabled:opacity-60"
                            >
                              বাতিল ও রিফান্ড
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}

            {adminTab === 'rewards' && (
              <div className="space-y-3">
                {adminRewards.length === 0 ? (
                  <p className="rounded-xl bg-[#f4f8f5] py-8 text-center text-sm text-[#567160]">
                    এখনো কোনো বেতন বা নগদ পুরস্কারের আবেদন নেই।
                  </p>
                ) : (
                  adminRewards.map((rw) => (
                    <div
                      key={rw.id}
                      className="space-y-2 rounded-2xl bg-[#f6faf7] p-4 text-xs sm:text-[13px]"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-[#10291a]">
                          {rw.username} · {rw.vipName} (
                          {rw.claimKind === 'cash' ? 'নগদ পুরষ্কার' : 'মাসিক বেতন'})
                        </span>
                        <span className="text-sm font-bold tabular-nums text-[#0d7a47]">
                          {formatTaka(rw.amount)}
                        </span>
                      </div>
                      <p className="text-[#4a6555]">
                        ১ম লেভেল সক্রিয় সদস্য:{' '}
                        <strong className="tabular-nums text-[#10291a]">
                          {rw.tier1ActiveCount} জন
                        </strong>
                      </p>
                      <div className="flex items-center justify-between gap-2 pt-1">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                            rw.status === 'approved'
                              ? 'bg-[#dff4e7] text-[#0d7a47]'
                              : rw.status === 'rejected'
                                ? 'bg-rose-100 text-rose-700'
                                : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {rw.status === 'approved'
                            ? 'পাঠানো হয়েছে'
                            : rw.status === 'rejected'
                              ? 'বাতিল'
                              : 'অপেক্ষমান'}
                        </span>

                        {rw.status === 'pending' && (
                          <div className="flex gap-2">
                            <button
                              type="button"
                              disabled={adminBusyId === rw.id}
                              onClick={() => void handleAdminDecideReward(rw.id, 'approve')}
                              className="cursor-pointer rounded-full bg-[#15945b] px-3.5 py-1.5 text-xs font-bold text-white hover:bg-[#117e4d] disabled:opacity-60"
                            >
                              টাকা পাঠান
                            </button>
                            <button
                              type="button"
                              disabled={adminBusyId === rw.id}
                              onClick={() => void handleAdminDecideReward(rw.id, 'reject')}
                              className="cursor-pointer rounded-full bg-rose-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-rose-700 disabled:opacity-60"
                            >
                              বাতিল
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}

            {adminTab === 'settings' && (
              <form onSubmit={handleSaveAdminSettings} className="space-y-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#476352]">
                    বিকাশ পার্সোনাল / মার্চেন্ট নম্বর
                  </label>
                  <input
                    type="tel"
                    value={settingsForm.bkashNumber}
                    onChange={(e) =>
                      setSettingsForm((prev) => ({ ...prev, bkashNumber: e.target.value }))
                    }
                    placeholder="01XXXXXXXXX"
                    className="h-[44px] w-full rounded-xl bg-[#f4f8f5] px-3.5 text-sm text-[#10291a] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#476352]">
                    নগদ পার্সোনাল / মার্চেন্ট নম্বর
                  </label>
                  <input
                    type="tel"
                    value={settingsForm.nagadNumber}
                    onChange={(e) =>
                      setSettingsForm((prev) => ({ ...prev, nagadNumber: e.target.value }))
                    }
                    placeholder="01XXXXXXXXX"
                    className="h-[44px] w-full rounded-xl bg-[#f4f8f5] px-3.5 text-sm text-[#10291a] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#476352]">
                    রকেট নম্বর
                  </label>
                  <input
                    type="tel"
                    value={settingsForm.rocketNumber}
                    onChange={(e) =>
                      setSettingsForm((prev) => ({ ...prev, rocketNumber: e.target.value }))
                    }
                    placeholder="01XXXXXXXXX"
                    className="h-[44px] w-full rounded-xl bg-[#f4f8f5] px-3.5 text-sm text-[#10291a] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#476352]">
                    টেলিগ্রাম সাপোর্ট ইউজারনেম বা লিংক
                  </label>
                  <input
                    type="text"
                    value={settingsForm.supportTelegram}
                    onChange={(e) =>
                      setSettingsForm((prev) => ({ ...prev, supportTelegram: e.target.value }))
                    }
                    placeholder="@YourSupportHandle"
                    className="h-[44px] w-full rounded-xl bg-[#f4f8f5] px-3.5 text-sm text-[#10291a] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#476352]">
                    হোয়াটসঅ্যাপ সাপোর্ট নম্বর
                  </label>
                  <input
                    type="tel"
                    value={settingsForm.supportWhatsapp}
                    onChange={(e) =>
                      setSettingsForm((prev) => ({ ...prev, supportWhatsapp: e.target.value }))
                    }
                    placeholder="01XXXXXXXXX"
                    className="h-[44px] w-full rounded-xl bg-[#f4f8f5] px-3.5 text-sm text-[#10291a] focus:outline-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={isSavingAdminSettings}
                  className="h-[46px] w-full cursor-pointer rounded-full bg-[#15945b] text-sm font-bold text-white hover:bg-[#117e4d] disabled:opacity-65"
                >
                  {isSavingAdminSettings ? 'সংরক্ষণ হচ্ছে...' : 'নম্বর সংরক্ষণ করুন'}
                </button>
              </form>
            )}
          </div>
        </CleanSheet>
      )}

      {/* PAGE 5: About Us */}
      <CleanSheet
        open={activeSheet === 'about'}
        onClose={() => setActiveSheet(null)}
        title="আমাদের সম্পর্কে"
      >
        <div className="space-y-4 text-[14px] leading-[1.7] text-[#2f4738]">
          <div>
            <h2 className="text-[18px] font-bold text-[#10291a]">Equinix Data Infrastructure</h2>
            <p className="mt-0.5 text-[13.5px] font-medium text-[#0d7a47]">
              আধুনিক ক্লাউড সার্ভার, কুলিং সিস্টেম ও এন্টারপ্রাইজ ডাটা সেন্টার সেবা
            </p>
          </div>

          <p>
            Equinix Data Infrastructure হলো আধুনিক ক্লাউড কম্পিউটিং, ইন্ডাস্ট্রিয়াল কুলিং সিস্টেম
            এবং উচ্চ-নিরাপত্তা সম্পন্ন সার্ভার ফ্যাসিলিটি পরিচালনাকারী একটি নির্ভরযোগ্য প্রযুক্তি
            প্ল্যাটফর্ম। নিরবচ্ছিন্ন পাওয়ার ব্যাকআপ, তাপমাত্রা-নিয়ন্ত্রিত সার্ভার রুম এবং দ্রুতগতির
            নেটওয়ার্ক অবকাঠামোর মাধ্যমে আমরা বিশ্বমানের ডিজিটাল ফ্যাসিলিটি সেবা পরিচালনা করছি।
          </p>

          <p>
            আমাদের নেটওয়ার্কে কুলিং সিস্টেম ইউনিট থেকে শুরু করে হাই-ডেনসিটি সার্ভার রুম, ইকুইনিক্স
            টিয়ার-৪ ফ্যাসিলিটি এবং পূর্ণাঙ্গ এক্সটেরিয়র ডাটা সেন্টার কমপ্লেক্স রয়েছে, যা ২৪ ঘণ্টা
            স্বয়ংক্রিয় মনিটরিং ব্যবস্থার মাধ্যমে পরিচালিত হয়।
          </p>

          <div className="overflow-hidden rounded-[14px] bg-[#f4f8f5]">
            <img
              src="./assets/aistudio/1796393242041_e6a58b08.webp"
              alt="ইকুইনিক্স ডাটা সেন্টার ও সার্ভার র‍্যাক করিডোর"
              loading="lazy"
              decoding="async"
              referrerPolicy="no-referrer"
              className="aspect-[16/9.5] w-full object-cover object-center"
            />
          </div>

          <div className="space-y-1.5">
            <h3 className="text-[15px] font-bold text-[#10291a]">আমাদের কার্যক্রম</h3>
            <p>
              আমরা এন্টারপ্রাইজ সার্ভার র‍্যাক লিজিং, প্রিসিশন লিকুইড ও এয়ার কুলিং সিস্টেম
              ব্যবস্থাপনা, ক্লাউড হোস্টিং এবং নিরবচ্ছিন্ন ডাটা সেন্টার পরিচালনা করে থাকি। প্রতিটি
              ইউনিট নিয়মিত রক্ষণাবেক্ষণ ও হাই-অ্যাভেইলেবিলিটি মানদণ্ড বজায় রেখে পরিচালিত হয়।
            </p>
          </div>

          <div className="space-y-1.5">
            <h3 className="text-[15px] font-bold text-[#10291a]">প্রযুক্তি ও আধুনিকায়ন</h3>
            <p>
              সর্বোচ্চ কর্মক্ষমতা ও তথ্য সুরক্ষার জন্য আমাদের প্রতিটি ফ্যাসিলিটিতে এআই-চালিত
              তাপমাত্রা নিয়ন্ত্রণ, রিডান্ড্যান্ট ফাইবার নেটওয়ার্ক এবং রিয়েল-টাইম সিকিউরিটি মনিটরিং
              যুক্ত রয়েছে। এর ফলে গ্রাহকের লিজিং ও লভ্যাংশ হিসাব থাকে সম্পূর্ণ স্বচ্ছ ও নির্ভরযোগ্য।
            </p>
          </div>

          <div className="overflow-hidden rounded-[14px] bg-[#f4f8f5]">
            <img
              src="./assets/aistudio/1796393551583_3cfda06e.webp"
              alt="এক্সটেরিয়র ডাটা সেন্টার ফ্যাসিলিটি"
              loading="lazy"
              decoding="async"
              referrerPolicy="no-referrer"
              className="aspect-[16/9.5] w-full object-cover object-center"
            />
          </div>

          <div className="space-y-1.5">
            <h3 className="text-[15px] font-bold text-[#10291a]">জ্বালানি দক্ষতা ও টেকসই উন্নয়ন</h3>
            <p>
              পরিবেশবান্ধব সবুজ প্রযুক্তি ব্যবহার করে আমাদের কুলিং সিস্টেমগুলো কম বিদ্যুৎ খরচে
              সর্বোচ্চ শীতলীকরণ নিশ্চিত করে। শক্তি সাশ্রয়ী নকশা ও গ্রিন ডাটা সেন্টার মানদণ্ড
              অনুসরণ করা আমাদের অন্যতম প্রধান অঙ্গীকার।
            </p>
          </div>

          <div className="space-y-1.5">
            <h3 className="text-[15px] font-bold text-[#10291a]">আমাদের লক্ষ্য ও অঙ্গীকার</h3>
            <p>
              আমাদের মূল লক্ষ্য হলো আধুনিক সার্ভার ও ফ্যাসিলিটি অবকাঠামোর মাধ্যমে সদস্যদের জন্য
              একটি সহজ, নিরাপদ এবং দীর্ঘমেয়াদী ডিজিটাল প্ল্যাটফর্ম নিশ্চিত করা।
            </p>
          </div>

          <p className="border-t border-[#edf3ee] pt-3.5 text-center text-[13.5px] font-semibold text-[#0d7a47]">
            Equinix Data Infrastructure — Powering Next-Generation Cloud &amp; Facility Hosting.
          </p>
        </div>
      </CleanSheet>

      {/* SHEET 6: App Download */}
      <CleanSheet
        open={activeSheet === 'download'}
        onClose={() => setActiveSheet(null)}
        title="অ্যাপ ডাউনলোড করুন"
        subtitle="আপনার মোবাইলের হোম স্ক্রিনে Equinix যুক্ত করুন"
      >
        <div className="space-y-4">
          <div className="rounded-2xl bg-[#f3f9f5] p-4 text-sm leading-relaxed text-[#3d5949]">
            ব্রাউজারের মেনু থেকে <strong>Add to Home Screen</strong> নির্বাচন করলে সরাসরি মোবাইল
            অ্যাপের মতো দ্রুত Equinix ব্যবহার করতে পারবেন।
          </div>
          <button
            type="button"
            onClick={() => setActiveSheet(null)}
            className="h-[46px] w-full cursor-pointer rounded-full bg-[#15945b] text-sm font-bold text-white hover:bg-[#117e4d]"
          >
            বুঝতে পেরেছি
          </button>
        </div>
      </CleanSheet>

      {/* PAGE 7: Settings & Login Password */}
      <CleanSheet
        open={activeSheet === 'settings'}
        onClose={() => setActiveSheet(null)}
        title="অ্যাকাউন্ট ও নিরাপত্তা"
        subtitle="নিরাপত্তার জন্য উত্তোলন পাসওয়ার্ড স্থায়ীভাবে গোপন ও লক রাখা হয়েছে। নিচের ফর্ম থেকে শুধুমাত্র লগইন পাসওয়ার্ড পরিবর্তন করতে পারবেন"
      >
        <div className="space-y-4">
          <div className="flex items-center justify-between rounded-xl bg-[#f4f8f5] px-4 py-3">
            <div className="flex items-center gap-2 text-sm text-[#43604e]">
              <KeyRound className="h-4 w-4 text-[#14945a]" />
              <span>উত্তোলন পাসওয়ার্ড</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="font-mono text-sm font-bold tracking-widest text-[#142c1e]">
                ••••••
              </span>
              <span className="rounded-full bg-[#e3f4ea] px-2.5 py-0.5 text-[11px] font-semibold text-[#0d7a47]">
                স্থায়ীভাবে সুরক্ষিত
              </span>
            </div>
          </div>

          <form onSubmit={handleUpdateSecurity} className="space-y-3">
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#647f6e]" />
              <input
                type="password"
                autoComplete="current-password"
                value={currentLoginPass}
                onChange={(e) => {
                  setCurrentLoginPass(e.target.value);
                  if (securityFeedback) setSecurityFeedback(null);
                }}
                placeholder="বর্তমান লগইন পাসওয়ার্ড"
                disabled={isUpdatingSecurity}
                className="h-[46px] w-full rounded-xl bg-[#f4f8f5] pl-10 pr-4 text-sm text-[#142c1e] focus:bg-[#ecf5ee] focus:outline-none disabled:opacity-70"
              />
            </div>

            <div className="relative">
              <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#647f6e]" />
              <input
                type="password"
                autoComplete="new-password"
                value={newLoginPass}
                onChange={(e) => {
                  const nextVal = e.target.value;
                  setNewLoginPass(nextVal);
                  if (
                    account.withdrawalPassword &&
                    nextVal.trim() === account.withdrawalPassword.trim()
                  ) {
                    setSecurityFeedback({
                      type: 'err',
                      text: 'লগইন পাসওয়ার্ড এবং উত্তোলন পাসওয়ার্ড একই হবে না।',
                    });
                  } else if (securityFeedback) {
                    setSecurityFeedback(null);
                  }
                }}
                placeholder="নতুন লগইন পাসওয়ার্ড (কমপক্ষে ৬ অক্ষর)"
                disabled={isUpdatingSecurity}
                className="h-[46px] w-full rounded-xl bg-[#f4f8f5] pl-10 pr-4 text-sm text-[#142c1e] focus:bg-[#ecf5ee] focus:outline-none disabled:opacity-70"
              />
            </div>

            <div className="relative">
              <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#647f6e]" />
              <input
                type="password"
                autoComplete="new-password"
                value={confirmNewLoginPass}
                onChange={(e) => {
                  setConfirmNewLoginPass(e.target.value);
                  if (securityFeedback) setSecurityFeedback(null);
                }}
                placeholder="নতুন লগইন পাসওয়ার্ড নিশ্চিত করুন"
                disabled={isUpdatingSecurity}
                className="h-[46px] w-full rounded-xl bg-[#f4f8f5] pl-10 pr-4 text-sm text-[#142c1e] focus:bg-[#ecf5ee] focus:outline-none disabled:opacity-70"
              />
            </div>

            {securityFeedback && (
              <p
                className={`text-xs font-semibold ${
                  securityFeedback.type === 'ok' ? 'text-[#128953]' : 'text-rose-600'
                }`}
              >
                {securityFeedback.text}
              </p>
            )}

            <button
              type="submit"
              disabled={isUpdatingSecurity}
              className="h-[46px] w-full cursor-pointer rounded-full bg-[#15945b] text-sm font-bold text-white hover:bg-[#117e4d] disabled:opacity-70"
            >
              {isUpdatingSecurity ? 'হালনাগাদ হচ্ছে...' : 'লগইন পাসওয়ার্ড পরিবর্তন করুন'}
            </button>
          </form>
        </div>
      </CleanSheet>
    </>
  );
}
