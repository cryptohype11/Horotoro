import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { UserAccount } from '../types/auth';
import type { ContainerPlan, UserPortfolio } from '../types/dashboard';

const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() ?? '';
const supabaseAnonKey =
  (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() ?? '';

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null;

export interface RemoteProfileExtras {
  points: number;
  bankCard: {
    provider: string;
    accountName: string;
    accountNumber: string;
    email?: string;
    boundAt?: string;
  } | null;
  spinsUsedToday: number;
  tier1SpinsUsed: number;
}

export interface RealTeamMember {
  id: string;
  date: string;
  lv: 1 | 2 | 3;
  active: boolean;
  recharged?: boolean;
  amount: number;
  fresh: boolean;
}

export interface PaymentSettings {
  bkashNumber: string;
  nagadNumber: string;
  rocketNumber: string;
  supportTelegram: string;
  supportWhatsapp: string;
}

export interface AdminDepositRequest {
  id: string;
  orderNumber: string;
  username: string;
  email: string;
  amount: number;
  method: string;
  senderNumber: string;
  trxId: string;
  status: 'pending' | 'successful' | 'rejected';
  createdAt: string;
}

export interface AdminWithdrawalRequest {
  id: string;
  orderNumber: string;
  username: string;
  email: string;
  amount: number;
  method: string;
  accountNumber: string;
  accountHolder: string;
  auditStatus: 'pending' | 'successful' | 'rejected';
  accountStatus: 'processing' | 'deposit_successful' | 'rejected';
  createdAt: string;
}

export interface AdminRewardClaimRequest {
  id: string;
  username: string;
  email: string;
  vipName: string;
  claimKind: 'cash' | 'salary';
  amount: number;
  tier1ActiveCount: number;
  status: 'pending' | 'approved' | 'rejected';
  createdAt: string;
}

export function deriveReferralCode(seed: string): string {
  let h1 = 0x811c9dc5;
  for (let i = 0; i < seed.length; i++) {
    h1 ^= seed.charCodeAt(i);
    h1 = Math.imul(h1, 0x01000193);
  }
  const suffix = (h1 >>> 0).toString(36).toUpperCase().padStart(6, '0').slice(0, 6);
  return `EG${suffix}`;
}

export function normalizeInviteCodeInput(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  const urlMatch = trimmed.match(/[?&](?:invite|ref)=([^&#\s]+)/i);
  if (urlMatch?.[1]) {
    try {
      return decodeURIComponent(urlMatch[1]).trim().toUpperCase();
    } catch {
      return urlMatch[1].trim().toUpperCase();
    }
  }
  return trimmed.toUpperCase();
}

const COMMON_TYPO_DOMAINS = new Set([
  'gamil.com',
  'gmial.com',
  'gnail.com',
  'gmai.com',
  'gmail.co',
  'gmail.con',
  'yaho.com',
  'yahooo.com',
  'outlok.com',
  'hotmal.com',
]);

export function isValidStrictComEmail(email: string): boolean {
  const trimmed = email.trim().toLowerCase();
  if (!/^[a-z0-9._%+-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)*\.com$/i.test(trimmed)) {
    return false;
  }
  const atIdx = trimmed.indexOf('@');
  if (atIdx <= 0) return false;
  const local = trimmed.slice(0, atIdx);
  const domain = trimmed.slice(atIdx + 1);
  if (local.startsWith('.') || local.endsWith('.') || local.includes('..')) {
    return false;
  }
  if (COMMON_TYPO_DOMAINS.has(domain)) {
    return false;
  }
  const hostPart = domain.slice(0, -4);
  if (!hostPart || hostPart.length < 2) {
    return false;
  }
  return true;
}

function mapSupabaseAuthError(message: string): string {
  const lower = message.toLowerCase();
  if (lower.includes('invalid login credentials')) {
    return 'ইউজার নাম বা পাসওয়ার্ড সঠিক নয়।';
  }
  if (lower.includes('email not confirmed')) {
    return 'আপনার ইমেইল এখনো যাচাই করা হয়নি। ইমেইলের ভেরিফিকেশন লিংকে ক্লিক করে আবার চেষ্টা করুন।';
  }
  if (lower.includes('user already registered') || lower.includes('already been registered')) {
    return 'এই ইমেইল ঠিকানাটি ইতিমধ্যে নিবন্ধিত রয়েছে।';
  }
  if (lower.includes('rate limit') || lower.includes('too many requests')) {
    return 'অতিরিক্ত চেষ্টার কারণে কিছুক্ষণ পর আবার চেষ্টা করুন।';
  }
  if (lower.includes('password should be at least')) {
    return 'পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।';
  }
  if (lower.includes('invalid email')) {
    return 'আপনার প্রদত্ত মেইল সঠিক নয়';
  }
  return 'সার্ভারের সাথে সংযোগ করতে সমস্যা হয়েছে। কিছুক্ষণ পর আবার চেষ্টা করুন।';
}

export async function resolveEmailForIdentifier(identifier: string): Promise<string | null> {
  const cleaned = identifier.trim();
  if (!cleaned) return null;
  if (cleaned.includes('@')) return cleaned.toLowerCase();
  if (!supabase) return null;

  const { data, error } = await supabase.rpc('get_email_by_username', {
    p_username: cleaned,
  });

  if (error || typeof data !== 'string' || !data.trim()) {
    return null;
  }
  return data.trim().toLowerCase();
}

export async function checkUsernameAvailable(username: string): Promise<boolean> {
  if (!supabase) return true;
  const { data, error } = await supabase.rpc('is_username_available', {
    p_username: username.trim(),
  });
  if (error) {
    return true;
  }
  return Boolean(data);
}

export async function checkEmailAvailable(email: string): Promise<boolean> {
  if (!supabase) return true;
  const { data, error } = await supabase.rpc('is_email_available', {
    p_email: email.trim().toLowerCase(),
  });
  if (error) {
    return true;
  }
  return Boolean(data);
}

export async function validateInviteCode(code: string): Promise<boolean> {
  const normalized = normalizeInviteCodeInput(code);
  if (!supabase || !normalized) return true;
  const { data, error } = await supabase.rpc('is_invite_code_valid', {
    p_code: normalized,
  });
  if (error) return true;
  return Boolean(data);
}

export async function fetchUserAccountFromSupabase(
  userId: string,
  fallbackMeta?: {
    username?: string;
    email?: string;
    withdrawalPassword?: string;
    inviteCode?: string;
    createdAt?: string;
  }
): Promise<UserAccount | null> {
  if (!supabase) return null;

  const cleanInvite = normalizeInviteCodeInput(fallbackMeta?.inviteCode ?? '');

  const { data, error } = await supabase
    .from('profiles')
    .select('id, username, email, withdrawal_password, referral_code, referred_by, is_admin, created_at')
    .eq('id', userId)
    .maybeSingle();

  if (!error && data) {
    const resolvedReferralCode = data.referral_code?.trim() || deriveReferralCode(data.id);
    if (!data.referral_code || !data.referral_code.trim()) {
      await supabase
        .from('profiles')
        .update({ referral_code: resolvedReferralCode, updated_at: new Date().toISOString() })
        .eq('id', data.id);
    }
    if (!data.referred_by && cleanInvite) {
      await supabase.rpc('apply_referral_on_signup', {
        p_invite_code: cleanInvite,
      });
    }
    return {
      id: data.id,
      username: data.username,
      email: data.email,
      password: '',
      withdrawalPassword: data.withdrawal_password,
      referralCode: resolvedReferralCode,
      isAdmin: Boolean(data.is_admin),
      createdAt: data.created_at,
    };
  }

  const { data: syncData, error: syncError } = await supabase.rpc('sync_my_profile', {
    p_username: fallbackMeta?.username || null,
    p_email: fallbackMeta?.email || null,
    p_withdrawal_password: fallbackMeta?.withdrawalPassword || null,
    p_invite_code: cleanInvite || null,
  });

  if (!syncError && syncData && typeof syncData === 'object') {
    const res = syncData as {
      ok?: boolean;
      profile?: {
        id: string;
        username: string;
        email: string;
        withdrawalPassword: string;
        referralCode: string;
        isAdmin?: boolean;
        createdAt: string;
      };
    };
    if (res.ok && res.profile) {
      return {
        id: res.profile.id,
        username: res.profile.username,
        email: res.profile.email,
        password: '',
        withdrawalPassword: res.profile.withdrawalPassword,
        referralCode: res.profile.referralCode || deriveReferralCode(res.profile.id),
        isAdmin: Boolean(res.profile.isAdmin),
        createdAt: res.profile.createdAt,
      };
    }
  }

  if (fallbackMeta?.email) {
    const derivedReferral = deriveReferralCode(userId);
    const derivedUsername = fallbackMeta.username || fallbackMeta.email.split('@')[0];
    const derivedWp = fallbackMeta.withdrawalPassword || '';

    if (derivedWp && /^\d{6}$/.test(derivedWp)) {
      const { error: upsertErr } = await supabase.from('profiles').upsert(
        {
          id: userId,
          username: derivedUsername,
          email: fallbackMeta.email,
          withdrawal_password: derivedWp,
          referral_code: derivedReferral,
        },
        { onConflict: 'id', ignoreDuplicates: true }
      );

      if (!upsertErr && cleanInvite) {
        await supabase.rpc('apply_referral_on_signup', {
          p_invite_code: cleanInvite,
        });
      }

      const { data: rechecked } = await supabase
        .from('profiles')
        .select('id, username, email, withdrawal_password, referral_code, is_admin, created_at')
        .eq('id', userId)
        .maybeSingle();

      if (rechecked) {
        return {
          id: rechecked.id,
          username: rechecked.username,
          email: rechecked.email,
          password: '',
          withdrawalPassword: rechecked.withdrawal_password,
          referralCode: rechecked.referral_code || derivedReferral,
          isAdmin: Boolean(rechecked.is_admin),
          createdAt: rechecked.created_at,
        };
      }
    }
  }

  return null;
}

export async function signUpWithSupabase(params: {
  username: string;
  email: string;
  password: string;
  withdrawalPassword: string;
  inviteCode?: string;
}): Promise<{
  account?: UserAccount;
  needsEmailConfirmation?: boolean;
  errorField?: 'username' | 'email' | 'inviteCode' | 'general';
  errorMessage?: string;
}> {
  if (!supabase) {
    return { errorField: 'general', errorMessage: 'সার্ভার সংযোগ পাওয়া যায়নি।' };
  }

  const trimmedUsername = params.username.trim();
  const trimmedEmail = params.email.trim().toLowerCase();
  const trimmedInvite = normalizeInviteCodeInput(params.inviteCode ?? '');

  if (!isValidStrictComEmail(trimmedEmail)) {
    return {
      errorField: 'email',
      errorMessage: 'আপনার প্রদত্ত মেইল সঠিক নয়',
    };
  }

  const [usernameAvailable, emailAvailable, validInvite] = await Promise.all([
    checkUsernameAvailable(trimmedUsername),
    checkEmailAvailable(trimmedEmail),
    trimmedInvite ? validateInviteCode(trimmedInvite) : Promise.resolve(true),
  ]);

  if (!usernameAvailable) {
    return {
      errorField: 'username',
      errorMessage: 'এই ইউজার নামটি ইতিমধ্যে ব্যবহৃত হয়েছে।',
    };
  }

  if (!emailAvailable) {
    return {
      errorField: 'email',
      errorMessage: 'এই ইমেইল ঠিকানাটি ইতিমধ্যে নিবন্ধিত রয়েছে।',
    };
  }

  if (trimmedInvite && !validInvite) {
    return {
      errorField: 'inviteCode',
      errorMessage: 'প্রদত্ত আমন্ত্রণ কোডটি সঠিক নয়।',
    };
  }

  const { data, error } = await supabase.auth.signUp({
    email: trimmedEmail,
    password: params.password,
    options: {
      data: {
        username: trimmedUsername,
        withdrawal_password: params.withdrawalPassword,
        invite_code: trimmedInvite || undefined,
      },
    },
  });

  if (error) {
    const msg = mapSupabaseAuthError(error.message);
    return {
      errorField: error.message.toLowerCase().includes('email') ? 'email' : 'general',
      errorMessage: msg,
    };
  }

  const user = data.user;
  if (!user) {
    return { errorField: 'general', errorMessage: 'নিবন্ধন সম্পন্ন করা যায়নি।' };
  }

  // Supabase returns a user with an empty identities array when email confirmation is on and the email already exists
  if (Array.isArray(user.identities) && user.identities.length === 0) {
    return {
      errorField: 'email',
      errorMessage: 'এই ইমেইল ঠিকানাটি ইতিমধ্যে নিবন্ধিত রয়েছে।',
    };
  }

  if (!data.session) {
    return {
      needsEmailConfirmation: true,
    };
  }

  const generatedReferral = deriveReferralCode(user.id);

  // Use security-definer sync_my_profile first (avoids RLS races and links referral atomically)
  const { data: syncData, error: syncError } = await supabase.rpc('sync_my_profile', {
    p_username: trimmedUsername,
    p_email: trimmedEmail,
    p_withdrawal_password: params.withdrawalPassword,
    p_invite_code: trimmedInvite || null,
  });

  if (!syncError && syncData && typeof syncData === 'object') {
    const res = syncData as {
      ok?: boolean;
      field?: 'username' | 'email' | 'general';
      error?: string;
      profile?: {
        id: string;
        username: string;
        email: string;
        withdrawalPassword: string;
        referralCode: string;
        isAdmin?: boolean;
        createdAt: string;
      };
    };

    if (res.ok && res.profile) {
      return {
        account: {
          id: res.profile.id,
          username: res.profile.username,
          email: res.profile.email,
          password: '',
          withdrawalPassword: res.profile.withdrawalPassword,
          referralCode: res.profile.referralCode || generatedReferral,
          isAdmin: Boolean(res.profile.isAdmin),
          createdAt: res.profile.createdAt,
        },
      };
    }

    await supabase.auth.signOut().catch(() => {});
    return {
      errorField: res.field ?? 'general',
      errorMessage: res.error || 'প্রোফাইল সংরক্ষণ করা যায়নি। অনুগ্রহ করে আবার চেষ্টা করুন।',
    };
  }

  // Fallback path if sync_my_profile RPC is not yet deployed in Supabase
  const { data: existingProfile } = await supabase
    .from('profiles')
    .select('id, username, email, withdrawal_password, referral_code, referred_by, is_admin, created_at')
    .eq('id', user.id)
    .maybeSingle();

  if (existingProfile) {
    if (!existingProfile.referred_by && trimmedInvite) {
      await supabase.rpc('apply_referral_on_signup', {
        p_invite_code: trimmedInvite,
      });
    }
    return {
      account: {
        id: existingProfile.id,
        username: existingProfile.username,
        email: existingProfile.email,
        password: '',
        withdrawalPassword: existingProfile.withdrawal_password,
        referralCode: existingProfile.referral_code || generatedReferral,
        isAdmin: Boolean(existingProfile.is_admin),
        createdAt: existingProfile.created_at,
      },
    };
  }

  const { error: profileError } = await supabase.from('profiles').upsert(
    {
      id: user.id,
      username: trimmedUsername,
      email: trimmedEmail,
      withdrawal_password: params.withdrawalPassword,
      referral_code: generatedReferral,
    },
    { onConflict: 'id', ignoreDuplicates: true }
  );

  if (profileError) {
    await supabase.auth.signOut().catch(() => {});
    const errMsg = profileError.message.toLowerCase();
    if (errMsg.includes('email')) {
      return {
        errorField: 'email',
        errorMessage: 'এই ইমেইল ঠিকানাটি ইতিমধ্যে নিবন্ধিত রয়েছে।',
      };
    }
    if (errMsg.includes('username') || errMsg.includes('duplicate')) {
      return {
        errorField: 'username',
        errorMessage: 'এই ইউজার নামটি ইতিমধ্যে ব্যবহৃত হয়েছে।',
      };
    }
    return {
      errorField: 'general',
      errorMessage: 'প্রোফাইল সংরক্ষণ করা যায়নি। অনুগ্রহ করে আবার চেষ্টা করুন।',
    };
  }

  if (trimmedInvite) {
    await supabase.rpc('apply_referral_on_signup', {
      p_invite_code: trimmedInvite,
    });
  }

  return {
    account: {
      id: user.id,
      username: trimmedUsername,
      email: trimmedEmail,
      password: '',
      withdrawalPassword: params.withdrawalPassword,
      referralCode: generatedReferral,
      isAdmin: false,
      createdAt: user.created_at || new Date().toISOString(),
    },
  };
}

export async function signInWithSupabase(params: {
  identifier: string;
  password: string;
}): Promise<{ account?: UserAccount; errorMessage?: string }> {
  if (!supabase) {
    return { errorMessage: 'সার্ভার সংযোগ পাওয়া যায়নি।' };
  }

  const resolvedEmail = await resolveEmailForIdentifier(params.identifier);
  if (!resolvedEmail) {
    return { errorMessage: 'ইউজার নাম বা পাসওয়ার্ড সঠিক নয়।' };
  }

  const { data, error } = await supabase.auth.signInWithPassword({
    email: resolvedEmail,
    password: params.password,
  });

  if (error || !data.user) {
    return {
      errorMessage: error ? mapSupabaseAuthError(error.message) : 'লগইন সম্পন্ন হয়নি।',
    };
  }

  const meta = data.user.user_metadata as Record<string, string | undefined> | undefined;
  const account = await fetchUserAccountFromSupabase(data.user.id, {
    username: meta?.username,
    email: data.user.email ?? resolvedEmail,
    withdrawalPassword: meta?.withdrawal_password,
    inviteCode: meta?.invite_code,
    createdAt: data.user.created_at,
  });

  if (!account) {
    return { errorMessage: 'প্রোফাইল তথ্য লোড করা যায়নি।' };
  }

  return { account };
}

export async function verifyAndUpdateLoginPasswordInSupabase(params: {
  email: string;
  currentLoginPassword: string;
  newLoginPassword: string;
  withdrawalPassword?: string;
}): Promise<{ ok: boolean; error?: string }> {
  if (!supabase) return { ok: false, error: 'সার্ভার সংযোগ পাওয়া যায়নি।' };

  if (params.newLoginPassword.length < 6) {
    return { ok: false, error: 'নতুন লগইন পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।' };
  }
  if (params.newLoginPassword === params.currentLoginPassword) {
    return { ok: false, error: 'নতুন লগইন পাসওয়ার্ড বর্তমান পাসওয়ার্ড থেকে আলাদা হতে হবে।' };
  }
  if (
    params.withdrawalPassword &&
    params.newLoginPassword.trim() === params.withdrawalPassword.trim()
  ) {
    return { ok: false, error: 'লগইন পাসওয়ার্ড এবং উত্তোলন পাসওয়ার্ড একই হবে না।' };
  }

  const { error: verifyError } = await supabase.auth.signInWithPassword({
    email: params.email,
    password: params.currentLoginPassword,
  });

  if (verifyError) {
    return { ok: false, error: 'বর্তমান লগইন পাসওয়ার্ড সঠিক নয়।' };
  }

  const { error: updateError } = await supabase.auth.updateUser({
    password: params.newLoginPassword,
  });

  if (updateError) {
    return { ok: false, error: mapSupabaseAuthError(updateError.message) };
  }

  return { ok: true };
}

export async function sendPasswordResetViaSupabase(
  identifier: string
): Promise<{ ok: boolean; error?: string }> {
  if (!supabase) return { ok: false, error: 'সার্ভার সংযোগ পাওয়া যায়নি।' };

  const resolvedEmail = await resolveEmailForIdentifier(identifier);
  if (!resolvedEmail) {
    return { ok: false, error: 'এই ইউজার নাম বা ইমেইলে কোনো অ্যাকাউন্ট পাওয়া যায়নি।' };
  }

  const redirectTo =
    typeof window !== 'undefined' ? `${window.location.origin}${window.location.pathname}` : undefined;

  const { error } = await supabase.auth.resetPasswordForEmail(resolvedEmail, {
    redirectTo,
  });

  if (error) {
    return { ok: false, error: mapSupabaseAuthError(error.message) };
  }

  return { ok: true };
}

export async function sendBankEmailOtpInSupabase(
  email: string
): Promise<{ ok: boolean; error?: string }> {
  if (!supabase) return { ok: false, error: 'সার্ভার সংযোগ পাওয়া যায়নি।' };
  const cleaned = email.trim().toLowerCase();
  if (!isValidStrictComEmail(cleaned)) {
    return { ok: false, error: 'আপনার প্রদত্ত মেইল সঠিক নয়' };
  }
  const { error } = await supabase.auth.signInWithOtp({
    email: cleaned,
    options: {
      shouldCreateUser: false,
    },
  });

  if (error) {
    const lower = error.message.toLowerCase();
    if (lower.includes('rate limit') || lower.includes('too many') || lower.includes('60 seconds')) {
      return { ok: false, error: 'অনুগ্রহ করে ১ মিনিট পর আবার ওটিপি পাঠান।' };
    }
    if (lower.includes('signups not allowed')) {
      return { ok: false, error: 'এই ইমেইল ঠিকানার কোনো অ্যাকাউন্ট পাওয়া যায়নি।' };
    }
    return { ok: false, error: mapSupabaseAuthError(error.message) };
  }

  return { ok: true };
}

export async function verifyBankEmailOtpInSupabase(
  email: string,
  token: string
): Promise<{ ok: boolean; error?: string }> {
  if (!supabase) return { ok: false, error: 'সার্ভার সংযোগ পাওয়া যায়নি।' };
  const cleaned = email.trim().toLowerCase();
  if (!isValidStrictComEmail(cleaned)) {
    return { ok: false, error: 'আপনার প্রদত্ত মেইল সঠিক নয়' };
  }
  const cleanToken = token.trim();

  const { data, error } = await supabase.auth.verifyOtp({
    email: cleaned,
    token: cleanToken,
    type: 'email',
  });

  if (error || !data.user) {
    return { ok: false, error: 'ওটিপি কোডটি সঠিক নয় অথবা মেয়াদ শেষ হয়েছে।' };
  }

  return { ok: true };
}

function normalizePortfolioPayload(raw: Record<string, unknown>): UserPortfolio {
  return {
    balance: Number(raw.balance) || 0,
    totalEarned: Number(raw.totalEarned ?? raw.total_earned) || 0,
    activeRentals: Array.isArray(raw.activeRentals ?? raw.active_rentals)
      ? ((raw.activeRentals ?? raw.active_rentals) as UserPortfolio['activeRentals'])
      : [],
    bills: Array.isArray(raw.bills) ? (raw.bills as UserPortfolio['bills']) : [],
    withdrawals: Array.isArray(raw.withdrawals)
      ? (raw.withdrawals as UserPortfolio['withdrawals'])
      : [],
    deposits: Array.isArray(raw.deposits) ? (raw.deposits as UserPortfolio['deposits']) : [],
  };
}

export async function loadPortfolioFromSupabase(userId: string): Promise<UserPortfolio | null> {
  if (!supabase) return null;
  const { data, error } = await supabase
    .from('user_portfolios')
    .select('balance, total_earned, active_rentals, bills, withdrawals, deposits')
    .eq('user_id', userId)
    .maybeSingle();

  if (error || !data) return null;
  return normalizePortfolioPayload(data as unknown as Record<string, unknown>);
}

export async function ensureInitialPortfolioInSupabase(userId: string): Promise<void> {
  if (!supabase) return;
  await supabase.from('user_portfolios').insert({
    user_id: userId,
    balance: 0,
    total_earned: 0,
    active_rentals: [],
    bills: [],
    withdrawals: [],
    deposits: [],
  });
}

export async function submitDepositRequestInSupabase(params: {
  amount: number;
  method: string;
  senderNumber: string;
  trxId: string;
}): Promise<{ ok: boolean; error?: string; portfolio?: UserPortfolio }> {
  if (!supabase) return { ok: false, error: 'সার্ভার সংযোগ পাওয়া যায়নি।' };
  const { data, error } = await supabase.rpc('submit_deposit_request', {
    p_amount: params.amount,
    p_method: params.method,
    p_sender_number: params.senderNumber,
    p_trx_id: params.trxId,
  });

  if (error || !data) {
    return { ok: false, error: 'রিচার্জ অনুরোধ জমা দেওয়া যায়নি। আবার চেষ্টা করুন।' };
  }

  const res = data as { ok?: boolean; error?: string; portfolio?: Record<string, unknown> };
  if (!res.ok || !res.portfolio) {
    return { ok: false, error: res.error || 'রিচার্জ অনুরোধ ব্যর্থ হয়েছে।' };
  }

  return { ok: true, portfolio: normalizePortfolioPayload(res.portfolio) };
}

export async function submitWithdrawalRequestInSupabase(params: {
  amount: number;
  method: string;
  accountNumber: string;
  accountHolder: string;
  withdrawalPassword: string;
}): Promise<{ ok: boolean; error?: string; portfolio?: UserPortfolio }> {
  if (!supabase) return { ok: false, error: 'সার্ভার সংযোগ পাওয়া যায়নি।' };
  const { data, error } = await supabase.rpc('submit_withdrawal_request', {
    p_amount: params.amount,
    p_method: params.method,
    p_account_number: params.accountNumber,
    p_account_holder: params.accountHolder,
    p_withdrawal_password: params.withdrawalPassword,
  });

  if (error || !data) {
    return { ok: false, error: 'উত্তোলন অনুরোধ জমা দেওয়া যায়নি। আবার চেষ্টা করুন।' };
  }

  const res = data as { ok?: boolean; error?: string; portfolio?: Record<string, unknown> };
  if (!res.ok || !res.portfolio) {
    return { ok: false, error: res.error || 'উত্তোলন অনুরোধ ব্যর্থ হয়েছে।' };
  }

  return { ok: true, portfolio: normalizePortfolioPayload(res.portfolio) };
}

export async function investContainerPlanInSupabase(
  plan: ContainerPlan,
  units: number
): Promise<{ ok: boolean; error?: string; portfolio?: UserPortfolio }> {
  if (!supabase) return { ok: false, error: 'সার্ভার সংযোগ পাওয়া যায়নি।' };
  const { data, error } = await supabase.rpc('invest_container_plan', {
    p_plan_id: plan.id,
    p_code: plan.code,
    p_image: plan.image,
    p_units: units,
    p_unit_price: plan.unitPrice,
    p_daily_dividend: plan.dailyDividend,
    p_cycle_days: plan.cycleDays,
  });

  if (error || !data) {
    return { ok: false, error: 'বিনিয়োগ সম্পন্ন করা যায়নি। আবার চেষ্টা করুন।' };
  }

  const res = data as { ok?: boolean; error?: string; portfolio?: Record<string, unknown> };
  if (!res.ok || !res.portfolio) {
    return { ok: false, error: res.error || 'বিনিয়োগ ব্যর্থ হয়েছে।' };
  }

  return { ok: true, portfolio: normalizePortfolioPayload(res.portfolio) };
}

export async function collectDailyDividendInSupabase(
  rentalId: string
): Promise<{ ok: boolean; error?: string; payout?: number; portfolio?: UserPortfolio }> {
  if (!supabase) return { ok: false, error: 'সার্ভার সংযোগ পাওয়া যায়নি।' };
  const { data, error } = await supabase.rpc('collect_daily_dividend', {
    p_rental_id: rentalId,
  });

  if (error || !data) {
    return { ok: false, error: 'লভ্যাংশ সংগ্রহ করা যায়নি। আবার চেষ্টা করুন।' };
  }

  const res = data as {
    ok?: boolean;
    error?: string;
    payout?: number;
    portfolio?: Record<string, unknown>;
  };
  if (!res.ok || !res.portfolio) {
    return { ok: false, error: res.error || 'লভ্যাংশ সংগ্রহ করা যায়নি।' };
  }

  return {
    ok: true,
    payout: Number(res.payout) || 0,
    portfolio: normalizePortfolioPayload(res.portfolio),
  };
}

export async function convertPointsInSupabase(pointsToConvert: number): Promise<{
  ok: boolean;
  error?: string;
  taka?: number;
  points?: number;
  portfolio?: UserPortfolio;
}> {
  if (!supabase) return { ok: false, error: 'সার্ভার সংযোগ পাওয়া যায়নি।' };
  const { data, error } = await supabase.rpc('convert_points_to_taka', {
    p_points: pointsToConvert,
  });

  if (error || !data) {
    return { ok: false, error: 'পয়েন্ট কনভার্ট করা যায়নি।' };
  }

  const res = data as {
    ok?: boolean;
    error?: string;
    taka?: number;
    points?: number;
    portfolio?: Record<string, unknown>;
  };
  if (!res.ok || !res.portfolio) {
    return { ok: false, error: res.error || 'পয়েন্ট কনভার্ট করা যায়নি।' };
  }

  return {
    ok: true,
    taka: Number(res.taka) || 0,
    points: Number(res.points) || 0,
    portfolio: normalizePortfolioPayload(res.portfolio),
  };
}

export async function spinFortuneWheelInSupabase(): Promise<{
  ok: boolean;
  error?: string;
  prizeIndex?: number;
  label?: string;
  amount?: number;
  awardedPoints?: number;
  points?: number;
  spinsUsedToday?: number;
  tier1SpinsUsed?: number;
  portfolio?: UserPortfolio;
}> {
  if (!supabase) return { ok: false, error: 'সার্ভার সংযোগ পাওয়া যায়নি।' };
  const { data, error } = await supabase.rpc('spin_fortune_wheel');

  if (error || !data) {
    return { ok: false, error: 'স্পিন সম্পন্ন করা যায়নি।' };
  }

  const res = data as {
    ok?: boolean;
    error?: string;
    prizeIndex?: number;
    label?: string;
    amount?: number;
    awardedPoints?: number;
    points?: number;
    spinsUsedToday?: number;
    tier1SpinsUsed?: number;
    portfolio?: Record<string, unknown>;
  };

  if (!res.ok || !res.portfolio) {
    return { ok: false, error: res.error || 'স্পিন সম্পন্ন করা যায়নি।' };
  }

  return {
    ok: true,
    prizeIndex: Number(res.prizeIndex) || 0,
    label: res.label || '',
    amount: Number(res.amount) || 0,
    awardedPoints: Number(res.awardedPoints) || 0,
    points: Number(res.points) || 0,
    spinsUsedToday: Number(res.spinsUsedToday) || 0,
    tier1SpinsUsed: Number(res.tier1SpinsUsed) || 0,
    portfolio: normalizePortfolioPayload(res.portfolio),
  };
}

export async function loadExtrasFromSupabase(userId: string): Promise<RemoteProfileExtras | null> {
  if (!supabase) return null;
  const { data, error } = await supabase
    .from('user_extras')
    .select('points, bank_card, spins_used_today, tier1_spins_used')
    .eq('user_id', userId)
    .maybeSingle();

  if (error || !data) return null;

  return {
    points: typeof data.points === 'number' ? data.points : 0,
    bankCard: data.bank_card ?? null,
    spinsUsedToday: typeof data.spins_used_today === 'number' ? data.spins_used_today : 0,
    tier1SpinsUsed: typeof data.tier1_spins_used === 'number' ? data.tier1_spins_used : 0,
  };
}

export async function ensureInitialExtrasInSupabase(userId: string): Promise<void> {
  if (!supabase) return;
  await supabase.from('user_extras').insert({
    user_id: userId,
    points: 0,
    bank_card: null,
    spins_used_today: 0,
    tier1_spins_used: 0,
    team_claims: {},
  });
}

export async function saveBankCardToSupabase(
  userId: string,
  bankCard: RemoteProfileExtras['bankCard']
): Promise<boolean> {
  if (!supabase || !bankCard) return false;
  await ensureInitialExtrasInSupabase(userId);
  const { data: userData } = await supabase.auth.getUser();
  const registeredEmail = userData.user?.email?.trim() || bankCard.email;
  const lockedCard = {
    ...bankCard,
    email: registeredEmail,
  };
  const { error } = await supabase
    .from('user_extras')
    .update({
      bank_card: lockedCard,
      updated_at: new Date().toISOString(),
    })
    .eq('user_id', userId);
  return !error;
}

export async function loadTeamClaimsFromSupabase(
  userId: string
): Promise<Record<string, boolean> | null> {
  if (!supabase) return null;
  const { data, error } = await supabase
    .from('user_extras')
    .select('team_claims')
    .eq('user_id', userId)
    .maybeSingle();

  if (error || !data || !data.team_claims || typeof data.team_claims !== 'object') return null;
  return data.team_claims as Record<string, boolean>;
}

export async function saveTeamClaimsToSupabase(
  userId: string,
  claims: Record<string, boolean>
): Promise<void> {
  if (!supabase) return;
  await ensureInitialExtrasInSupabase(userId);
  await supabase
    .from('user_extras')
    .update({
      team_claims: claims,
      updated_at: new Date().toISOString(),
    })
    .eq('user_id', userId);
}

export async function fetchMyTeamFromSupabase(): Promise<{
  code: string;
  members: RealTeamMember[];
} | null> {
  if (!supabase) return null;
  const { data, error } = await supabase.rpc('get_my_team_data');
  if (error || !data) return null;
  const payload = data as { code?: string; members?: RealTeamMember[] };
  return {
    code: typeof payload.code === 'string' ? payload.code : '',
    members: Array.isArray(payload.members) ? payload.members : [],
  };
}

export async function loadPaymentSettingsFromSupabase(): Promise<PaymentSettings> {
  const empty: PaymentSettings = {
    bkashNumber: '',
    nagadNumber: '',
    rocketNumber: '',
    supportTelegram: '@Equinix_BD_Support',
    supportWhatsapp: '',
  };
  if (!supabase) return empty;

  const { data, error } = await supabase
    .from('payment_settings')
    .select('bkash_number, nagad_number, rocket_number, support_telegram, support_whatsapp')
    .eq('id', 1)
    .maybeSingle();

  if (error || !data) return empty;
  return {
    bkashNumber: data.bkash_number || '',
    nagadNumber: data.nagad_number || '',
    rocketNumber: data.rocket_number || '',
    supportTelegram: data.support_telegram || '@Equinix_BD_Support',
    supportWhatsapp: data.support_whatsapp || '',
  };
}

export async function sendSupportMessageToSupabase(
  userId: string,
  channel: 'telegram' | 'whatsapp',
  message: string
): Promise<boolean> {
  if (!supabase) return true;
  const { error } = await supabase.from('support_messages').insert({
    user_id: userId,
    channel,
    message: message.trim(),
  });
  return !error;
}

export async function submitTeamRewardClaimInSupabase(
  vipIndex: number,
  claimKind: 'cash' | 'salary'
): Promise<{ ok: boolean; error?: string }> {
  if (!supabase) return { ok: false, error: 'সার্ভার সংযোগ নেই।' };
  const { data, error } = await supabase.rpc('submit_team_reward_claim', {
    p_vip_index: vipIndex,
    p_claim_kind: claimKind,
  });
  if (error || !data) {
    return { ok: false, error: 'আবেদন জমা দেওয়া যায়নি। আবার চেষ্টা করুন।' };
  }
  const res = data as { ok?: boolean; error?: string };
  return { ok: Boolean(res.ok), error: res.error };
}

export async function adminListRequestsFromSupabase(): Promise<{
  ok: boolean;
  deposits: AdminDepositRequest[];
  withdrawals: AdminWithdrawalRequest[];
  rewards: AdminRewardClaimRequest[];
}> {
  if (!supabase) return { ok: false, deposits: [], withdrawals: [], rewards: [] };
  const { data, error } = await supabase.rpc('admin_list_requests');
  if (error || !data) return { ok: false, deposits: [], withdrawals: [], rewards: [] };
  const res = data as {
    ok?: boolean;
    deposits?: AdminDepositRequest[];
    withdrawals?: AdminWithdrawalRequest[];
    rewards?: AdminRewardClaimRequest[];
  };
  return {
    ok: Boolean(res.ok),
    deposits: Array.isArray(res.deposits) ? res.deposits : [],
    withdrawals: Array.isArray(res.withdrawals) ? res.withdrawals : [],
    rewards: Array.isArray(res.rewards) ? res.rewards : [],
  };
}

export async function adminDecideRewardClaimInSupabase(
  requestId: string,
  action: 'approve' | 'reject'
): Promise<{ ok: boolean; error?: string }> {
  if (!supabase) return { ok: false, error: 'সার্ভার সংযোগ নেই।' };
  const { data, error } = await supabase.rpc('admin_decide_reward_claim', {
    p_request_id: requestId,
    p_action: action,
  });
  if (error || !data) return { ok: false, error: 'অনুরোধ আপডেট করা যায়নি।' };
  const res = data as { ok?: boolean; error?: string };
  return { ok: Boolean(res.ok), error: res.error };
}

export async function adminDecideDepositInSupabase(
  requestId: string,
  action: 'approve' | 'reject'
): Promise<{ ok: boolean; error?: string }> {
  if (!supabase) return { ok: false, error: 'সার্ভার সংযোগ নেই।' };
  const { data, error } = await supabase.rpc('admin_decide_deposit', {
    p_request_id: requestId,
    p_action: action,
  });
  if (error || !data) return { ok: false, error: 'অনুরোধ আপডেট করা যায়নি।' };
  const res = data as { ok?: boolean; error?: string };
  return { ok: Boolean(res.ok), error: res.error };
}

export async function adminDecideWithdrawalInSupabase(
  requestId: string,
  action: 'approve' | 'reject'
): Promise<{ ok: boolean; error?: string }> {
  if (!supabase) return { ok: false, error: 'সার্ভার সংযোগ নেই।' };
  const { data, error } = await supabase.rpc('admin_decide_withdrawal', {
    p_request_id: requestId,
    p_action: action,
  });
  if (error || !data) return { ok: false, error: 'অনুরোধ আপডেট করা যায়নি।' };
  const res = data as { ok?: boolean; error?: string };
  return { ok: Boolean(res.ok), error: res.error };
}

export async function adminUpdatePaymentSettingsInSupabase(
  settings: PaymentSettings
): Promise<{ ok: boolean; error?: string }> {
  if (!supabase) return { ok: false, error: 'সার্ভার সংযোগ নেই।' };
  const { data, error } = await supabase.rpc('admin_update_payment_settings', {
    p_bkash: settings.bkashNumber,
    p_nagad: settings.nagadNumber,
    p_rocket: settings.rocketNumber,
    p_telegram: settings.supportTelegram,
    p_whatsapp: settings.supportWhatsapp,
  });
  if (error || !data) return { ok: false, error: 'সেটিংস সেভ করা যায়নি।' };
  const res = data as { ok?: boolean; error?: string };
  return { ok: Boolean(res.ok), error: res.error };
}
