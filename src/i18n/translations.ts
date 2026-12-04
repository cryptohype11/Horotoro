import { Language } from '../types/auth';

export interface TranslationBundle {
  brandName: string;
  heroTitle: string;
  heroSubtitle: string;
  heroPoint1Title: string;
  heroPoint1Desc: string;
  heroPoint2Title: string;
  heroPoint2Desc: string;
  heroPoint3Title: string;
  heroPoint3Desc: string;
  loginTitle: string;
  loginSubtitle: string;
  registerTitle: string;
  registerSubtitle: string;
  usernamePlaceholder: string;
  emailPlaceholder: string;
  passwordPlaceholder: string;
  withdrawalPasswordPlaceholder: string;
  rememberMe: string;
  forgotPassword: string;
  termsPrefix: string;
  termsLink: string;
  termsSuffix: string;
  loginButton: string;
  registerButton: string;
  submitting: string;
  noAccountPrompt: string;
  registerNowLink: string;
  haveAccountPrompt: string;
  loginNowLink: string;
  showPassword: string;
  hidePassword: string;
  passwordStrengthLabel: string;
  strengthWeak: string;
  strengthFair: string;
  strengthStrong: string;
  errors: {
    usernameRequired: string;
    usernameMin: string;
    usernameExists: string;
    emailRequired: string;
    emailInvalid: string;
    emailExists: string;
    passwordRequired: string;
    passwordMin: string;
    withdrawalRequired: string;
    withdrawalMin: string;
    withdrawalSame: string;
    termsRequired: string;
    invalidCredentials: string;
  };
  forgotModal: {
    title: string;
    subtitle: string;
    identifierPlaceholder: string;
    newPasswordPlaceholder: string;
    confirmPasswordPlaceholder: string;
    findAccountBtn: string;
    resetBtn: string;
    notFound: string;
    mismatch: string;
    successMessage: string;
    backToLogin: string;
    close: string;
  };
  termsModal: {
    title: string;
    subtitle: string;
    sections: Array<{ heading: string; body: string }>;
    acceptBtn: string;
    closeBtn: string;
  };
  dashboard: {
    welcomePrefix: string;
    subtitle: string;
    accountInfoTitle: string;
    usernameLabel: string;
    emailLabel: string;
    joinedLabel: string;
    withdrawalLabel: string;
    revealWithdrawal: string;
    hideWithdrawal: string;
    verifyPrompt: string;
    verifyPlaceholder: string;
    verifyBtn: string;
    verifyError: string;
    updateSecurityTitle: string;
    newWithdrawalPlaceholder: string;
    currentPasswordPlaceholder: string;
    saveChangesBtn: string;
    savedSuccess: string;
    logoutBtn: string;
  };
}

