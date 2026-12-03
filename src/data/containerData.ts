import { AnnouncementItem, ContainerPlan } from '../types/dashboard';

export const EVERGREEN_CONTAINER_IMAGE =
  './assets/aistudio/Evergreen-Star-Cool-and-Sekstant2-1024x774_a05db7e5.jpg';

export const HERO_SLIDES = [
  {
    id: 'slide-1',
    image: './assets/aistudio/images__5__15b4cb5d.jpeg',
    position: 'center 52%',
    caption: 'এভারগ্রিন কন্টেইনার টার্মিনাল ও স্ট্যাকিং ইয়ার্ড',
  },
  {
    id: 'slide-2',
    image: './assets/aistudio/images__3__23334a68.jpeg',
    position: 'center 58%',
    caption: 'চট্টগ্রাম ও মোংলা বন্দর কন্টেইনার পরিবহন সেবা',
  },
  {
    id: 'slide-3',
    image: './assets/aistudio/images__4__865d39dc.jpeg',
    position: 'center 52%',
    caption: 'আন্তর্জাতিক কোল্ড-চেইন ও রিফার কার্গো ফ্লিট',
  },
];

export const ANNOUNCEMENTS: AnnouncementItem[] = [
  {
    id: 'ann-1',
    title: 'চট্টগ্রাম বন্দরে নতুন এভারগ্রিন কন্টেইনার লিজিং কার্যক্রম শুরু',
    date: '২ ডিসেম্বর ২০২৬',
    summary: 'আন্তর্জাতিক সামুদ্রিক বাণিজ্যে স্টার-কুল রিফার কন্টেইনার বহর সম্প্রসারণ।',
    details:
      'বাংলাদেশের আমদানি-রপ্তানি ও কোল্ড-চেইন পণ্য পরিবহন আরও গতিশীল করতে চট্টগ্রাম ও মোংলা বন্দরে এভারগ্রিন স্টার-কুল রিফার কন্টেইনারের নতুন বহর যুক্ত হয়েছে। এর ফলে কন্টেইনার ভাড়া ও দৈনিক লভ্যাংশ কার্যক্রম আরও স্থিতিশীল ও নির্ভরযোগ্য হয়েছে।',
  },
  {
    id: 'ann-2',
    title: 'এভারগ্রিন স্টার-কুল রিফার কন্টেইনার বহর',
    date: '২৮ নভেম্বর ২০২৬',
    summary: 'EMCU ও STAR-COOL মডেলের কন্টেইনার লিজিংয়ে নিয়মিত দৈনিক আয়।',
    details:
      'আধুনিক তাপমাত্রা-নিয়ন্ত্রিত স্টার-কুল কন্টেইনার ইউনিটগুলো বিশ্বব্যাপী শিপিং রুটে নিয়মিত পরিচালিত হচ্ছে। এভারগ্রিন ড্রাই কার্গো থেকে শুরু করে গ্লোবাল কোল্ড-চেইন ইউনিট পর্যন্ত যেকোনো কন্টেইনার ভাড়া নিয়ে প্রতিদিন লভ্যাংশ সংগ্রহ করতে পারবেন।',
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
    id: 'emcu-20ft',
    code: 'EMCU-20FT',
    titleBn: 'এভারগ্রিন ড্রাই কার্গো ইউনিট',
    subtitle: 'ইএমসিইউ স্ট্যান্ডার্ড ইউনিট',
    image: EVERGREEN_CONTAINER_IMAGE,
    imagePosition: '78% 72%',
    unitPrice: 600,
    dailyDividend: 48,
    totalDividend: 1296,
    dailyRate: '8%',
    cycleDays: 27,
  },
  {
    id: 'emcu-40ft',
    code: 'EMCU-40FT',
    titleBn: 'এভারগ্রিন হাই-ভলিউম কার্গো',
    subtitle: 'বৃহৎ আন্তর্জাতিক কার্গো',
    image: './assets/aistudio/images__5__15b4cb5d.jpeg',
    imagePosition: 'center 52%',
    unitPrice: 1500,
    dailyDividend: 125,
    totalDividend: 3750,
    dailyRate: '8.3%',
    cycleDays: 30,
  },
  {
    id: 'starcool-40hc',
    code: 'STAR-COOL-40HC',
    titleBn: 'স্টার-কুল রিফার কন্টেইনার',
    subtitle: 'তাপমাত্রা-নিয়ন্ত্রিত রিফার',
    image: './assets/aistudio/images__3__23334a68.jpeg',
    imagePosition: 'center 58%',
    unitPrice: 3200,
    dailyDividend: 280,
    totalDividend: 8960,
    dailyRate: '8.8%',
    cycleDays: 32,
  },
  {
    id: 'ever-reefer-45',
    code: 'EVER-REEFER-45',
    titleBn: 'গ্লোবাল কোল্ড-চেইন ইউনিট',
    subtitle: 'প্রিমিয়াম সামুদ্রিক ফ্লিট',
    image: './assets/aistudio/images__4__865d39dc.jpeg',
    imagePosition: 'center 52%',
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
