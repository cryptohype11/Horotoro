import { AnnouncementItem, ContainerPlan } from '../types/dashboard';

export const EVERGREEN_CONTAINER_IMAGE =
  './assets/aistudio/1796393136087_767accf4.webp';

export const HERO_SLIDES = [
  {
    id: 'slide-1',
    image: './assets/aistudio/1796393242041_e6a58b08.webp',
    position: 'center center',
    caption: 'ইকুইনিক্স হাই-সিকিউরিটি ডাটা সেন্টার ও সার্ভার করিডোর',
  },
  {
    id: 'slide-2',
    image: './assets/aistudio/1796393136087_767accf4.webp',
    position: 'center center',
    caption: 'ইন্ডাস্ট্রিয়াল লিকুইড ও এয়ার কুলিং সিস্টেম অবকাঠামো',
  },
  {
    id: 'slide-3',
    image: './assets/aistudio/1796393551583_3cfda06e.webp',
    position: 'center center',
    caption: 'আন্তর্জাতিক এক্সটেরিয়র ফ্যাসিলিটি ও ক্লাউড হোস্টিং হাব',
  },
];

export const ANNOUNCEMENTS: AnnouncementItem[] = [
  {
    id: 'ann-1',
    title: 'নতুন ইকুইনিক্স ফ্যাসিলিটি ও ক্লাউড সার্ভার রুম কার্যক্রম শুরু',
    date: '২ ডিসেম্বর ২০২৬',
    summary: 'উচ্চগতির ডাটা সেন্টার ও আধুনিক কুলিং সিস্টেম অবকাঠামো সম্প্রসারণ।',
    details:
      'আধুনিক ক্লাউড কম্পিউটিং ও এন্টারপ্রাইজ সার্ভার সেবা আরও গতিশীল করতে নতুন কুলিং সিস্টেম, সার্ভার রুম এবং ইকুইনিক্স ফ্যাসিলিটি ইউনিট যুক্ত হয়েছে। এর ফলে ফ্যাসিলিটি প্যাকেজ ও দৈনিক লভ্যাংশ কার্যক্রম আরও স্থিতিশীল ও নির্ভরযোগ্য হয়েছে।',
  },
  {
    id: 'ann-2',
    title: 'হাই-অ্যাপটাইম কুলিং সিস্টেম ও এক্সটেরিয়র ফ্যাসিলিটি ইউনিট',
    date: '২৮ নভেম্বর ২০২৬',
    summary: 'Cooling System ও Server Room প্যাকেজে নিয়মিত দৈনিক আয়।',
    details:
      'নিরবচ্ছিন্ন তাপমাত্রা-নিয়ন্ত্রিত কুলিং সিস্টেম এবং বিশ্বমানের সার্ভার র‍্যাকগুলো ২৪/৭ পরিচালিত হচ্ছে। Cooling System থেকে শুরু করে Exterior Facility পর্যন্ত যেকোনো প্যাকেজ নির্বাচন করে প্রতিদিন লভ্যাংশ সংগ্রহ করতে পারবেন।',
  },
  {
    id: 'ann-3',
    title: 'আমানত ও প্রত্যাহার রেকর্ড এবং নিরাপত্তা আপডেট',
    date: '২২ নভেম্বর ২০২৬',
    summary: 'উত্তোলন পাসওয়ার্ড যাচাইয়ের মাধ্যমে দ্রুত ও সুরক্ষিত লেনদেন সুবিধা।',
    details:
      'প্রতিটি তহবিল উত্তোলনের সময় আপনার নিবন্ধিত উত্তোলন পাসওয়ার্ড যাচাই করা হয় এবং আমার বিল পেজের প্রত্যাহার ও আমানত রেকর্ডে সম্পূর্ণ হিসাব সংরক্ষিত থাকে।',
  },
];

export const CONTAINER_PLANS: ContainerPlan[] = [
  {
    id: 'cooling-system',
    code: 'COOLING-SYS',
    titleBn: 'Cooling System',
    subtitle: 'ইন্ডাস্ট্রিয়াল ডাটা সেন্টার কুলিং ইউনিট',
    image: './assets/aistudio/1796393136087_767accf4.webp',
    imagePosition: 'center center',
    unitPrice: 600,
    dailyDividend: 48,
    totalDividend: 1296,
    dailyRate: '8%',
    cycleDays: 27,
  },
  {
    id: 'server-room',
    code: 'SERVER-ROOM',
    titleBn: 'Server Room',
    subtitle: 'হাই-স্পিড ক্লাউড সার্ভার ক্লাস্টার',
    image: './assets/aistudio/1796393199796_206cea78.webp',
    imagePosition: 'center center',
    unitPrice: 1500,
    dailyDividend: 125,
    totalDividend: 3750,
    dailyRate: '8.3%',
    cycleDays: 30,
  },
  {
    id: 'equinix-facility',
    code: 'EQUINIX-FACILITY',
    titleBn: 'Equinix Facility',
    subtitle: 'টিয়ার-৪ এন্টারপ্রাইজ সার্ভার ফ্যাসিলিটি',
    image: './assets/aistudio/1796393242041_e6a58b08.webp',
    imagePosition: 'center center',
    unitPrice: 3200,
    dailyDividend: 280,
    totalDividend: 8960,
    dailyRate: '8.8%',
    cycleDays: 32,
  },
  {
    id: 'exterior-facility',
    code: 'EXTERIOR-FACILITY',
    titleBn: 'Exterior Facility',
    subtitle: 'গ্লোবাল ডাটা সেন্টার কমপ্লেক্স',
    image: './assets/aistudio/1796393551583_3cfda06e.webp',
    imagePosition: 'center center',
    unitPrice: 6500,
    dailyDividend: 600,
    totalDividend: 21000,
    dailyRate: '9.2%',
    cycleDays: 35,
  },
];

export function formatTaka(amount: number): string {
  return `৳ ${amount.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatCompactTaka(amount: number): string {
  const isWhole = Number.isInteger(amount);
  return `৳ ${amount.toLocaleString('en-US', {
    minimumFractionDigits: isWhole ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}
