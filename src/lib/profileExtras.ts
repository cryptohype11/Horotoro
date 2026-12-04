export interface BankCardInfo {
  provider: string;
  accountName: string;
  accountNumber: string;
  email?: string;
  boundAt?: string;
}

export interface ProfileExtras {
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
  | 'admin'
  | 'about'
  | 'download'
  | 'settings'
  | null;

export interface VipTier {
  name: string;
  goal: number;
  cash: number | null;
  salary: number | null;
  about?: string[];
}

export const VIP_TIERS: VipTier[] = [
  { name: 'VIP1', goal: 10, cash: 200, salary: 500 },
  { name: 'VIP2', goal: 25, cash: 300, salary: 1200 },
  { name: 'VIP3', goal: 50, cash: null, salary: null },
];

export const TEAM_ABOUT_LINES: string[] = [
  '# একসাথে এগিয়ে যাই, একসাথে সাফল্য অর্জন করি',
  'আমরা বিশ্বাস করি, একটি শক্তিশালী দলের ভিত্তি হলো পারস্পরিক সহযোগিতা, সম্মিলিত প্রচেষ্টা এবং অভিন্ন লক্ষ্য। প্রতিটি সদস্য এই যাত্রার একটি গুরুত্বপূর্ণ অংশ। আপনার সক্রিয় অংশগ্রহণ, দায়িত্বশীল ভূমিকা এবং ধারাবাহিক অবদানই আমাদের দলের সামগ্রিক শক্তি ও অগ্রগতিকে আরও গতিশীল করে তোলে।',
  '# আপনার দলের অগ্রগতির সঙ্গে বাড়বে আপনার অর্জনের সুযোগ।',
  'দলের সদস্যসংখ্যা ও নির্ধারিত কার্যক্রমের অগ্রগতির ভিত্তিতে বিভিন্ন পর্যায়ে বিশেষ পুরস্কার এবং মাসিক বেতন পাওয়ার সুযোগ রয়েছে। প্রতিটি নির্ধারিত লক্ষ্য অর্জনের ক্ষেত্রে এককালীন নগদ পুরস্কার প্রদান করা হবে। পাশাপাশি, যোগ্যতার শর্ত পূরণ করে নির্দিষ্ট পর্যায়ে পৌঁছালে নিয়মিত মাসিক বেতন পাওয়ার সুযোগ তৈরি হবে।',
  '# আপনার আমন্ত্রণ, আমাদের সম্মিলিত অগ্রগতি',
  'আপনার নিজস্ব রেফারেল কোড এবং QR কোড ব্যবহার করে বন্ধু, পরিচিতজন ও আগ্রহী ব্যক্তিদের আমাদের দলে আমন্ত্রণ জানান। নতুন সদস্যদের অংশগ্রহণের মাধ্যমে দলের নেটওয়ার্ক সম্প্রসারিত হবে এবং সম্মিলিতভাবে নির্ধারিত লক্ষ্য অর্জনের পথ আরও সহজ হবে।',
  'আমরা চাই, প্রত্যেক সদস্য নিজের সক্ষমতা অনুযায়ী এগিয়ে যাক, অন্যদের এগিয়ে যেতে সহযোগিতা করুক এবং একটি সুসংগঠিত ও সক্রিয় দল গড়ে তুলতে ভূমিকা রাখুক।',
  '> একটি দল, একটি লক্ষ্য, একটি সম্মিলিত যাত্রা।',
  'আসুন, একসাথে এগিয়ে যাই, লক্ষ্য অর্জন করি এবং নিজেদের সাফল্যের মাধ্যমে দলের পরিচয়কে আরও উজ্জ্বল করে তুলি।',
  '~ Together We Grow. Together We Achieve.',
];

export function getExtrasKey(userId: string) {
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
      return { points: 0, bankCard: null, spinsUsedToday: 0, tier1SpinsUsed: 0 };
    }

    const parsed = JSON.parse(raw) as Partial<ProfileExtras>;
    let bankCard = parsed.bankCard ?? null;
    const rawPoints = typeof parsed.points === 'number' ? parsed.points : 0;
    const spinsUsedToday = typeof parsed.spinsUsedToday === 'number' ? parsed.spinsUsedToday : 0;
    const tier1SpinsUsed = typeof parsed.tier1SpinsUsed === 'number' ? parsed.tier1SpinsUsed : 0;

    // Strip old 280 demo points if user hasn't actually spun the wheel
    const cleanPoints =
      rawPoints === 280 && spinsUsedToday === 0 && tier1SpinsUsed === 0 ? 0 : rawPoints;

    if (!resetDone) {
      bankCard = null;
      localStorage.setItem(
        getExtrasKey(userId),
        JSON.stringify({
          points: cleanPoints,
          bankCard: null,
          spinsUsedToday,
          tier1SpinsUsed,
        })
      );
      localStorage.setItem(getBankResetFlagKey(userId), 'done');
    }

    return {
      points: cleanPoints,
      bankCard,
      spinsUsedToday,
      tier1SpinsUsed,
    };
  } catch {
    return { points: 0, bankCard: null, spinsUsedToday: 0, tier1SpinsUsed: 0 };
  }
}
