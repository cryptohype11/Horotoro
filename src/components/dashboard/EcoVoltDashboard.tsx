import { Suspense, lazy, useEffect, useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ChevronRight,
  Coins,
  FileText,
  Loader2,
  MessageCircle,
  Package,
  PieChart,
  Send,
  Share2,
  TrendingUp,
  User,
  Volume2,
  Wallet,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { UserAccount } from '../../types/auth';
import {
  ActiveRental,
  BillRecord,
  ContainerPlan,
  DashboardTab,
  DepositRecord,
  UserPortfolio,
  WithdrawalRecord,
} from '../../types/dashboard';
import {
  ANNOUNCEMENTS,
  CONTAINER_PLANS,
  EVERGREEN_CONTAINER_IMAGE,
  HERO_SLIDES,
  formatCompactTaka,
  formatTaka,
} from '../../data/containerData';
import {
  collectDailyDividendInSupabase,
  deriveReferralCode,
  ensureInitialPortfolioInSupabase,
  isSupabaseConfigured,
  investContainerPlanInSupabase,
  loadExtrasFromSupabase,
  loadPaymentSettingsFromSupabase,
  loadPortfolioFromSupabase,
  sendSupportMessageToSupabase,
  submitDepositRequestInSupabase,
  submitWithdrawalRequestInSupabase,
  type PaymentSettings,
} from '../../lib/supabase';
import {
  type BankCardInfo,
  type ProfileSheet,
  loadProfileExtras,
} from '../../lib/profileExtras';
import {
  loadPersistedDashboardNav,
  savePersistedDashboardNav,
} from '../../lib/navPersistence';
import type { BillSubTab } from './MyBillView';

const AnnouncementModal = lazy(() =>
  import('./EcoVoltModals').then((m) => ({ default: m.AnnouncementModal }))
);
const InvestModal = lazy(() =>
  import('./EcoVoltModals').then((m) => ({ default: m.InvestModal }))
);
const RechargeModal = lazy(() =>
  import('./EcoVoltModals').then((m) => ({ default: m.RechargeModal }))
);
const ShareModal = lazy(() =>
  import('./EcoVoltModals').then((m) => ({ default: m.ShareModal }))
);
const SupportModal = lazy(() =>
  import('./EcoVoltModals').then((m) => ({ default: m.SupportModal }))
);
const WithdrawModal = lazy(() =>
  import('./EcoVoltModals').then((m) => ({ default: m.WithdrawModal }))
);
const UserProfileView = lazy(() =>
  import('./UserProfileView').then((m) => ({ default: m.UserProfileView }))
);
const MyBillView = lazy(() =>
  import('./MyBillView').then((m) => ({ default: m.MyBillView }))
);

interface EcoVoltDashboardProps {
  account: UserAccount;
  onUpdateLoginPassword: (
    currentLoginPassword: string,
    newLoginPassword: string
  ) => Promise<{ ok: boolean; error?: string }> | { ok: boolean; error?: string };
  onLogout: () => void;
}

function getPortfolioStorageKey(userId: string) {
  return `ecovolt_portfolio_v1_${userId}`;
}

function createInitialPortfolio(): UserPortfolio {
  return {
    balance: 0,
    totalEarned: 0,
    activeRentals: [],
    bills: [],
    withdrawals: [],
    deposits: [],
  };
}

const CLAIM_INTERVAL_MS = 24 * 60 * 60 * 1000;

function getNextClaimRemainingMs(rental: ActiveRental, nowMs: number): number {
  if (rental.daysClaimed >= rental.cycleDays) return 0;
  const anchorIso = rental.lastClaimedAt ?? rental.purchasedAt;
  const anchorMs = Date.parse(anchorIso);
  if (!Number.isFinite(anchorMs)) return 0;
  return Math.max(0, anchorMs + CLAIM_INTERVAL_MS - nowMs);
}

function formatCountdown(ms: number): string {
  if (ms <= 0) return '00:00:00';
  const totalSeconds = Math.min(86399, Math.ceil(ms / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
}

const LEGACY_PLAN_IDS = new Set([
  'emcu-20ft',
  'emcu-40ft',
  'starcool-40hc',
  'ever-reefer-45',
]);
const LEGACY_PLAN_CODES = [
  'EMCU-20FT',
  'EMCU-40FT',
  'STAR-COOL-40HC',
  'EVER-REEFER-45',
];

const VALID_PLAN_IDS = new Set([...CONTAINER_PLANS.map((plan) => plan.id), ...LEGACY_PLAN_IDS]);
const VALID_PLAN_CODES = [...CONTAINER_PLANS.map((plan) => plan.code), ...LEGACY_PLAN_CODES];

function isLegacySolarRental(rental: ActiveRental): boolean {
  return !VALID_PLAN_IDS.has(rental.planId) || !VALID_PLAN_CODES.includes(rental.code);
}

function isLegacySolarBill(bill: BillRecord): boolean {
  if (bill.type !== 'invest' && bill.type !== 'dividend') {
    return false;
  }
  const matchesEvergreenPlan = VALID_PLAN_CODES.some((code) => bill.title.includes(code));
  const matchesBonusOrShare =
    bill.title.includes('ভাগ্যের চাকা') ||
    bill.subtitle.includes('ভাগ্যের চাকা') ||
    bill.title.includes('ভাগাভাগি') ||
    bill.title.includes('পয়েন্ট') ||
    bill.subtitle.includes('পয়েন্ট') ||
    bill.title.includes('বেতন') ||
    bill.title.includes('পুরষ্কার') ||
    bill.subtitle.includes('টিম পুরস্কার');
  return !matchesEvergreenPlan && !matchesBonusOrShare;
}

function sanitizePortfolioData(parsed: Partial<UserPortfolio>): {
  sanitized: UserPortfolio;
  hasLegacySolarData: boolean;
} {
  if (typeof parsed.balance !== 'number' || !Array.isArray(parsed.bills)) {
    return { sanitized: createInitialPortfolio(), hasLegacySolarData: false };
  }

  const rawRentals = Array.isArray(parsed.activeRentals) ? parsed.activeRentals : [];
  const rawWithdrawals = Array.isArray(parsed.withdrawals) ? parsed.withdrawals : [];
  const rawDeposits = Array.isArray(parsed.deposits) ? parsed.deposits : [];

  const cleanRentals = rawRentals.filter((rental) => !isLegacySolarRental(rental));
  const hadWelcomeSeed = parsed.bills.some((b) => b.id === 'bill-welcome');
  const cleanBills = parsed.bills.filter(
    (bill) => !isLegacySolarBill(bill) && bill.id !== 'bill-welcome'
  );
  const cleanWithdrawals = rawWithdrawals.filter(
    (w) => w.id !== 'wd-initial-1' && w.accountHolder !== 'CHAYAN KHAN'
  );
  const cleanDeposits = rawDeposits.filter((d) => d.id !== 'dep-initial-1');

  const removedSolarBills = parsed.bills.filter((bill) => isLegacySolarBill(bill));
  const removedInvestCost = removedSolarBills
    .filter((bill) => bill.type === 'invest')
    .reduce((sum, bill) => sum + Math.abs(bill.amount), 0);
  const removedDividendSum = removedSolarBills
    .filter((bill) => bill.type === 'dividend')
    .reduce((sum, bill) => sum + bill.amount, 0);

  const hasLegacySolarData =
    cleanRentals.length !== rawRentals.length ||
    removedSolarBills.length > 0 ||
    hadWelcomeSeed ||
    cleanWithdrawals.length !== rawWithdrawals.length ||
    cleanDeposits.length !== rawDeposits.length;

  const cleanDividendTotal = cleanBills
    .filter((bill) => bill.type === 'dividend')
    .reduce((sum, bill) => sum + bill.amount, 0);

  let nextBalance = hasLegacySolarData
    ? parsed.balance + Math.max(0, removedInvestCost - removedDividendSum)
    : parsed.balance;

  if (hadWelcomeSeed) {
    nextBalance = Math.max(0, nextBalance - 1200);
  }

  const nextTotalEarned = hasLegacySolarData
    ? cleanDividendTotal
    : cleanDividendTotal > 0
      ? Math.max(parsed.totalEarned ?? 0, cleanDividendTotal)
      : 0;

  const sanitized: UserPortfolio = {
    balance: nextBalance,
    totalEarned: nextTotalEarned,
    activeRentals: cleanRentals,
    bills: cleanBills,
    withdrawals: cleanWithdrawals,
    deposits: cleanDeposits,
  };

  return { sanitized, hasLegacySolarData };
}

function loadPortfolio(userId: string): UserPortfolio {
  try {
    const raw = localStorage.getItem(getPortfolioStorageKey(userId));
    if (!raw) return createInitialPortfolio();
    const parsed = JSON.parse(raw) as Partial<UserPortfolio>;
    const { sanitized, hasLegacySolarData } = sanitizePortfolioData(parsed);

    if (hasLegacySolarData) {
      try {
        localStorage.setItem(getPortfolioStorageKey(userId), JSON.stringify(sanitized));
      } catch {
        // Ignore storage quota errors
      }
    }

    return sanitized;
  } catch {
    return createInitialPortfolio();
  }
}

function EquinixLogo() {
  return (
    <div className="flex items-center gap-2.5 whitespace-nowrap shrink-0">
      <svg
        width="30"
        height="24"
        viewBox="0 0 36 28"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <path
          d="M18 2L32 8.5V19.5L18 26L4 19.5V8.5L18 2Z"
          stroke="#e11d48"
          strokeWidth="2.4"
          strokeLinejoin="round"
        />
        <path
          d="M9 17.5V10.5L13.5 13V19.5M18 21V8.5M22.5 19.5V13L27 10.5V17.5"
          stroke="#e11d48"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <span className="text-[20px] font-extrabold tracking-[0.14em] text-[#10291a]">
        EQUINIX
      </span>
    </div>
  );
}

function BangladeshFlag() {
  return (
    <span
      className="inline-flex h-[22px] w-[32px] shrink-0 items-center justify-center overflow-hidden rounded-[4px] border border-emerald-950/15 bg-[#006a4e] shadow-xs"
      title="বাংলাদেশ"
      aria-label="বাংলাদেশ"
    >
      <span className="h-[11px] w-[11px] -translate-x-[1.5px] rounded-full bg-[#f42a41]" />
    </span>
  );
}

interface ContainerPlanCardProps {
  plan: ContainerPlan;
  onInvest: (plan: ContainerPlan) => void;
  priority?: boolean;
}

function ContainerPlanCard({ plan, onInvest, priority = false }: ContainerPlanCardProps) {
  return (
    <article className="rounded-[18px] bg-white p-4 shadow-[0_3px_14px_rgba(12,42,24,0.06)] sm:p-5">
      <div className="flex items-center gap-4 sm:gap-5">
        <div className="h-[114px] w-[122px] shrink-0 overflow-hidden rounded-[12px] bg-[#f4f8f5] sm:h-[122px] sm:w-[144px]">
          <img
            src={plan.image}
            alt={plan.titleBn}
            loading={priority ? 'eager' : 'lazy'}
            decoding="async"
            fetchPriority={priority ? 'high' : 'auto'}
            referrerPolicy="no-referrer"
            style={{ objectPosition: plan.imagePosition ?? 'center' }}
            className="h-full w-full object-cover"
          />
        </div>

        <div className="min-w-0 flex-1">
          <h3 className="truncate text-[17px] font-semibold text-[#0d7a47] sm:text-[18px]">
            {plan.titleBn}
          </h3>

          <dl className="mt-2 space-y-1 text-[13.5px] sm:text-[14px]">
            <div className="flex items-center justify-between gap-2">
              <dt className="font-normal text-[#38473e]">ইউনিট মূল্য</dt>
              <dd className="font-semibold tabular-nums text-[#0d7a47]">
                {formatCompactTaka(plan.unitPrice)}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-2">
              <dt className="font-normal text-[#38473e]">দৈনিক আয়</dt>
              <dd className="font-semibold tabular-nums text-[#111c16]">
                {formatCompactTaka(plan.dailyDividend)}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-2">
              <dt className="font-normal text-[#38473e]">মোট আয়</dt>
              <dd className="font-semibold tabular-nums text-[#111c16]">
                {formatCompactTaka(plan.totalDividend)}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-2">
              <dt className="font-normal text-[#38473e]">দৈনিক মুনাফার হার</dt>
              <dd className="font-semibold tabular-nums text-[#111c16]">{plan.dailyRate}</dd>
            </div>
            <div className="flex items-center justify-between gap-2">
              <dt className="font-normal text-[#38473e]">মেয়াদ</dt>
              <dd className="font-semibold tabular-nums text-[#111c16]">{plan.cycleDays} দিন</dd>
            </div>
          </dl>
        </div>
      </div>

      <div className="mt-4 flex justify-center">
        <button
          type="button"
          onClick={() => onInvest(plan)}
          className="h-[44px] w-full max-w-[260px] cursor-pointer rounded-full bg-[#0f844e] text-[15px] font-semibold text-white transition-colors hover:bg-[#0b6e40] active:scale-[0.985] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0c9c5c] focus-visible:ring-offset-2"
        >
          বিনিয়োগ
        </button>
      </div>
    </article>
  );
}

export function EcoVoltDashboard({
  account,
  onUpdateLoginPassword,
  onLogout,
}: EcoVoltDashboardProps) {
  const [initialNav] = useState(() =>
    loadPersistedDashboardNav(account.id, Boolean(account.isAdmin))
  );
  const [activeTab, setActiveTab] = useState<DashboardTab>(initialNav.activeTab);
  const [slideIndex, setSlideIndex] = useState(0);
  const [tickerIndex, setTickerIndex] = useState(0);
  const [portfolio, setPortfolio] = useState<UserPortfolio>(() => loadPortfolio(account.id));
  const [toast, setToast] = useState<string | null>(null);
  const [collectingRentalId, setCollectingRentalId] = useState<string | null>(null);

  // Full-page sub-screens (no overlay popups)
  const [rechargeOpen, setRechargeOpen] = useState(initialNav.rechargeOpen);
  const [withdrawOpen, setWithdrawOpen] = useState(initialNav.withdrawOpen);
  const [shareOpen, setShareOpen] = useState(initialNav.shareOpen);
  const [selectedPlan, setSelectedPlan] = useState<ContainerPlan | null>(() =>
    initialNav.selectedPlanId
      ? CONTAINER_PLANS.find((p) => p.id === initialNav.selectedPlanId) ?? null
      : null
  );
  const [announcementModalOpen, setAnnouncementModalOpen] = useState(
    initialNav.announcementModalOpen
  );
  const [selectedAnnouncementId, setSelectedAnnouncementId] = useState<string | null>(
    initialNav.selectedAnnouncementId
  );
  const [supportChannel, setSupportChannel] = useState<'telegram' | 'whatsapp' | null>(
    initialNav.supportChannel
  );
  const [myBillTab, setMyBillTab] = useState<BillSubTab | null>(initialNav.myBillTab);
  const [profileSubPageOpen, setProfileSubPageOpen] = useState(
    () => initialNav.activeTab === 'user' && Boolean(initialNav.profileSheet)
  );
  const [activeProfileSheet, setActiveProfileSheet] = useState<ProfileSheet>(
    initialNav.profileSheet
  );
  const [requestedProfileSheet, setRequestedProfileSheet] = useState<ProfileSheet>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [boundBankCard, setBoundBankCard] = useState<BankCardInfo | null>(
    () => loadProfileExtras(account.id).bankCard
  );
  const [paymentSettings, setPaymentSettings] = useState<PaymentSettings>({
    bkashNumber: '',
    nagadNumber: '',
    rocketNumber: '',
    supportTelegram: '@Equinix_BD_Support',
    supportWhatsapp: '',
  });

  useEffect(() => {
    const localInitial = loadPortfolio(account.id);
    setPortfolio(localInitial);
    setBoundBankCard(loadProfileExtras(account.id).bankCard);

    if (!isSupabaseConfigured) {
      return;
    }

    let cancelled = false;
    loadPortfolioFromSupabase(account.id)
      .then((remote) => {
        if (cancelled) return;
        if (remote) {
          const { sanitized } = sanitizePortfolioData(remote);
          setPortfolio(sanitized);
          try {
            localStorage.setItem(getPortfolioStorageKey(account.id), JSON.stringify(sanitized));
          } catch {
            // Ignore storage quota errors
          }
        } else {
          const emptyPortfolio = createInitialPortfolio();
          setPortfolio(emptyPortfolio);
          void ensureInitialPortfolioInSupabase(account.id);
        }
      })
      .catch(() => {
        // Keep local fallback state on transient failure
      });

    loadExtrasFromSupabase(account.id)
      .then((extras) => {
        if (!cancelled && extras) {
          setBoundBankCard(extras.bankCard);
        }
      })
      .catch(() => {});

    loadPaymentSettingsFromSupabase()
      .then((settings) => {
        if (!cancelled) setPaymentSettings(settings);
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [account.id]);

  useEffect(() => {
    if (activeTab !== 'earnings') return;
    setNowMs(Date.now());
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(timer);
  }, [activeTab]);

  useEffect(() => {
    try {
      localStorage.setItem(getPortfolioStorageKey(account.id), JSON.stringify(portfolio));
    } catch {
      // Ignore storage quota errors
    }
  }, [account.id, portfolio]);

  useEffect(() => {
    savePersistedDashboardNav(account.id, {
      activeTab,
      rechargeOpen,
      withdrawOpen,
      shareOpen,
      selectedPlanId: selectedPlan?.id ?? null,
      announcementModalOpen,
      selectedAnnouncementId,
      supportChannel,
      myBillTab,
      profileSheet: activeTab === 'user' ? activeProfileSheet : null,
    });
  }, [
    account.id,
    activeTab,
    rechargeOpen,
    withdrawOpen,
    shareOpen,
    selectedPlan,
    announcementModalOpen,
    selectedAnnouncementId,
    supportChannel,
    myBillTab,
    activeProfileSheet,
  ]);

  const handleSelectMainTab = (tab: DashboardTab) => {
    setActiveTab(tab);
    if (tab !== 'user') {
      setActiveProfileSheet(null);
    }
  };

  const activeDashboardSubPage = Boolean(
    rechargeOpen ||
      withdrawOpen ||
      selectedPlan ||
      shareOpen ||
      announcementModalOpen ||
      supportChannel ||
      myBillTab
  );
  const hideMainChrome = activeDashboardSubPage || profileSubPageOpen;

  // Hero carousel rotation (only when Home tab is visible)
  useEffect(() => {
    if (activeTab !== 'home' || hideMainChrome) return;
    const timer = window.setInterval(() => {
      setSlideIndex((prev) => (prev + 1) % HERO_SLIDES.length);
    }, 4800);
    return () => window.clearInterval(timer);
  }, [activeTab, hideMainChrome]);

  // Idle-prefetch secondary hero slide images after critical first paint
  useEffect(() => {
    const timer = window.setTimeout(() => {
      HERO_SLIDES.slice(1).forEach((slide) => {
        const img = new Image();
        img.decoding = 'async';
        img.src = slide.image;
      });
    }, 1200);
    return () => window.clearTimeout(timer);
  }, []);

  // Ticker rotation (only when Home tab is visible)
  useEffect(() => {
    if (activeTab !== 'home' || hideMainChrome) return;
    const timer = window.setInterval(() => {
      setTickerIndex((prev) => (prev + 1) % ANNOUNCEMENTS.length);
    }, 4200);
    return () => window.clearInterval(timer);
  }, [activeTab, hideMainChrome]);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((current) => (current === msg ? null : current));
    }, 3200);
  };

  const dailyProjectedIncome = useMemo(
    () =>
      portfolio.activeRentals.reduce(
        (sum, item) =>
          item.daysClaimed < item.cycleDays ? sum + item.dailyDividend * item.units : sum,
        0
      ),
    [portfolio.activeRentals]
  );

  const totalActiveUnits = useMemo(
    () => portfolio.activeRentals.reduce((sum, item) => sum + item.units, 0),
    [portfolio.activeRentals]
  );

  const dividendHistory = useMemo(
    () => portfolio.bills.filter((bill) => bill.type === 'dividend'),
    [portfolio.bills]
  );

  const containerProfitTotal = useMemo(
    () =>
      dividendHistory
        .filter(
          (bill) =>
            !bill.subtitle.includes('ভাগ্যের চাকা') &&
            !bill.title.includes('ভাগাভাগি') &&
            !bill.title.includes('পয়েন্ট') &&
            !bill.title.includes('বেতন') &&
            !bill.title.includes('পুরষ্কার') &&
            !bill.subtitle.includes('টিম পুরস্কার')
        )
        .reduce((sum, bill) => sum + bill.amount, 0),
    [dividendHistory]
  );

  const sharedProfitTotal = useMemo(
    () =>
      dividendHistory
        .filter(
          (bill) =>
            bill.subtitle.includes('ভাগ্যের চাকা') ||
            bill.title.includes('ভাগাভাগি') ||
            bill.title.includes('পয়েন্ট') ||
            bill.title.includes('বেতন') ||
            bill.title.includes('পুরষ্কার') ||
            bill.subtitle.includes('টিম পুরস্কার')
        )
        .reduce((sum, bill) => sum + bill.amount, 0),
    [dividendHistory]
  );

  const totalProfitEarned = Math.max(
    portfolio.totalEarned,
    containerProfitTotal + sharedProfitTotal
  );

  const handleConfirmRecharge = async (payload: {
    amount: number;
    method: string;
    senderNumber: string;
    trxId: string;
  }): Promise<{ ok: boolean; error?: string }> => {
    if (isSupabaseConfigured) {
      const res = await submitDepositRequestInSupabase(payload);
      if (!res.ok || !res.portfolio) {
        return { ok: false, error: res.error ?? 'রিচার্জ অনুরোধ জমা দেওয়া যায়নি।' };
      }
      setPortfolio(res.portfolio);
      showToast('রিচার্জ অনুরোধ জমা হয়েছে (যাচাই প্রক্রিয়াধীন)।');
      setMyBillTab('deposits');
      return { ok: true };
    }

    const now = new Date();
    const pad = (n: number) => String(n).padStart(2, '0');
    const timestampPrefix = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(
      now.getDate()
    )}${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
    const randomSuffix = `${Math.floor(10000000 + Math.random() * 89999999)}`;

    const depositRecord: DepositRecord = {
      id: `dep_${Date.now()}`,
      orderNumber: `${timestampPrefix}${randomSuffix}`,
      amount: payload.amount,
      status: 'pending',
      method: payload.method,
      senderNumber: payload.senderNumber,
      trxId: payload.trxId,
      submittedAt: now.toISOString(),
    };

    setPortfolio((prev) => ({
      ...prev,
      deposits: [depositRecord, ...prev.deposits],
    }));
    showToast('রিচার্জ অনুরোধ জমা হয়েছে (যাচাই প্রক্রিয়াধীন)।');
    setMyBillTab('deposits');
    return { ok: true };
  };

  const handleConfirmInvest = async (
    plan: ContainerPlan,
    units: number
  ): Promise<{ ok: boolean; error?: string }> => {
    if (isSupabaseConfigured) {
      const res = await investContainerPlanInSupabase(plan, units);
      if (!res.ok || !res.portfolio) {
        return { ok: false, error: res.error ?? 'বিনিয়োগ সম্পন্ন করা যায়নি।' };
      }
      setPortfolio(res.portfolio);
      setMyBillTab(null);
      showToast(`${plan.code} বিনিয়োগ সফল হয়েছে!`);
      setActiveTab('earnings');
      return { ok: true };
    }

    const cost = plan.unitPrice * units;
    if (cost > portfolio.balance) {
      return { ok: false, error: 'পর্যাপ্ত ব্যালেন্স নেই।' };
    }
    const rental: ActiveRental = {
      id: `rent_${Date.now()}`,
      planId: plan.id,
      code: plan.code,
      image: plan.image,
      units,
      unitPrice: plan.unitPrice,
      dailyDividend: plan.dailyDividend,
      cycleDays: plan.cycleDays,
      daysClaimed: 0,
      purchasedAt: new Date().toISOString(),
      lastClaimedAt: null,
    };
    const bill: BillRecord = {
      id: `bill_${Date.now()}`,
      type: 'invest',
      title: `${plan.code} × ${units} ইউনিট বিনিয়োগ`,
      subtitle: `দৈনিক লভ্যাংশ ${formatTaka(plan.dailyDividend * units)}`,
      amount: -cost,
      createdAt: new Date().toISOString(),
    };
    setPortfolio((prev) => ({
      ...prev,
      balance: prev.balance - cost,
      activeRentals: [rental, ...prev.activeRentals],
      bills: [bill, ...prev.bills],
    }));
    setMyBillTab(null);
    showToast(`${plan.code} বিনিয়োগ সফল হয়েছে!`);
    setActiveTab('earnings');
    return { ok: true };
  };

  const handleCollectDividend = async (rentalId: string) => {
    if (collectingRentalId) return;
    const target = portfolio.activeRentals.find((r) => r.id === rentalId);
    if (!target || target.daysClaimed >= target.cycleDays) return;

    const now = Date.now();
    const remainingMs = getNextClaimRemainingMs(target, now);
    if (remainingMs > 0) {
      showToast(`পরবর্তী আয় সংগ্রহ করতে ${formatCountdown(remainingMs)} অপেক্ষা করুন।`);
      return;
    }

    if (isSupabaseConfigured) {
      setCollectingRentalId(rentalId);
      const res = await collectDailyDividendInSupabase(rentalId);
      setCollectingRentalId(null);
      if (!res.ok || !res.portfolio) {
        showToast(res.error ?? 'লভ্যাংশ সংগ্রহ করা যায়নি।');
        return;
      }
      setNowMs(Date.now());
      setPortfolio(res.portfolio);
      showToast(`${formatTaka(res.payout ?? target.dailyDividend * target.units)} লভ্যাংশ ব্যালেন্সে যোগ হয়েছে।`);
      return;
    }

    const payout = target.dailyDividend * target.units;
    const claimedAtIso = new Date(now).toISOString();
    const bill: BillRecord = {
      id: `bill_${now}`,
      type: 'dividend',
      title: `${target.code} দৈনিক লভ্যাংশ`,
      subtitle: `দিন ${target.daysClaimed + 1} / ${target.cycleDays}`,
      amount: payout,
      createdAt: claimedAtIso,
    };

    setNowMs(now);
    setPortfolio((prev) => ({
      ...prev,
      balance: prev.balance + payout,
      totalEarned: prev.totalEarned + payout,
      activeRentals: prev.activeRentals.map((r) =>
        r.id === rentalId
          ? { ...r, daysClaimed: r.daysClaimed + 1, lastClaimedAt: claimedAtIso }
          : r
      ),
      bills: [bill, ...prev.bills],
    }));
    showToast(`${formatTaka(payout)} লভ্যাংশ ব্যালেন্সে যোগ হয়েছে।`);
  };

  const handleConfirmWithdraw = async (
    amount: number,
    walletNumber: string,
    method: string,
    accountHolder: string,
    withdrawalPassword: string
  ): Promise<{ ok: boolean; error?: string }> => {
    if (isSupabaseConfigured) {
      const res = await submitWithdrawalRequestInSupabase({
        amount,
        method,
        accountNumber: walletNumber,
        accountHolder,
        withdrawalPassword,
      });
      if (!res.ok || !res.portfolio) {
        return { ok: false, error: res.error ?? 'উত্তোলন অনুরোধ জমা দেওয়া যায়নি।' };
      }
      setPortfolio(res.portfolio);
      showToast(`${formatTaka(amount)} উত্তোলনের অনুরোধ জমা হয়েছে।`);
      setMyBillTab('withdrawals');
      return { ok: true };
    }

    const now = new Date();
    const pad = (n: number) => String(n).padStart(2, '0');
    const timestampPrefix = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(
      now.getDate()
    )}${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
    const randomSuffix = `${Math.floor(10000000 + Math.random() * 89999999)}`;

    const withdrawalRecord: WithdrawalRecord = {
      id: `wd_${Date.now()}`,
      orderNumber: `${timestampPrefix}${randomSuffix}`,
      amount,
      auditStatus: 'pending',
      accountStatus: 'processing',
      method,
      accountNumber: walletNumber,
      accountHolder,
      submittedAt: now.toISOString(),
    };

    const bill: BillRecord = {
      id: `bill_${Date.now()}`,
      type: 'withdraw',
      title: `উত্তোলন (${method})`,
      subtitle: `${walletNumber} (${accountHolder})`,
      amount: -amount,
      createdAt: now.toISOString(),
    };

    setPortfolio((prev) => ({
      ...prev,
      balance: prev.balance - amount,
      bills: [bill, ...prev.bills],
      withdrawals: [withdrawalRecord, ...prev.withdrawals],
    }));
    showToast(`${formatTaka(amount)} উত্তোলনের অনুরোধ জমা হয়েছে।`);
    setMyBillTab('withdrawals');
    return { ok: true };
  };

  const handleCreditBonus = (amount: number, title: string, subtitle = 'ভাগ্যের চাকা পুরস্কার') => {
    const bill: BillRecord = {
      id: `bill_${Date.now()}`,
      type: 'dividend',
      title,
      subtitle,
      amount,
      createdAt: new Date().toISOString(),
    };
    setPortfolio((prev) => ({
      ...prev,
      balance: prev.balance + amount,
      totalEarned: prev.totalEarned + amount,
      bills: [bill, ...prev.bills],
    }));
    showToast(`${formatTaka(amount)} আপনার ব্যালেন্সে যোগ হয়েছে।`);
  };

  const navItems: Array<{ id: DashboardTab; label: string; icon: typeof Wallet }> = [
    { id: 'home', label: 'আয় করুন', icon: Wallet },
    { id: 'rent', label: 'ভাড়া', icon: Package },
    { id: 'earnings', label: 'আমার আয়', icon: TrendingUp },
    { id: 'dividend', label: 'লভ্যাংশ', icon: Coins },
    { id: 'user', label: 'অ্যাকাউন্ট', icon: User },
  ];

  const formatTime = (iso: string) => {
    const parsed = new Date(iso);
    if (Number.isNaN(parsed.getTime())) return '—';
    return new Intl.DateTimeFormat('bn-BD', {
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    }).format(parsed);
  };

  return (
    <div
      className={`min-h-screen w-full bg-[#f3f8f4] text-[#10291a] ${
        hideMainChrome ? '' : 'pb-[86px] lg:pb-12'
      }`}
    >
      {/* Subtle Toast Feedback */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 0.18 }}
            role="status"
            className="fixed left-1/2 top-[70px] z-40 -translate-x-1/2 rounded-full bg-[#102e1c] px-5 py-2.5 text-sm font-semibold text-white shadow-lg"
          >
            {toast}
          </motion.div>
        )}
      </AnimatePresence>

      {rechargeOpen ? (
        <Suspense
          fallback={
            <div className="flex min-h-[100dvh] w-full items-center justify-center bg-[#f3f8f4]">
              <Loader2 className="h-6 w-6 animate-spin text-[#0d7a47]" aria-hidden="true" />
            </div>
          }
        >
          <RechargeModal
            open={rechargeOpen}
            onClose={() => setRechargeOpen(false)}
            balance={portfolio.balance}
            paymentSettings={paymentSettings}
            onConfirmRecharge={handleConfirmRecharge}
          />
        </Suspense>
      ) : withdrawOpen ? (
        <Suspense
          fallback={
            <div className="flex min-h-[100dvh] w-full items-center justify-center bg-[#f3f8f4]">
              <Loader2 className="h-6 w-6 animate-spin text-[#0d7a47]" aria-hidden="true" />
            </div>
          }
        >
          <WithdrawModal
            open={withdrawOpen}
            onClose={() => setWithdrawOpen(false)}
            balance={portfolio.balance}
            boundBankCard={boundBankCard}
            expectedWithdrawalPassword={account.withdrawalPassword}
            onOpenBindBank={() => {
              setWithdrawOpen(false);
              setMyBillTab(null);
              setSelectedPlan(null);
              setActiveTab('user');
              setRequestedProfileSheet('bank');
            }}
            onConfirmWithdraw={handleConfirmWithdraw}
          />
        </Suspense>
      ) : selectedPlan ? (
        <Suspense
          fallback={
            <div className="flex min-h-[100dvh] w-full items-center justify-center bg-[#f3f8f4]">
              <Loader2 className="h-6 w-6 animate-spin text-[#0d7a47]" aria-hidden="true" />
            </div>
          }
        >
          <InvestModal
            plan={selectedPlan}
            balance={portfolio.balance}
            onClose={() => setSelectedPlan(null)}
            onConfirmInvest={handleConfirmInvest}
            onOpenRecharge={() => setRechargeOpen(true)}
          />
        </Suspense>
      ) : shareOpen ? (
        <Suspense
          fallback={
            <div className="flex min-h-[100dvh] w-full items-center justify-center bg-[#f3f8f4]">
              <Loader2 className="h-6 w-6 animate-spin text-[#0d7a47]" aria-hidden="true" />
            </div>
          }
        >
          <ShareModal
            open={shareOpen}
            onClose={() => setShareOpen(false)}
            referralCode={account.referralCode || deriveReferralCode(account.id)}
          />
        </Suspense>
      ) : announcementModalOpen ? (
        <Suspense
          fallback={
            <div className="flex min-h-[100dvh] w-full items-center justify-center bg-[#f3f8f4]">
              <Loader2 className="h-6 w-6 animate-spin text-[#0d7a47]" aria-hidden="true" />
            </div>
          }
        >
          <AnnouncementModal
            open={announcementModalOpen}
            onClose={() => setAnnouncementModalOpen(false)}
            announcements={ANNOUNCEMENTS}
            selectedId={selectedAnnouncementId}
            onSelect={(id) => setSelectedAnnouncementId(id || null)}
          />
        </Suspense>
      ) : supportChannel ? (
        <Suspense
          fallback={
            <div className="flex min-h-[100dvh] w-full items-center justify-center bg-[#f3f8f4]">
              <Loader2 className="h-6 w-6 animate-spin text-[#0d7a47]" aria-hidden="true" />
            </div>
          }
        >
          <SupportModal
            channel={supportChannel}
            paymentSettings={paymentSettings}
            onSendMessage={async (ch, msg) => {
              const ok = await sendSupportMessageToSupabase(account.id, ch, msg);
              if (!ok) showToast('বার্তা পাঠানো যায়নি। আবার চেষ্টা করুন।');
              return ok;
            }}
            onClose={() => setSupportChannel(null)}
          />
        </Suspense>
      ) : myBillTab ? (
        <Suspense
          fallback={
            <div className="flex min-h-[100dvh] w-full items-center justify-center bg-[#f3f8f4]">
              <Loader2 className="h-6 w-6 animate-spin text-[#0d7a47]" aria-hidden="true" />
            </div>
          }
        >
          <MyBillView
            initialTab={myBillTab}
            withdrawals={portfolio.withdrawals}
            deposits={portfolio.deposits}
            onTabChange={(tab) => setMyBillTab(tab)}
            onBack={() => setMyBillTab(null)}
            onRequestWithdraw={() => setWithdrawOpen(true)}
            onRequestRecharge={() => setRechargeOpen(true)}
          />
        </Suspense>
      ) : (
        <>
          {/* Sticky Top App Bar */}
          {!profileSubPageOpen && (
            <header
              className={`sticky top-0 z-30 border-b border-emerald-950/[0.07] bg-white/95 backdrop-blur-md ${
                activeTab === 'user' ? 'hidden lg:block' : ''
              }`}
            >
              <div className="mx-auto flex h-[58px] w-full max-w-6xl items-center justify-between gap-6 px-4 sm:px-6">
                <button
                  type="button"
                  onClick={() => handleSelectMainTab('home')}
                  className="cursor-pointer focus-visible:outline-none"
                >
                  <EquinixLogo />
                </button>

          {/* Desktop 5-link Navigation */}
          <nav className="hidden items-center gap-7 lg:flex" aria-label="প্রধান নেভিগেশন">
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelectMainTab(item.id)}
                  className={`relative h-[58px] cursor-pointer text-[14.5px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    active ? 'text-[#0c9c5c]' : 'text-[#486352] hover:text-[#10291a]'
                  }`}
                >
                  {item.label}
                  {active && (
                    <span className="absolute inset-x-0 bottom-0 h-[2.5px] rounded-full bg-[#0d8a51]" />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Right zone: Flag on mobile, Balance + Recharge + Flag on desktop */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setRechargeOpen(true)}
              className="hidden h-[38px] cursor-pointer items-center gap-1.5 rounded-full bg-[#15945b] px-4 text-xs font-bold text-white transition-colors hover:bg-[#117e4d] whitespace-nowrap shrink-0 lg:inline-flex"
            >
              <span>রিচার্জ</span>
              <span className="tabular-nums opacity-95">· {formatTaka(portfolio.balance)}</span>
            </button>
            <BangladeshFlag />
          </div>
            </div>
          </header>
          )}

      {/* Main Content Container */}
      <main
        className={
          profileSubPageOpen
            ? 'w-full'
            : `mx-auto w-full max-w-6xl ${
                activeTab === 'user'
                  ? 'px-0 pt-0 sm:px-6 sm:pt-5 lg:pt-6'
                  : 'px-4 pt-4 sm:px-6 lg:pt-6'
              }`
        }
      >
        <AnimatePresence mode="wait" initial={false}>
          {/* TAB 1: HOME (Matches EcoVolt Screenshot Structure in Our Site's Colors) */}
          {activeTab === 'home' && (
            <motion.div
              key="tab-home"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.16 }}
              className="space-y-5 lg:grid lg:grid-cols-12 lg:items-start lg:gap-7 lg:space-y-0"
            >
              {/* Left / Primary Column */}
              <div className="space-y-5 lg:col-span-7">
                {/* Hero Evergreen Container Banner Carousel */}
                <div className="relative overflow-hidden rounded-[20px] bg-[#163621] shadow-[0_12px_32px_-12px_rgba(12,56,28,0.24)]">
                  <div className="relative aspect-[16/8.2] w-full sm:aspect-[16/7.2]">
                    {HERO_SLIDES.map((slide, idx) => (
                      <img
                        key={slide.id}
                        src={slide.image}
                        alt={slide.caption}
                        loading={idx === 0 || idx === slideIndex ? 'eager' : 'lazy'}
                        decoding="async"
                        fetchPriority={idx === 0 ? 'high' : 'auto'}
                        referrerPolicy="no-referrer"
                        style={{ objectPosition: slide.position }}
                        className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-500 ${
                          idx === slideIndex ? 'opacity-100' : 'pointer-events-none opacity-0'
                        }`}
                      />
                    ))}

                    <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#091c10]/70 via-[#091c10]/20 to-transparent px-4 pb-8 pt-10">
                      <p className="text-sm font-semibold text-white drop-shadow-sm sm:text-base">
                        {HERO_SLIDES[slideIndex].caption}
                      </p>
                    </div>

                    {/* 3 Slide Indicator Dots */}
                    <div className="absolute inset-x-0 bottom-2.5 flex items-center justify-center gap-2">
                      {HERO_SLIDES.map((slide, idx) => (
                        <button
                          key={slide.id}
                          type="button"
                          onClick={() => setSlideIndex(idx)}
                          aria-label={`স্লাইড ${idx + 1}`}
                          className={`h-1.5 cursor-pointer rounded-full transition-all ${
                            idx === slideIndex
                              ? 'w-5 bg-white'
                              : 'w-1.5 bg-white/55 hover:bg-white/80'
                          }`}
                        />
                      ))}
                    </div>
                  </div>
                </div>

                {/* Live Announcement Speaker Ticker */}
                <button
                  type="button"
                  onClick={() => {
                    setSelectedAnnouncementId(ANNOUNCEMENTS[tickerIndex].id);
                    setAnnouncementModalOpen(true);
                  }}
                  className="flex h-[44px] w-full cursor-pointer items-center gap-3 rounded-[14px] bg-white px-3.5 text-left shadow-[0_4px_16px_-8px_rgba(12,48,26,0.1)] transition-colors hover:bg-[#f8fcf9]"
                >
                  <Volume2
                    className="h-5 w-5 shrink-0 text-[#0d8a51]"
                    strokeWidth={2}
                    aria-hidden="true"
                  />
                  <span className="flex-1 truncate text-[13.5px] font-medium text-[#2c4a38]">
                    {ANNOUNCEMENTS[tickerIndex].title}
                  </span>
                  <ChevronRight className="h-4 w-4 shrink-0 text-[#7d9987]" aria-hidden="true" />
                </button>

                {/* 4 Quick Action Circular Icon Row (Share friends, My earnings, My bill, Recharge) */}
                <section
                  aria-label="দ্রুত সেবা"
                  className="grid grid-cols-4 gap-2 rounded-[18px] bg-white px-2 py-4 shadow-[0_6px_20px_-12px_rgba(12,56,28,0.12)] sm:px-4"
                >
                  {[
                    {
                      label: 'বন্ধু শেয়ার',
                      icon: Share2,
                      onClick: () => setShareOpen(true),
                    },
                    {
                      label: 'আমার আয়',
                      icon: TrendingUp,
                      onClick: () => setActiveTab('earnings'),
                    },
                    {
                      label: 'আমার বিল',
                      icon: PieChart,
                      onClick: () => setMyBillTab('withdrawals'),
                    },
                    {
                      label: 'রিচার্জ',
                      icon: FileText,
                      onClick: () => setRechargeOpen(true),
                    },
                  ].map((action) => {
                    const Icon = action.icon;
                    return (
                      <button
                        key={action.label}
                        type="button"
                        onClick={action.onClick}
                        className="group flex cursor-pointer flex-col items-center gap-2 rounded-xl py-1 transition-transform active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#12a659]"
                      >
                        <span className="flex h-[52px] w-[52px] items-center justify-center rounded-full bg-[#edf7f1] text-[#0d7a47] transition-colors group-hover:bg-[#e1f2e7]">
                          <Icon className="h-[22px] w-[22px]" strokeWidth={1.9} />
                        </span>
                        <span className="text-[12.5px] font-semibold text-[#183825] whitespace-nowrap">
                          {action.label}
                        </span>
                      </button>
                    );
                  })}
                </section>

                {/* Announcement List Section */}
                <section className="rounded-[18px] bg-white px-4 py-4 shadow-[0_6px_20px_-12px_rgba(12,56,28,0.1)] sm:px-5">
                  <div className="mb-2 flex items-center justify-between border-b border-emerald-950/[0.06] pb-3">
                    <h2 className="text-[17px] font-semibold text-[#10291a]">ঘোষণা</h2>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedAnnouncementId(null);
                        setAnnouncementModalOpen(true);
                      }}
                      className="min-h-[36px] cursor-pointer px-1 text-[14px] font-semibold text-[#0c9c5c] transition-colors hover:text-[#077a47] whitespace-nowrap shrink-0"
                    >
                      আরও...
                    </button>
                  </div>

                  <div className="divide-y divide-emerald-950/[0.07]">
                    {ANNOUNCEMENTS.slice(0, 2).map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          setSelectedAnnouncementId(item.id);
                          setAnnouncementModalOpen(true);
                        }}
                        className="flex min-h-[50px] w-full cursor-pointer items-center justify-between gap-3 py-3 text-left transition-colors hover:text-[#0c9c5c]"
                      >
                        <span className="text-[15px] font-medium text-[#2c4636]">{item.title}</span>
                        <ChevronRight className="h-4 w-4 shrink-0 text-[#86a390]" />
                      </button>
                    ))}
                  </div>
                </section>
              </div>

              {/* Right / Featured Rent Plan Column */}
              <div className="space-y-4 lg:col-span-5">
                {/* Rent Section Header */}
                <div className="flex items-center justify-between px-1">
                  <h2 className="text-[18px] font-semibold text-[#10291a]">সার্ভার ও ফ্যাসিলিটি প্যাকেজ</h2>
                  <button
                    type="button"
                    onClick={() => setActiveTab('rent')}
                    className="min-h-[36px] cursor-pointer px-1 text-[14px] font-semibold text-[#0c9c5c] transition-colors hover:text-[#077a47] whitespace-nowrap shrink-0"
                  >
                    আরও...
                  </button>
                </div>

                {/* Flagship Facility Plan Card */}
                <ContainerPlanCard plan={CONTAINER_PLANS[0]} onInvest={setSelectedPlan} priority />
              </div>
            </motion.div>
          )}

          {/* TAB 2: RENT (All Facility Plans) */}
          {activeTab === 'rent' && (
            <motion.div
              key="tab-rent"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.16 }}
              className="space-y-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h1 className="text-2xl font-semibold text-[#10291a]">
                    সার্ভার ও ফ্যাসিলিটি প্যাকেজ
                  </h1>
                  <p className="mt-0.5 text-sm text-[#54705e]">
                    আপনার পছন্দের ডাটা সেন্টার ও কুলিং ইউনিট বেছে নিন এবং প্রতিদিন নিশ্চিত লভ্যাংশ সংগ্রহ করুন
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setRechargeOpen(true)}
                  className="h-[42px] cursor-pointer rounded-full bg-[#15945b] px-5 text-sm font-bold text-white transition-colors hover:bg-[#117e4d] whitespace-nowrap shrink-0"
                >
                  ব্যালেন্স: {formatTaka(portfolio.balance)}
                </button>
              </div>

              <div className="grid gap-5 md:grid-cols-2">
                {CONTAINER_PLANS.map((plan) => (
                  <ContainerPlanCard key={plan.id} plan={plan} onInvest={setSelectedPlan} />
                ))}
              </div>
            </motion.div>
          )}

          {/* TAB 3: MY EARNINGS (Active Units & Daily Collection) */}
          {activeTab === 'earnings' && (
            <motion.div
              key="tab-earnings"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.16 }}
              className="space-y-6"
            >
              <div className="rounded-[20px] bg-[#0f472c] p-6 text-white shadow-[0_12px_28px_-12px_rgba(12,56,28,0.28)]">
                <p className="text-sm text-white/80">মোট অর্জিত লভ্যাংশ</p>
                <p className="mt-1.5 text-4xl font-bold tabular-nums">
                  {formatTaka(portfolio.totalEarned)}
                </p>
                <div className="mt-5 grid grid-cols-3 gap-4 border-t border-white/15 pt-4 text-xs sm:text-sm">
                  <div>
                    <p className="text-white/70">সক্রিয় ইউনিট</p>
                    <p className="mt-1 text-lg font-bold tabular-nums text-[#9be4bd]">
                      {totalActiveUnits}
                    </p>
                  </div>
                  <div>
                    <p className="text-white/70">দৈনিক আয়</p>
                    <p className="mt-1 text-lg font-bold tabular-nums text-[#9be4bd]">
                      {formatTaka(dailyProjectedIncome)}
                    </p>
                  </div>
                  <div>
                    <p className="text-white/70">বর্তমান ব্যালেন্স</p>
                    <p className="mt-1 text-lg font-bold tabular-nums">
                      {formatTaka(portfolio.balance)}
                    </p>
                  </div>
                </div>
              </div>

              {portfolio.activeRentals.length === 0 ? (
                <div className="rounded-[22px] bg-white px-6 py-12 text-center shadow-[0_8px_24px_-12px_rgba(12,48,26,0.1)]">
                  <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-[#eef8f0] text-[#0c9c5c]">
                    <Package className="h-7 w-7" />
                  </div>
                  <h2 className="text-lg font-bold text-[#10291a]">এখনো কোনো সক্রিয় ইউনিট নেই</h2>
                  <p className="mx-auto mt-1.5 max-w-sm text-sm text-[#567160]">
                    দৈনিক লভ্যাংশ শুরু করতে Cooling System অথবা আপনার পছন্দের সার্ভার ও ফ্যাসিলিটি
                    প্যাকেজ নির্বাচন করুন।
                  </p>
                  <button
                    type="button"
                    onClick={() => setActiveTab('rent')}
                    className="mt-5 h-[48px] cursor-pointer rounded-full bg-[#15945b] px-7 text-sm font-bold text-white transition-colors hover:bg-[#117e4d]"
                  >
                    প্যাকেজসমূহ দেখুন
                  </button>
                </div>
              ) : (
                <div className="grid gap-4 md:grid-cols-2">
                  {portfolio.activeRentals.map((rental) => {
                    const completed = rental.daysClaimed >= rental.cycleDays;
                    const remainingMs = getNextClaimRemainingMs(rental, nowMs);
                    const canCollect = !completed && remainingMs <= 0;
                    const progressPct = Math.min(
                      100,
                      Math.round((rental.daysClaimed / rental.cycleDays) * 100)
                    );
                    const dailyTotal = rental.dailyDividend * rental.units;
                    const matchedPlan = CONTAINER_PLANS.find((p) => p.id === rental.planId);
                    const thumbSrc = matchedPlan?.image || EVERGREEN_CONTAINER_IMAGE;

                    return (
                      <article
                        key={rental.id}
                        className="rounded-[20px] bg-white p-5 shadow-[0_8px_24px_-12px_rgba(12,48,26,0.1)]"
                      >
                        <div className="flex items-center gap-3.5">
                          <img
                            src={thumbSrc}
                            alt={rental.code}
                            loading="lazy"
                            decoding="async"
                            referrerPolicy="no-referrer"
                            className="h-16 w-20 shrink-0 rounded-xl bg-[#eef5f0] object-cover"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <h3 className="truncate text-base font-bold text-[#10291a]">
                                {rental.code}
                              </h3>
                              <span className="shrink-0 text-xs font-semibold text-[#0b9459]">
                                {rental.units} ইউনিট
                              </span>
                            </div>
                            <p className="mt-1 text-sm font-bold tabular-nums text-[#0b9459]">
                              দৈনিক {formatTaka(dailyTotal)}
                            </p>
                            <div className="mt-0.5 flex items-center justify-between gap-2">
                              <p className="text-xs text-[#5d7767] tabular-nums">
                                সংগ্রহ হয়েছে: {rental.daysClaimed} / {rental.cycleDays} দিন
                              </p>
                              {!completed && (
                                <span
                                  className={`shrink-0 text-xs font-semibold tabular-nums ${
                                    remainingMs > 0 ? 'text-[#0d7a47]' : 'text-[#0b9459]'
                                  }`}
                                >
                                  {remainingMs > 0
                                    ? formatCountdown(remainingMs)
                                    : 'সংগ্রহের জন্য প্রস্তুত'}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="mt-4 h-2 w-full overflow-hidden rounded-full bg-[#e8f4eb]">
                          <div
                            className="h-full rounded-full bg-[#15945b] transition-all duration-300"
                            style={{ width: `${progressPct}%` }}
                          />
                        </div>

                        <button
                          type="button"
                          disabled={!canCollect}
                          onClick={() => handleCollectDividend(rental.id)}
                          className={`mt-4 h-[46px] w-full rounded-full text-sm font-bold transition-colors ${
                            !canCollect
                              ? 'cursor-not-allowed bg-[#e8f1eb] text-[#6d8776]'
                              : 'cursor-pointer bg-[#15945b] text-white hover:bg-[#117e4d]'
                          }`}
                        >
                          {completed
                            ? 'মেয়াদ সম্পন্ন হয়েছে'
                            : remainingMs > 0
                              ? '২৪ ঘন্টা পর আয় সংগ্রহ করুন'
                              : `আজকের লভ্যাংশ সংগ্রহ করুন (${formatTaka(dailyTotal)})`}
                        </button>
                      </article>
                    );
                  })}
                </div>
              )}
            </motion.div>
          )}

          {/* TAB 4: DIVIDEND & SHARED PROFIT HISTORY */}
          {activeTab === 'dividend' && (
            <motion.div
              key="tab-dividend"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.16 }}
              className="space-y-5"
            >
              {/* Fresh Profit & Shared Profit Summary Card (No Recharge/Withdraw clutter) */}
              <div className="rounded-[18px] bg-white p-5 shadow-[0_6px_20px_-12px_rgba(12,56,28,0.1)]">
                <p className="text-xs font-medium text-[#567160]">সর্বমোট লাভ ও মুনাফা</p>
                <p className="mt-1 text-3xl font-bold tabular-nums text-[#0b9459]">
                  {formatTaka(totalProfitEarned)}
                </p>

                <div className="mt-4 grid grid-cols-2 gap-4 border-t border-[#eef3ef] pt-4">
                  <div>
                    <p className="text-xs text-[#5d7767]">প্যাকেজ লভ্যাংশ</p>
                    <p className="mt-1 text-[17px] font-bold tabular-nums text-[#10291a]">
                      {formatTaka(containerProfitTotal)}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-[#5d7767]">ভাগাভাগি মুনাফা</p>
                    <p className="mt-1 text-[17px] font-bold tabular-nums text-[#0d7a47]">
                      {formatTaka(sharedProfitTotal)}
                    </p>
                  </div>
                </div>
              </div>

              <section className="rounded-[18px] bg-white px-5 py-4 shadow-[0_6px_20px_-12px_rgba(12,56,28,0.1)]">
                <h2 className="border-b border-[#eef3ef] pb-3 text-[17px] font-bold text-[#10291a]">
                  লভ্যাংশ ও মুনাফার ইতিহাস
                </h2>

                {dividendHistory.length === 0 ? (
                  <div className="py-10 text-center">
                    <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-[#eef8f0] text-[#0c9c5c]">
                      <Coins className="h-6 w-6" />
                    </div>
                    <p className="text-[15px] font-semibold text-[#10291a]">
                      এখনো কোনো লভ্যাংশ যুক্ত হয়নি
                    </p>
                    <p className="mx-auto mt-1 max-w-xs text-xs text-[#5d7767]">
                      প্যাকেজের দৈনিক লাভ বা ভাগাভাগি মুনাফা যুক্ত হলে এখানে দেখাবে।
                    </p>
                  </div>
                ) : (
                  <div className="divide-y divide-[#eef3ef]">
                    {dividendHistory.map((bill) => (
                      <div
                        key={bill.id}
                        className="flex items-center justify-between gap-4 py-3.5"
                      >
                        <div className="flex items-center gap-3">
                          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#e9f8ee] text-[#0c9c5c]">
                            <ArrowDownLeft className="h-4.5 w-4.5" />
                          </span>
                          <div>
                            <p className="text-[14.5px] font-semibold text-[#10291a]">
                              {bill.title}
                            </p>
                            <p className="text-xs text-[#607a6a]">
                              {bill.subtitle} · {formatTime(bill.createdAt)}
                            </p>
                          </div>
                        </div>

                        <span className="text-[15px] font-bold tabular-nums text-[#0b9459] whitespace-nowrap">
                          +{formatTaka(bill.amount)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </motion.div>
          )}

          {/* TAB 5: CLEAN BORDERLESS PROFILE */}
          {activeTab === 'user' && (
            <motion.div
              key="tab-user"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.16 }}
            >
              <Suspense
                fallback={
                  <div className="flex min-h-[50vh] w-full items-center justify-center">
                    <Loader2 className="h-6 w-6 animate-spin text-[#0d7a47]" aria-hidden="true" />
                  </div>
                }
              >
                <UserProfileView
                  account={account}
                  portfolio={portfolio}
                  paymentSettings={paymentSettings}
                  initialSheet={activeProfileSheet}
                  requestedSheet={requestedProfileSheet}
                  onClearRequestedSheet={() => setRequestedProfileSheet(null)}
                  onSheetChange={setActiveProfileSheet}
                  onOpenRecharge={() => setRechargeOpen(true)}
                  onOpenWithdraw={() => setWithdrawOpen(true)}
                  onOpenBills={() => setMyBillTab('withdrawals')}
                  onOpenShare={() => setShareOpen(true)}
                  onCreditBonus={handleCreditBonus}
                  onPortfolioUpdated={(nextPortfolio) => {
                    setPortfolio(nextPortfolio);
                  }}
                  onBankCardUpdated={(card) => {
                    setBoundBankCard(card);
                  }}
                  onPaymentSettingsUpdated={(nextSettings) => {
                    setPaymentSettings(nextSettings);
                  }}
                  onRefreshRemotePortfolio={async () => {
                    if (!isSupabaseConfigured) return;
                    const remote = await loadPortfolioFromSupabase(account.id);
                    if (remote) {
                      const { sanitized } = sanitizePortfolioData(remote);
                      setPortfolio(sanitized);
                    }
                  }}
                  onUpdateLoginPassword={async (currentLoginPass, newLoginPass) => {
                    const res = await onUpdateLoginPassword(currentLoginPass, newLoginPass);
                    if (res.ok) {
                      showToast('লগইন পাসওয়ার্ড সফলভাবে পরিবর্তন হয়েছে।');
                    }
                    return res;
                  }}
                  onSubPageChange={setProfileSubPageOpen}
                  onLogout={onLogout}
                />
              </Suspense>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {!profileSubPageOpen && (
        <>
          {/* Floating Right-Edge Support Dock */}
          <div className="fixed bottom-[94px] right-3 z-30 flex flex-col gap-2.5 lg:bottom-8 lg:right-6">
            <button
              type="button"
              onClick={() => setSupportChannel('telegram')}
              aria-label="টেলিগ্রাম সাপোর্ট"
              className="flex h-[48px] w-[48px] cursor-pointer items-center justify-center rounded-full bg-[#15945b] text-white shadow-[0_6px_16px_rgba(12,56,28,0.22)] transition-transform hover:scale-105 hover:bg-[#117e4d] active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0c9c5c]"
            >
              <Send className="h-5 w-5 -translate-x-[1px]" strokeWidth={2} />
            </button>

            <button
              type="button"
              onClick={() => setSupportChannel('whatsapp')}
              aria-label="হোয়াটসঅ্যাপ সাপোর্ট"
              className="flex h-[48px] w-[48px] cursor-pointer items-center justify-center rounded-full bg-[#0f7d4b] text-white shadow-[0_6px_16px_rgba(12,56,28,0.22)] transition-transform hover:scale-105 hover:bg-[#0c693e] active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0c9c5c]"
            >
              <MessageCircle className="h-5 w-5" strokeWidth={2} />
            </button>
          </div>

          {/* Fixed Mobile Bottom Navigation Bar */}
          <nav
            aria-label="মোবাইল নেভিগেশন"
            className="fixed bottom-0 left-0 right-0 z-30 border-t border-emerald-950/[0.08] bg-white/95 backdrop-blur-xl lg:hidden"
          >
            <div className="mx-auto grid h-[64px] max-w-lg grid-cols-5 items-center">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectMainTab(item.id)}
                    className={`relative flex h-full cursor-pointer flex-col items-center justify-center gap-1 transition-colors focus-visible:outline-none ${
                      active ? 'text-[#0c9c5c]' : 'text-[#6e8577] hover:text-[#183825]'
                    }`}
                  >
                    {active && (
                      <span className="absolute top-0 h-[2.5px] w-9 rounded-full bg-[#0d8a51]" />
                    )}
                    <Icon className="h-[21px] w-[21px]" strokeWidth={active ? 2.2 : 1.75} />
                    <span className="text-[11px] font-semibold leading-none whitespace-nowrap">
                      {item.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </nav>
        </>
      )}

        </>
      )}
    </div>
  );
}
