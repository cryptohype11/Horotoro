export type DashboardTab = 'home' | 'rent' | 'earnings' | 'dividend' | 'user';

export interface ContainerPlan {
  id: string;
  code: string;
  titleBn: string;
  subtitle: string;
  image: string;
  imagePosition?: string;
  unitPrice: number;
  dailyDividend: number;
  totalDividend: number;
  dailyRate: string;
  cycleDays: number;
}

export interface ActiveRental {
  id: string;
  planId: string;
  code: string;
  image: string;
  units: number;
  unitPrice: number;
  dailyDividend: number;
  cycleDays: number;
  daysClaimed: number;
  purchasedAt: string;
  lastClaimedAt: string | null;
}

export interface BillRecord {
  id: string;
  type: 'recharge' | 'invest' | 'dividend' | 'withdraw';
  title: string;
  subtitle: string;
  amount: number;
  createdAt: string;
}

export interface WithdrawalRecord {
  id: string;
  orderNumber: string;
  amount: number;
  auditStatus: 'successful' | 'pending' | 'rejected';
  accountStatus: 'deposit_successful' | 'processing' | 'rejected';
  method: string;
  accountNumber: string;
  accountHolder: string;
  submittedAt: string;
}

export interface DepositRecord {
  id: string;
  orderNumber: string;
  amount: number;
  status: 'successful' | 'pending' | 'rejected';
  method: string;
  senderNumber?: string;
  trxId?: string;
  submittedAt: string;
}

export interface AnnouncementItem {
  id: string;
  title: string;
  date: string;
  summary: string;
  details: string;
}

export interface UserPortfolio {
  balance: number;
  totalEarned: number;
  activeRentals: ActiveRental[];
  bills: BillRecord[];
  withdrawals: WithdrawalRecord[];
  deposits: DepositRecord[];
}