export const translations: Record<Language, TranslationBundle> = {
  bn: {
    brandName: 'Equinix',
    heroTitle: 'নিরাপদ ও নির্বিঘ্ন অ্যাকাউন্ট প্রবেশ',
    heroSubtitle:
      'দ্বি-স্তরীয় পাসওয়ার্ড ও উত্তোলন সুরক্ষার মাধ্যমে আপনার ব্যক্তিগত তথ্য এবং লেনদেন থাকুক সর্বদা নিরাপদ।',
    heroPoint1Title: 'দ্বি-স্তরীয় পাসওয়ার্ড সুরক্ষা',
    heroPoint1Desc: 'লগইন এবং উত্তোলনের জন্য পৃথক নিরাপত্তা স্তর।',
    heroPoint2Title: 'তাৎক্ষণিক পুনরুদ্ধার ব্যবস্থা',
    heroPoint2Desc: 'পাসওয়ার্ড ভুলে গেলে দ্রুত যাচাইকরণের মাধ্যমে পুনরায় সেট করুন।',
    heroPoint3Title: 'সম্পূর্ণ ব্যক্তিগত নিয়ন্ত্রণ',
    heroPoint3Desc: 'যেকোনো সময় আপনার নিরাপত্তা তথ্য হালনাগাদ করার সুবিধা।',
    loginTitle: 'লগইন',
    loginSubtitle: 'আপনার অ্যাকাউন্টে প্রবেশ করুন',
    registerTitle: 'নিবন্ধন',
    registerSubtitle: 'শুরু করতে আপনার অ্যাকাউন্ট তৈরি করুন',
    usernamePlaceholder: 'ইউজার নাম',
    emailPlaceholder: 'ইমেইল',
    passwordPlaceholder: 'পাসওয়ার্ড',
    withdrawalPasswordPlaceholder: 'উত্তোলন পাসওয়ার্ড (৬ ডিজিট)',
    rememberMe: 'আমাকে মনে রাখুন',
    forgotPassword: 'পাসওয়ার্ড ভুলে গেছেন?',
    termsPrefix: 'আমি সঠিক তথ্য প্রদান করেছি এবং সাইটের ',
    termsLink: 'নীতি ও শর্তাবলী',
    termsSuffix: ' মেনে চলতে সম্মত।',
    loginButton: 'লগইন',
    registerButton: 'নিবন্ধন করুন',
    submitting: 'অপেক্ষা করুন...',
    noAccountPrompt: 'অ্যাকাউন্ট নেই?',
    registerNowLink: 'নিবন্ধন করুন',
    haveAccountPrompt: 'ইতিমধ্যে অ্যাকাউন্ট আছে?',
    loginNowLink: 'লগইন করুন',
    showPassword: 'পাসওয়ার্ড দেখুন',
    hidePassword: 'পাসওয়ার্ড লুকান',
    passwordStrengthLabel: 'পাসওয়ার্ডের শক্তি',
    strengthWeak: 'দুর্বল',
    strengthFair: 'মধ্যম',
    strengthStrong: 'শক্তিশালী',
    errors: {
      usernameRequired: 'অনুগ্রহ করে ইউজার নাম লিখুন।',
      usernameMin: 'ইউজার নাম কমপক্ষে ৩ অক্ষরের হতে হবে।',
      usernameExists: 'এই ইউজার নামটি ইতিমধ্যে ব্যবহৃত হয়েছে।',
      emailRequired: 'অনুগ্রহ করে ইমেইল ঠিকানা লিখুন।',
      emailInvalid: 'সঠিক ইমেইল ঠিকানা প্রদান করুন।',
      emailExists: 'এই ইমেইল ঠিকানাটি ইতিমধ্যে নিবন্ধিত রয়েছে।',
      passwordRequired: 'অনুগ্রহ করে পাসওয়ার্ড লিখুন।',
      passwordMin: 'পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।',
      withdrawalRequired: 'অনুগ্রহ করে উত্তোলন পাসওয়ার্ড লিখুন।',
      withdrawalMin: 'উত্তোলন পাসওয়ার্ড অবশ্যই ৬ ডিজিটের (শুধু সংখ্যা) হতে হবে।',
      withdrawalSame: 'উত্তোলন পাসওয়ার্ড এবং লগইন পাসওয়ার্ড একই হবে না।',
      termsRequired: 'চালিয়ে যেতে নীতি ও শর্তাবলীতে সম্মতি দিন।',
      invalidCredentials: 'ইউজার নাম বা পাসওয়ার্ড সঠিক নয়। আগে নিবন্ধন করে না থাকলে নতুন অ্যাকাউন্ট তৈরি করুন।',
    },
    forgotModal: {
      title: 'পাসওয়ার্ড পুনরুদ্ধার',
      subtitle: 'আপনার নিবন্ধিত ইউজার নাম বা ইমেইল দিয়ে নতুন পাসওয়ার্ড সেট করুন।',
      identifierPlaceholder: 'ইউজার নাম বা ইমেইল',
      newPasswordPlaceholder: 'নতুন পাসওয়ার্ড (কমপক্ষে ৬ অক্ষর)',
      confirmPasswordPlaceholder: 'নতুন পাসওয়ার্ড নিশ্চিত করুন',
      findAccountBtn: 'অ্যাকাউন্ট খুঁজুন',
      resetBtn: 'পাসওয়ার্ড পরিবর্তন করুন',
      notFound: 'এই ইউজার নাম বা ইমেইলে কোনো অ্যাকাউন্ট পাওয়া যায়নি।',
      mismatch: 'দুটি পাসওয়ার্ড এক নয়। আবার চেষ্টা করুন।',
      successMessage: 'আপনার পাসওয়ার্ড সফলভাবে পরিবর্তন করা হয়েছে। এখন নতুন পাসওয়ার্ড দিয়ে লগইন করুন।',
      backToLogin: 'লগইনে ফিরে যান',
      close: 'বন্ধ করুন',
    },
    termsModal: {
      title: 'নীতি ও শর্তাবলী',
      subtitle: 'অ্যাকাউন্ট নিবন্ধন ও ব্যবহারের শর্তসমূহ',
      sections: [
        {
          heading: '১. সঠিক তথ্যের নিশ্চয়তা',
          body: 'নিবন্ধনের সময় প্রদত্ত ইউজার নাম ও ইমেইল সঠিক এবং আপনার নিজস্ব হতে হবে। ভুয়া বা অসম্পূর্ণ তথ্যের কারণে অ্যাকাউন্টের সেবা সীমিত হতে পারে।',
        },
        {
          heading: '২. পাসওয়ার্ড ও উত্তোলন পাসওয়ার্ডের সুরক্ষা',
          body: 'আপনার লগইন পাসওয়ার্ড এবং উত্তোলন পাসওয়ার্ড সম্পূর্ণ গোপন রাখুন। অতিরিক্ত নিরাপত্তার জন্য উভয় পাসওয়ার্ড ভিন্ন রাখা আবশ্যক এবং কখনোই অন্য কারো সাথে শেয়ার করবেন না।',
        },
        {
          heading: '৩. গোপনীয়তা ও ডেটা নিরাপত্তা',
          body: 'আপনার অ্যাকাউন্টের তথ্য কেবল এই ব্রাউজারে স্থানীয়ভাবে সংরক্ষিত থাকে এবং আপনার অনুমতি ব্যতীত কোনো তৃতীয় পক্ষের সাথে বিনিময় করা হয় না।',
        },
        {
          heading: '৪. দায়িত্বশীল ব্যবহার',
          body: 'অ্যাকাউন্টের যেকোনো কার্যক্রমের দায়ভার ব্যবহারকারীর ওপর বর্তাবে। সন্দেহজনক কিছু নজরে এলে অবিলম্বে পাসওয়ার্ড পরিবর্তন করুন।',
        },
      ],
      acceptBtn: 'আমি সম্মত আছি',
      closeBtn: 'বন্ধ করুন',
    },
    dashboard: {
      welcomePrefix: 'স্বাগতম,',
      subtitle: 'আপনার অ্যাকাউন্ট সফলভাবে সক্রিয় হয়েছে এবং সুরক্ষিত আছে।',
      accountInfoTitle: 'অ্যাকাউন্টের বিবরণ',
      usernameLabel: 'ইউজার নাম',
      emailLabel: 'ইমেইল ঠিকানা',
      joinedLabel: 'নিবন্ধনের তারিখ',
      withdrawalLabel: 'উত্তোলন পাসওয়ার্ড',
      revealWithdrawal: 'দেখুন',
      hideWithdrawal: 'লুকান',
      verifyPrompt: 'উত্তোলন পাসওয়ার্ড দেখতে লগইন পাসওয়ার্ড যাচাই করুন',
      verifyPlaceholder: 'বর্তমান লগইন পাসওয়ার্ড',
      verifyBtn: 'যাচাই করুন',
      verifyError: 'লগইন পাসওয়ার্ড সঠিক নয়।',
      updateSecurityTitle: 'উত্তোলন পাসওয়ার্ড হালনাগাদ',
      newWithdrawalPlaceholder: 'নতুন উত্তোলন পাসওয়ার্ড',
      currentPasswordPlaceholder: 'বর্তমান লগইন পাসওয়ার্ড',
      saveChangesBtn: 'হালনাগাদ করুন',
      savedSuccess: 'উত্তোলন পাসওয়ার্ড সফলভাবে হালনাগাদ হয়েছে।',
      logoutBtn: 'লগআউট',
    },
  },
  en: {
    brandName: 'Emerald Meadow',
    heroTitle: 'Calm, protected access to your account',
    heroSubtitle:
      'Dual-layer login and withdrawal password protection keeps your profile and financial credentials safeguarded.',
    heroPoint1Title: 'Dual-Layer Password Security',
    heroPoint1Desc: 'Separate sign-in and withdrawal passcodes for added safety.',
    heroPoint2Title: 'Instant Account Recovery',
    heroPoint2Desc: 'Reset forgotten credentials cleanly in moments.',
    heroPoint3Title: 'Full Credential Control',
    heroPoint3Desc: 'Review and update your withdrawal passcode anytime.',
    loginTitle: 'Login',
    loginSubtitle: 'Sign in to continue to your account',
    registerTitle: 'Register',
    registerSubtitle: 'Create your account to get started',
    usernamePlaceholder: 'Username',
    emailPlaceholder: 'Email address',
    passwordPlaceholder: 'Password',
    withdrawalPasswordPlaceholder: 'Withdrawal password',
    rememberMe: 'Remember me',
    forgotPassword: 'Forgot password?',
    termsPrefix: 'I confirm my details are accurate and agree to the ',
    termsLink: 'Terms & Conditions',
    termsSuffix: '.',
    loginButton: 'Login',
    registerButton: 'Register',
    submitting: 'Please wait...',
    noAccountPrompt: "Don't have an account?",
    registerNowLink: 'Register',
    haveAccountPrompt: 'Already have an account?',
    loginNowLink: 'Login',
    showPassword: 'Show password',
    hidePassword: 'Hide password',
    passwordStrengthLabel: 'Password strength',
    strengthWeak: 'Weak',
    strengthFair: 'Fair',
    strengthStrong: 'Strong',
    errors: {
      usernameRequired: 'Please enter your username.',
      usernameMin: 'Username must be at least 3 characters.',
      usernameExists: 'This username is already registered.',
      emailRequired: 'Please enter your email address.',
      emailInvalid: 'Please enter a valid email address.',
      emailExists: 'This email address is already registered.',
      passwordRequired: 'Please enter a password.',
      passwordMin: 'Password must be at least 6 characters.',
      withdrawalRequired: 'Please set a withdrawal password.',
      withdrawalMin: 'Withdrawal password must be at least 4 characters.',
      withdrawalSame: 'Use a withdrawal password different from your login password.',
      termsRequired: 'Please accept the Terms & Conditions to continue.',
      invalidCredentials: 'Incorrect username or password. Register first if you are new.',
    },
    forgotModal: {
      title: 'Reset Password',
      subtitle: 'Enter your registered username or email to set a new password.',
      identifierPlaceholder: 'Username or email',
      newPasswordPlaceholder: 'New password (min 6 characters)',
      confirmPasswordPlaceholder: 'Confirm new password',
      findAccountBtn: 'Find Account',
      resetBtn: 'Update Password',
      notFound: 'No account found with that username or email.',
      mismatch: 'Passwords do not match. Please try again.',
      successMessage: 'Your password has been updated. Sign in with your new password.',
      backToLogin: 'Back to Login',
      close: 'Close',
    },
    termsModal: {
      title: 'Terms & Conditions',
      subtitle: 'Account registration and security guidelines',
      sections: [
        {
          heading: '1. Accurate Information',
          body: 'You agree to provide truthful username and email details when creating your account so recovery and security notifications work reliably.',
        },
        {
          heading: '2. Dual Password Responsibility',
          body: 'Keep both your login password and withdrawal password confidential. Using distinct credentials prevents unauthorized withdrawals.',
        },
        {
          heading: '3. Local Privacy Protection',
          body: 'Account details created in this portal are stored locally in your browser session and are never transmitted to unauthorized third parties.',
        },
        {
          heading: '4. Account Safety',
          body: 'Update your credentials immediately if you suspect someone else has viewed your password.',
        },
      ],
      acceptBtn: 'I Agree',
      closeBtn: 'Close',
    },
    dashboard: {
      welcomePrefix: 'Welcome,',
      subtitle: 'Your account is active and protected with dual-layer credentials.',
      accountInfoTitle: 'Account Details',
      usernameLabel: 'Username',
      emailLabel: 'Email Address',
      joinedLabel: 'Registered On',
      withdrawalLabel: 'Withdrawal Password',
      revealWithdrawal: 'Reveal',
      hideWithdrawal: 'Hide',
      verifyPrompt: 'Enter your login password to view your withdrawal password',
      verifyPlaceholder: 'Current login password',
      verifyBtn: 'Verify',
      verifyError: 'Incorrect login password.',
      updateSecurityTitle: 'Update Withdrawal Password',
      newWithdrawalPlaceholder: 'New withdrawal password',
      currentPasswordPlaceholder: 'Current login password',
      saveChangesBtn: 'Save Changes',
      savedSuccess: 'Withdrawal password updated successfully.',
      logoutBtn: 'Log out',
    },
  },
};
