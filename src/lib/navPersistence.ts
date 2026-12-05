import { DashboardTab } from '../types/dashboard';
import type { ProfileSheet } from './profileExtras';
import type { BillSubTab } from '../components/dashboard/MyBillView';

export interface PersistedDashboardNav {
  activeTab: DashboardTab;
  rechargeOpen: boolean;
  withdrawOpen: boolean;
  shareOpen: boolean;
  selectedPlanId: string | null;
  announcementModalOpen: boolean;
  selectedAnnouncementId: string | null;
  supportChannel: 'telegram' | 'whatsapp' | null;
  myBillTab: BillSubTab | null;
  profileSheet: ProfileSheet;
}

const VALID_TABS: readonly DashboardTab[] = ['home', 'rent', 'earnings', 'dividend', 'user'];
const VALID_SHEETS: readonly Exclude<ProfileSheet, null>[] = [
  'commission',
  'friends',
  'bank',
  'points',
  'wheel',
  'about',
  'download',
  'settings',
  'admin',
];
const VALID_BILL_TABS: readonly BillSubTab[] = ['withdrawals', 'deposits'];

function getNavStorageKey(userId: string): string {
  return `equinix_nav_v1_${userId}`;
}

export function isSupabaseAuthHash(hash: string): boolean {
  const lower = hash.toLowerCase();
  return (
    lower.includes('access_token=') ||
    lower.includes('refresh_token=') ||
    lower.includes('type=recovery') ||
    lower.includes('error_description=')
  );
}

export function createDefaultDashboardNav(): PersistedDashboardNav {
  return {
    activeTab: 'home',
    rechargeOpen: false,
    withdrawOpen: false,
    shareOpen: false,
    selectedPlanId: null,
    announcementModalOpen: false,
    selectedAnnouncementId: null,
    supportChannel: null,
    myBillTab: null,
    profileSheet: null,
  };
}

function sanitizeNav(
  raw: Partial<PersistedDashboardNav> | null | undefined,
  isAdmin: boolean
): PersistedDashboardNav {
  const base = createDefaultDashboardNav();
  if (!raw || typeof raw !== 'object') return base;

  const activeTab = VALID_TABS.includes(raw.activeTab as DashboardTab)
    ? (raw.activeTab as DashboardTab)
    : 'home';

  let profileSheet: ProfileSheet = VALID_SHEETS.includes(
    raw.profileSheet as Exclude<ProfileSheet, null>
  )
    ? (raw.profileSheet as ProfileSheet)
    : null;
  if (profileSheet === 'admin' && !isAdmin) {
    profileSheet = null;
  }

  const myBillTab = VALID_BILL_TABS.includes(raw.myBillTab as BillSubTab)
    ? (raw.myBillTab as BillSubTab)
    : null;

  const supportChannel =
    raw.supportChannel === 'telegram' || raw.supportChannel === 'whatsapp'
      ? raw.supportChannel
      : null;

  return {
    activeTab,
    rechargeOpen: Boolean(raw.rechargeOpen),
    withdrawOpen: Boolean(raw.withdrawOpen),
    shareOpen: Boolean(raw.shareOpen),
    selectedPlanId: typeof raw.selectedPlanId === 'string' && raw.selectedPlanId ? raw.selectedPlanId : null,
    announcementModalOpen: Boolean(raw.announcementModalOpen),
    selectedAnnouncementId:
      typeof raw.selectedAnnouncementId === 'string' && raw.selectedAnnouncementId
        ? raw.selectedAnnouncementId
        : null,
    supportChannel,
    myBillTab,
    profileSheet,
  };
}

