import { FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  Award,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Download,
  Eye,
  EyeOff,
  Gem,
  Home,
  KeyRound,
  Landmark,
  Lock,
  LogOut,
  Receipt,
  Settings,
  Share2,
  Sparkles,
  Users,
} from 'lucide-react';
import { UserAccount } from '../../types/auth';
import { UserPortfolio } from '../../types/dashboard';
import { formatCompactTaka, formatTaka } from '../../data/containerData';
import {
  isSupabaseConfigured,
  loadExtrasFromSupabase,
  saveExtrasToSupabase,
} from '../../lib/supabase';
import { MyTeamView, TEAM_DATA } from './MyTeamView';

export interface BankCardInfo {
  provider: string;
  accountName: string;
  accountNumber: string;
  email?: string;
  boundAt?: string;
}

interface ProfileExtras {
  points: number;
  bankCard: BankCardInfo | null;
  spinsUsedToday: number;
  tier1SpinsUsed: number;
}

export type ProfileSheet =
  | 'points'
  | 'wheel'
  | 'commission'
  | 'friends'
  | 'bank'
  | 'about'
  | 'download'
  | 'settings'
  | null;

interface UserProfileViewProps {
  account: UserAccount;
  portfolio: UserPortfolio;
  requestedSheet?: ProfileSheet;
  onClearRequestedSheet?: () => void;
  onOpenRecharge: () => void;
  onOpenWithdraw: () => void;
  onOpenBills: () => void;
  onOpenShare: () => void;
  onCreditBonus: (amount: number, title: string, subtitle?: string) => void;
  onUpdateWithdrawalPassword: (
    newWithdrawalPassword: string,
    currentLoginPassword: string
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

function getExtrasKey(userId: string) {
  return `ecovolt_profile_extras_v1_${userId}`;
}

function getBankResetFlagKey(userId: string) {
  return `ecovolt_bank_reset_v3_${userId}`;
}

export function loadProfileExtras(userId: string): ProfileExtras {
  try {
    const raw = localStorage.getItem(getExtrasKey(userId));
    const resetDone = localStorage.getItem(getBankResetFlagKey(userId)) === 'done';

    if (!raw) {
      if (!resetDone) {
        localStorage.setItem(getBankResetFlagKey(userId), 'done');
      }
      return { points: 280, bankCard: null, spinsUsedToday: 0, tier1SpinsUsed: 0 };
    }

    const parsed = JSON.parse(raw) as Partial<ProfileExtras>;
    let bankCard = parsed.bankCard ?? null;

    if (!resetDone) {
      bankCard = null;
      localStorage.setItem(
        getExtrasKey(userId),
        JSON.stringify({
          points: typeof parsed.points === 'number' ? parsed.points : 280,
          bankCard: null,
          spinsUsedToday: typeof parsed.spinsUsedToday === 'number' ? parsed.spinsUsedToday : 0,
          tier1SpinsUsed: typeof parsed.tier1SpinsUsed === 'number' ? parsed.tier1SpinsUsed : 0,
        })
      );
      localStorage.setItem(getBankResetFlagKey(userId), 'done');
    }

    return {
      points: typeof parsed.points === 'number' ? parsed.points : 280,
      bankCard,
      spinsUsedToday: typeof parsed.spinsUsedToday === 'number' ? parsed.spinsUsedToday : 0,
      tier1SpinsUsed: typeof parsed.tier1SpinsUsed === 'number' ? parsed.tier1SpinsUsed : 0,
    };
  } catch {
    return { points: 280, bankCard: null, spinsUsedToday: 0, tier1SpinsUsed: 0 };
  }
}

function deriveNumericId(seed: string): string {
  let hash = 24251026;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) % 89999999;
  }
  return String(10000000 + Math.abs(hash));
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
  requestedSheet = null,
  onClearRequestedSheet,
  onOpenRecharge,
  onOpenWithdraw,
  onOpenBills,
  onOpenShare,
  onCreditBonus,
  onUpdateWithdrawalPassword,
  onSubPageChange,
  onLogout,
}: UserProfileViewProps) {
  const [extras, setExtras] = useState<ProfileExtras>(() => loadProfileExtras(account.id));
  const [activeSheet, setActiveSheet] = useState<ProfileSheet>(requestedSheet);

  useEffect(() => {
    if (!requestedSheet) return;
    setActiveSheet(requestedSheet);
    onClearRequestedSheet?.();
  }, [requestedSheet, onClearRequestedSheet]);

  useEffect(() => {
    onSubPageChange?.(activeSheet !== null);
  }, [activeSheet, onSubPageChange]);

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

  // Points converter state
  const [pointsInput, setPointsInput] = useState('');
  const [pointsFeedback, setPointsFeedback] = useState<{
    type: 'ok' | 'err';
    text: string;
  } | null>(null);

  // Bank bind form state
  const [bankProvider, setBankProvider] = useState(extras.bankCard?.provider ?? '');
  const [walletMenuOpen, setWalletMenuOpen] = useState(false);
  const [bankHolder, setBankHolder] = useState(extras.bankCard?.accountName ?? '');
  const [bankNumber, setBankNumber] = useState(extras.bankCard?.accountNumber ?? '');
  const [bankEmail, setBankEmail] = useState(account.email);
  const [generatedOtp, setGeneratedOtp] = useState<string | null>(null);
  const [otpInput, setOtpInput] = useState('');
  const [otpCooldown, setOtpCooldown] = useState(0);
  const [bankError, setBankError] = useState('');

  // Settings / Withdrawal password state
  const [revealWithdrawal, setRevealWithdrawal] = useState(false);
  const [currentLoginPass, setCurrentLoginPass] = useState('');
  const [newWithdrawalPass, setNewWithdrawalPass] = useState('');
  const [isUpdatingSecurity, setIsUpdatingSecurity] = useState(false);
  const [securityFeedback, setSecurityFeedback] = useState<{
    type: 'ok' | 'err';
    text: string;
  } | null>(null);

  const hydratedExtrasUserRef = useRef<string | null>(null);

  useEffect(() => {
    const nextExtras = loadProfileExtras(account.id);
    hydratedExtrasUserRef.current = null;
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
    setBankEmail(account.email);
    setWalletMenuOpen(false);
    setGeneratedOtp(null);
    setOtpInput('');
    setBankError('');

    if (!isSupabaseConfigured) {
      hydratedExtrasUserRef.current = account.id;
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
          void saveExtrasToSupabase(account.id, nextExtras);
        }
        hydratedExtrasUserRef.current = account.id;
      })
      .catch(() => {
        if (!cancelled) {
          hydratedExtrasUserRef.current = account.id;
        }
      });

    return () => {
      cancelled = true;
    };
  }, [account.id, account.email]);

  useEffect(() => {
    if (otpCooldown <= 0) return;
    const timer = window.setInterval(() => {
      setOtpCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [otpCooldown]);

  useEffect(() => {
    try {
      localStorage.setItem(getExtrasKey(account.id), JSON.stringify(extras));
    } catch {
      // Ignore quota errors
    }

    if (!isSupabaseConfigured || hydratedExtrasUserRef.current !== account.id) {
      return;
    }

    const timer = window.setTimeout(() => {
      void saveExtrasToSupabase(account.id, extras);
    }, 350);

    return () => window.clearTimeout(timer);
  }, [account.id, extras]);

  const numericId = useMemo(() => deriveNumericId(account.id + account.username), [account]);

  const activeUnits = useMemo(
    () => portfolio.activeRentals.reduce((sum, r) => sum + r.units, 0),
    [portfolio.activeRentals]
  );

  const vipLevel = activeUnits >= 4 ? 'V2' : activeUnits >= 1 ? 'V1' : 'V0';
  const levelShort = activeUnits >= 4 ? 'Lv2' : activeUnits >= 1 ? 'Lv1' : 'Lv0';

  const earnedWheelSpins = useMemo(
    () => TEAM_DATA.members.filter((m) => m.lv === 1 && m.active && m.amount > 0).length,
    []
  );
  const usedWheelSpins = extras.tier1SpinsUsed ?? 0;
  const remainingWheelSpins = Math.max(0, earnedWheelSpins - usedWheelSpins);

  const handleSpinWheel = () => {
    if (isSpinning) return;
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

    window.setTimeout(() => {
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

  const handleSendEmailOtp = () => {
    if (extras.bankCard || otpCooldown > 0) return;
    const trimmedEmail = bankEmail.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setBankError('সঠিক ইমেইল ঠিকানা লিখুন।');
      return;
    }
    const code = String(Math.floor(100000 + Math.random() * 900000));
    setGeneratedOtp(code);
    setOtpInput('');
    setOtpCooldown(60);
    setBankError('');
  };

  const handleSaveBank = (e: FormEvent) => {
    e.preventDefault();
    if (extras.bankCard) return;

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
    const trimmedEmail = bankEmail.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setBankError('সঠিক ইমেইল ঠিকানা লিখুন।');
      return;
    }
    if (!generatedOtp) {
      setBankError('প্রথমে ইমেইলে ওটিপি পাঠান।');
      return;
    }
    if (otpInput.trim() !== generatedOtp) {
      setBankError('সঠিক ৬ সংখ্যার ওটিপি কোড লিখুন।');
      return;
    }

    setExtras((prev) => {
      if (prev.bankCard) return prev;
      return {
        ...prev,
        bankCard: {
          provider: bankProvider,
          accountName: bankHolder.trim(),
          accountNumber: bankNumber.replace(/[\s-]/g, ''),
          email: trimmedEmail,
          boundAt: new Date().toISOString(),
        },
      };
    });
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

  const handleConvertPoints = (e: FormEvent) => {
    e.preventDefault();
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
    if (!/^\d{6}$/.test(newWithdrawalPass.trim())) {
      setSecurityFeedback({
        type: 'err',
        text: 'উত্তোলন পাসওয়ার্ড অবশ্যই ৬ ডিজিটের (শুধু সংখ্যা) হতে হবে।',
      });
      return;
    }
    if (
      newWithdrawalPass.trim() === currentLoginPass.trim() ||
      (account.password && newWithdrawalPass.trim() === account.password.trim())
    ) {
      setSecurityFeedback({
        type: 'err',
        text: 'উত্তোলন পাসওয়ার্ড এবং লগইন পাসওয়ার্ড একই হবে না।',
      });
      return;
    }

    setIsUpdatingSecurity(true);
    const result = await onUpdateWithdrawalPassword(newWithdrawalPass.trim(), currentLoginPass);
    setIsUpdatingSecurity(false);

    if (!result.ok) {
      setSecurityFeedback({
        type: 'err',
        text: result.error ?? 'উত্তোলন পাসওয়ার্ড হালনাগাদ করা যায়নি।',
      });
      return;
    }

    setCurrentLoginPass('');
    setNewWithdrawalPass('');
    setSecurityFeedback({ type: 'ok', text: 'উত্তোলন পাসওয়ার্ড সফলভাবে পরিবর্তন হয়েছে।' });
  };

  const menuRows = [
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
        {/* Unified Borderless Profile Surface */}
        <div className="overflow-hidden bg-white sm:rounded-[22px]">
        {/* Top Matte Emerald Header (No borders, no glossy glare) */}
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
              {/* Clean Matte Avatar with Quiet Level Marker */}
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

            {/* Clickable Warm-Gold Points Pill (Same style & colors as Profile Balance Pill) */}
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

        {/* Overlapping Matte Forest Level & Balance Strip */}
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

        {/* Clean White Body — Zero Borders, Matte Buttons, Fresh Typography */}
        <div className="bg-white px-4 pb-2 pt-5 sm:px-6">
          {/* Two Primary Matte Action Buttons: রিচার্জ & নগদ উত্তোলন */}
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

          {/* Sharing Rewards / Wheel of Fortune Banner (Adapted to Site's Matte Emerald & Warm Gold) */}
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

          {/* Clean Borderless Menu List (Matching Screenshot Items) */}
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

            {/* Clean Quiet Logout Row */}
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
            {/* Top Matte Emerald Header (Identical to Profile) */}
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

            {/* Overlapping Matte Forest Strip (Identical to Profile) */}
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

            {/* Clean White Converter Body */}
            <form onSubmit={handleConvertPoints} className="space-y-4 bg-white px-4 pb-6 pt-5 sm:px-6">
              {/* Top Box: Enter Points */}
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

              {/* Conversion Arrow Indicator */}
              <div className="flex justify-center">
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#163826] text-[#d7ee6e]">
                  <ArrowDown className="h-4.5 w-4.5" strokeWidth={2.2} />
                </span>
              </div>

              {/* Bottom Box: Converted Taka Preview */}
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
                className="h-[46px] w-full cursor-pointer rounded-full bg-[#15945b] text-[15.5px] font-bold text-white transition-colors hover:bg-[#117e4d] active:scale-[0.985]"
              >
                টাকায় কনভার্ট করুন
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
                {formatTaka(0)}
              </p>
            </div>
            <div>
              <p className="text-xs text-[#5d7767]">মুনাফার হার</p>
              <p className="mt-1 text-xl font-bold tabular-nums text-[#142c1e]">৮%</p>
            </div>
          </div>

          <p className="text-sm leading-relaxed text-[#4f6a5a]">
            আপনার ব্যক্তিগত আমন্ত্রণ লিংক বন্ধুদের সাথে শেয়ার করুন। প্রথম স্তরের বন্ধুদের প্রতিটি
            কন্টেইনার ইউনিট ভাড়ায় ৮% সরাসরি ভাগাভাগি মুনাফা আপনার ব্যালেন্সে যোগ হবে।
          </p>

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
                  {extras.bankCard.email ?? account.email}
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
              {/* Row 1: অ্যাকাউন্ট নাম */}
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

              {/* Row 2: অ্যাকাউন্ট নাম্বার */}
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

              {/* Row 3: ওয়ালেট যাচাই করুন (ক্লিক করলে নিচে বিকাশ/নগদ দেখাবে) */}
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

              {/* Row 4: ইমেইল */}
              <div className="py-3">
                <label className="block text-[12.5px] font-medium text-[#5c7566]">ইমেইল</label>
                <div className="mt-1 flex items-center justify-between gap-3">
                  <input
                    type="email"
                    value={bankEmail}
                    onChange={(e) => {
                      setBankEmail(e.target.value);
                      setGeneratedOtp(null);
                      setOtpInput('');
                      if (bankError) setBankError('');
                    }}
                    placeholder="আপনার ইমেইল লিখুন"
                    className="min-w-0 flex-1 bg-transparent py-1 text-[15px] text-[#10291a] placeholder:text-[#9cb0a3] focus:outline-none"
                  />
                  <button
                    type="button"
                    disabled={otpCooldown > 0}
                    onClick={handleSendEmailOtp}
                    className={`shrink-0 cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                      otpCooldown > 0
                        ? 'cursor-not-allowed bg-[#edf3ef] text-[#6d8776]'
                        : 'bg-[#e7f5ed] text-[#0d7a47] hover:bg-[#d9efe2]'
                    }`}
                  >
                    {otpCooldown > 0 ? `${otpCooldown} সে.` : 'ওটিপি পাঠান'}
                  </button>
                </div>

                {generatedOtp && (
                  <p className="mt-1.5 text-xs text-[#0d7a47]">
                    আপনার ইমেইলে কোড পাঠানো হয়েছে:{' '}
                    <span className="font-mono font-bold tracking-wider">{generatedOtp}</span>
                  </p>
                )}
              </div>

              {/* Row 5: নিচে OTP সিস্টেম */}
              <div className="py-3">
                <label className="block text-[12.5px] font-medium text-[#5c7566]">
                  ওটিপি (OTP)
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  value={otpInput}
                  onChange={(e) => {
                    setOtpInput(e.target.value.replace(/\D/g, '').slice(0, 6));
                    if (bankError) setBankError('');
                  }}
                  placeholder="৬ সংখ্যার ওটিপি লিখুন"
                  className="mt-1 w-full bg-transparent py-1 font-mono text-[15px] tracking-widest tabular-nums text-[#10291a] placeholder:font-sans placeholder:tracking-normal placeholder:text-[#9cb0a3] focus:outline-none"
                />
              </div>
            </div>

            {bankError && <p className="text-xs font-medium text-rose-600">{bankError}</p>}

            <button
              type="submit"
              className="h-[46px] w-full cursor-pointer rounded-full bg-[#15945b] text-[15px] font-semibold text-white transition-colors hover:bg-[#117e4d]"
            >
              সংরক্ষণ করুন
            </button>
          </form>
        )}
      </CleanSheet>

      {/* PAGE 5: About Us */}
      <CleanSheet
        open={activeSheet === 'about'}
        onClose={() => setActiveSheet(null)}
        title="আমাদের সম্পর্কে"
      >
        <div className="space-y-4 text-[14px] leading-[1.7] text-[#2f4738]">
          <div>
            <h2 className="text-[18px] font-bold text-[#10291a]">Evergreen Marine Corporation</h2>
            <p className="mt-0.5 text-[13.5px] font-medium text-[#0d7a47]">
              বিশ্বমানের সমুদ্রপথে পণ্য পরিবহন সেবার নির্ভরযোগ্য নাম
            </p>
          </div>

          <p>
            Evergreen Marine Corporation (EMC) বিশ্বের অন্যতম শীর্ষস্থানীয় আন্তর্জাতিক কনটেইনার
            শিপিং প্রতিষ্ঠান। ১৯৬৮ সালের ১ সেপ্টেম্বর গ্রুপের প্রতিষ্ঠাতা চেয়ারম্যান ড. ইয়ুং-ফা
            চ্যাংয়ের হাত ধরে প্রতিষ্ঠানটির যাত্রা শুরু হয়। দীর্ঘ অভিজ্ঞতা, আধুনিক প্রযুক্তি এবং
            আন্তর্জাতিক মানের সেবার মাধ্যমে Evergreen Marine বিশ্বব্যাপী সামুদ্রিক পরিবহন শিল্পে একটি
            সুপ্রতিষ্ঠিত অবস্থান তৈরি করেছে।
          </p>

          <p>
            প্রতিষ্ঠার শুরুতে মাত্র একটি সাধারণ পণ্যবাহী জাহাজ নিয়ে যাত্রা শুরু করলেও বর্তমানে
            Evergreen Marine ২০০টিরও বেশি আধুনিক কনটেইনারবাহী জাহাজ পরিচালনা করছে। প্রতিষ্ঠানটির
            বিস্তৃত নেটওয়ার্ক বিশ্বের পাঁচটি মহাদেশে ছড়িয়ে রয়েছে এবং প্রায় ১২০টি দেশে ৩০০টির কাছাকাছি
            স্থানে তাদের বৈশ্বিক কার্যক্রম বিস্তৃত।
          </p>

          <div className="overflow-hidden rounded-[14px] bg-[#f4f8f5]">
            <img
              src="./assets/aistudio/images__3__23334a68.jpeg"
              alt="চট্টগ্রাম বন্দর ও এভারগ্রিন কন্টেইনার টার্মিনাল"
              decoding="async"
              referrerPolicy="no-referrer"
              className="aspect-[16/9.5] w-full object-cover object-center"
            />
          </div>

          <div className="space-y-1.5">
            <h3 className="text-[15px] font-bold text-[#10291a]">আমাদের কার্যক্রম</h3>
            <p>
              Evergreen Marine আন্তর্জাতিক সমুদ্রপথে পণ্য পরিবহন, কনটেইনার শিপিং, শিপিং এজেন্সি,
              কনটেইনার টার্মিনাল পরিচালনা এবং সংশ্লিষ্ট সামুদ্রিক সেবা প্রদান করে থাকে। বিশ্বের
              বিভিন্ন গুরুত্বপূর্ণ বন্দরকে সংযুক্ত করে প্রতিষ্ঠানটি প্রতি সপ্তাহে ১৫০টিরও বেশি রুটে
              পরিবহনসেবা পরিচালনা করে। বাংলাদেশেও চট্টগ্রাম বন্দর ও মোংলা বন্দরের মাধ্যমে আন্তর্জাতিক
              কনটেইনার পরিবহন ও টার্মিনাল কার্যক্রম নিয়মিতভাবে পরিচালিত হচ্ছে।
            </p>
          </div>

          <div className="space-y-1.5">
            <h3 className="text-[15px] font-bold text-[#10291a]">প্রযুক্তি ও আধুনিকায়ন</h3>
            <p>
              গ্রাহকদের দ্রুত, নিরাপদ ও কার্যকর সেবা প্রদানের লক্ষ্যে Evergreen Line ShipmentLink,
              i-B/L, i-Dispatch এবং GreenX-এর মতো ডিজিটাল প্ল্যাটফর্ম ব্যবহার করে। এসব প্রযুক্তি
              আন্তর্জাতিক পণ্য পরিবহন ও সরবরাহ ব্যবস্থাপনাকে আরও সহজ, স্বচ্ছ এবং দক্ষ করে তুলতে সহায়তা
              করে।
            </p>
          </div>

          <div className="overflow-hidden rounded-[14px] bg-[#f4f8f5]">
            <img
              src="./assets/aistudio/images__5__15b4cb5d.jpeg"
              alt="এভারগ্রিন কন্টেইনার ইয়ার্ড ও স্ট্যাকিং"
              decoding="async"
              referrerPolicy="no-referrer"
              className="aspect-[16/9.5] w-full object-cover object-center"
            />
          </div>

          <div className="space-y-1.5">
            <h3 className="text-[15px] font-bold text-[#10291a]">পরিবেশ ও টেকসই উন্নয়ন</h3>
            <p>
              পরিবেশ সংরক্ষণকে গুরুত্ব দিয়ে Evergreen Marine আধুনিক পরিবেশবান্ধব জাহাজ, জ্বালানি
              সাশ্রয়ী প্রযুক্তি এবং আন্তর্জাতিক পরিবেশগত মান অনুসরণ করে। গ্রিনহাউস গ্যাস নিঃসরণ কমানো
              এবং সামুদ্রিক পরিবেশ রক্ষায় প্রতিষ্ঠানটি বিভিন্ন উদ্যোগ গ্রহণ করে আসছে।
            </p>
          </div>

          <div className="space-y-1.5">
            <h3 className="text-[15px] font-bold text-[#10291a]">আমাদের লক্ষ্য ও অঙ্গীকার</h3>
            <p>
              Evergreen Marine-এর মূল দর্শন হলো—ব্যবসায়িক সাফল্য অর্জন, কর্মীদের কল্যাণ নিশ্চিত করা
              এবং সমাজের প্রতি দায়িত্ব পালন করা। দীর্ঘমেয়াদি পরিকল্পনা, উদ্ভাবনী প্রযুক্তি এবং
              আন্তর্জাতিক মানের কার্যক্রমের মাধ্যমে প্রতিষ্ঠানটি চট্টগ্রাম বন্দরসহ বিশ্বব্যাপী সামুদ্রিক
              পরিবহন খাতে নিজেদের অবস্থান আরও শক্তিশালী করতে প্রতিশ্রুতিবদ্ধ।
            </p>
          </div>

          <p className="border-t border-[#edf3ee] pt-3.5 text-center text-[13.5px] font-semibold text-[#0d7a47]">
            Evergreen Marine Corporation — Connecting the World Through Reliable Shipping.
          </p>
        </div>
      </CleanSheet>

      {/* SHEET 6: App Download */}
      <CleanSheet
        open={activeSheet === 'download'}
        onClose={() => setActiveSheet(null)}
        title="অ্যাপ ডাউনলোড করুন"
        subtitle="আপনার মোবাইলের হোম স্ক্রিনে Evergreen যুক্ত করুন"
      >
        <div className="space-y-4">
          <div className="rounded-2xl bg-[#f3f9f5] p-4 text-sm leading-relaxed text-[#3d5949]">
            ব্রাউজারের মেনু থেকে <strong>Add to Home Screen</strong> নির্বাচন করলে সরাসরি মোবাইল
            অ্যাপের মতো দ্রুত Evergreen ব্যবহার করতে পারবেন।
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

      {/* SHEET 7: Settings & Withdrawal Password */}
      <CleanSheet
        open={activeSheet === 'settings'}
        onClose={() => setActiveSheet(null)}
        title="অ্যাকাউন্ট ও নিরাপত্তা"
        subtitle="উত্তোলন পাসওয়ার্ড দেখুন বা হালনাগাদ করুন"
      >
        <div className="space-y-4">
          <div className="flex items-center justify-between rounded-xl bg-[#f4f8f5] px-4 py-3">
            <div className="flex items-center gap-2 text-sm text-[#43604e]">
              <KeyRound className="h-4 w-4 text-[#14945a]" />
              <span>উত্তোলন পাসওয়ার্ড</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="font-mono text-sm font-bold text-[#142c1e]">
                {revealWithdrawal ? account.withdrawalPassword : '••••••'}
              </span>
              <button
                type="button"
                onClick={() => setRevealWithdrawal((v) => !v)}
                aria-label={revealWithdrawal ? 'লুকান' : 'দেখুন'}
                className="flex h-[34px] w-[34px] cursor-pointer items-center justify-center rounded-lg text-[#14945a] hover:bg-[#e5f3e9]"
              >
                {revealWithdrawal ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <form onSubmit={handleUpdateSecurity} className="space-y-3">
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#647f6e]" />
              <input
                type="password"
                value={currentLoginPass}
                onChange={(e) => {
                  setCurrentLoginPass(e.target.value);
                  if (securityFeedback) setSecurityFeedback(null);
                }}
                placeholder="বর্তমান লগইন পাসওয়ার্ড"
                className="h-[46px] w-full rounded-xl bg-[#f4f8f5] pl-10 pr-4 text-sm text-[#142c1e] focus:bg-[#ecf5ee] focus:outline-none"
              />
            </div>

            <div className="relative">
              <KeyRound className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#647f6e]" />
              <input
                type="password"
                inputMode="numeric"
                pattern="[0-9]*"
                maxLength={6}
                value={newWithdrawalPass}
                onChange={(e) => {
                  const digitsOnly = e.target.value.replace(/\D/g, '').slice(0, 6);
                  setNewWithdrawalPass(digitsOnly);
                  if (
                    digitsOnly &&
                    ((account.password && digitsOnly === account.password.trim()) ||
                      (currentLoginPass && digitsOnly === currentLoginPass.trim()))
                  ) {
                    setSecurityFeedback({
                      type: 'err',
                      text: 'উত্তোলন পাসওয়ার্ড এবং লগইন পাসওয়ার্ড একই হবে না।',
                    });
                  } else if (securityFeedback) {
                    setSecurityFeedback(null);
                  }
                }}
                placeholder="নতুন উত্তোলন পাসওয়ার্ড (৬ ডিজিট)"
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
              {isUpdatingSecurity ? 'হালনাগাদ হচ্ছে...' : 'পাসওয়ার্ড হালনাগাদ করুন'}
            </button>
          </form>
        </div>
      </CleanSheet>
    </>
  );
}