function parseHashNav(hash: string): Partial<PersistedDashboardNav> | null {
  if (!hash || hash.length <= 1 || isSupabaseAuthHash(hash)) return null;
  const trimmed = hash.startsWith('#') ? hash.slice(1) : hash;
  if (!trimmed.startsWith('view=')) return null;
  const params = new URLSearchParams(trimmed);
  if (params.get('view') !== '1') return null;

  return {
    activeTab: (params.get('tab') as DashboardTab) || 'home',
    rechargeOpen: params.get('sub') === 'recharge',
    withdrawOpen: params.get('sub') === 'withdraw',
    shareOpen: params.get('sub') === 'share',
    selectedPlanId: params.get('sub') === 'invest' ? params.get('plan') : null,
    announcementModalOpen: params.get('sub') === 'notice',
    selectedAnnouncementId: params.get('sub') === 'notice' ? params.get('nid') : null,
    supportChannel:
      params.get('sub') === 'support'
        ? ((params.get('ch') as 'telegram' | 'whatsapp' | null) ?? null)
        : null,
    myBillTab:
      params.get('sub') === 'bill' ? ((params.get('bt') as BillSubTab | null) ?? 'withdrawals') : null,
    profileSheet: (params.get('sheet') as ProfileSheet) || null,
  };
}

function serializeHashNav(nav: PersistedDashboardNav): string {
  const params = new URLSearchParams();
  params.set('view', '1');
  params.set('tab', nav.activeTab);

  if (nav.rechargeOpen) {
    params.set('sub', 'recharge');
  } else if (nav.withdrawOpen) {
    params.set('sub', 'withdraw');
  } else if (nav.selectedPlanId) {
    params.set('sub', 'invest');
    params.set('plan', nav.selectedPlanId);
  } else if (nav.shareOpen) {
    params.set('sub', 'share');
  } else if (nav.announcementModalOpen) {
    params.set('sub', 'notice');
    if (nav.selectedAnnouncementId) params.set('nid', nav.selectedAnnouncementId);
  } else if (nav.supportChannel) {
    params.set('sub', 'support');
    params.set('ch', nav.supportChannel);
  } else if (nav.myBillTab) {
    params.set('sub', 'bill');
    params.set('bt', nav.myBillTab);
  }

  if (nav.activeTab === 'user' && nav.profileSheet) {
    params.set('sheet', nav.profileSheet);
  }

  return `#${params.toString()}`;
}

export function loadPersistedDashboardNav(
  userId: string,
  isAdmin: boolean
): PersistedDashboardNav {
  if (typeof window === 'undefined') return createDefaultDashboardNav();

  const fromHash = parseHashNav(window.location.hash);
  if (fromHash) {
    return sanitizeNav(fromHash, isAdmin);
  }

  try {
    const raw = sessionStorage.getItem(getNavStorageKey(userId));
    if (raw) {
      return sanitizeNav(JSON.parse(raw) as Partial<PersistedDashboardNav>, isAdmin);
    }
  } catch {
    // Ignore storage read errors
  }

  return createDefaultDashboardNav();
}

export function savePersistedDashboardNav(userId: string, nav: PersistedDashboardNav): void {
  if (typeof window === 'undefined') return;

  try {
    sessionStorage.setItem(getNavStorageKey(userId), JSON.stringify(nav));
  } catch {
    // Ignore storage write errors
  }

  if (!isSupabaseAuthHash(window.location.hash)) {
    const nextHash = serializeHashNav(nav);
    if (window.location.hash !== nextHash) {
      try {
        window.history.replaceState(
          null,
          '',
          `${window.location.pathname}${window.location.search}${nextHash}`
        );
      } catch {
        // Ignore history API restrictions
      }
    }
  }
}

export function clearPersistedDashboardNav(userId?: string): void {
  if (typeof window === 'undefined') return;

  if (userId) {
    try {
      sessionStorage.removeItem(getNavStorageKey(userId));
    } catch {
      // Ignore storage errors
    }
  }

  if (window.location.hash && !isSupabaseAuthHash(window.location.hash)) {
    try {
      window.history.replaceState(
        null,
        '',
        `${window.location.pathname}${window.location.search}`
      );
    } catch {
      // Ignore history errors
    }
  }
}
