import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { UserAccount } from '../types/auth';
import type { UserPortfolio } from '../types/dashboard';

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
    return 'সঠিক ইমেইল ঠিকানা প্রদান করুন।';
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
    // Allow auth flow to proceed if RPC hasn't been installed yet
    return true;
  }
  return Boolean(data);
}

export async function fetchUserAccountFromSupabase(
  userId: string,
  fallbackMeta?: { username?: string; email?: string; withdrawalPassword?: string; createdAt?: string }
): Promise<UserAccount | null> {
  if (!supabase) return null;

  const { data, error } = await supabase
    .from('profiles')
    .select('id, username, email, withdrawal_password, created_at')
    .eq('id', userId)
    .maybeSingle();

  if (!error && data) {
    return {
      id: data.id,
      username: data.username,
      email: data.email,
      password: '',
      withdrawalPassword: data.withdrawal_password,
      createdAt: data.created_at,
    };
  }

  // Fallback from user metadata if profiles table row isn't present yet
  if (fallbackMeta?.email) {
    const derivedAccount: UserAccount = {
      id: userId,
      username: fallbackMeta.username || fallbackMeta.email.split('@')[0],
      email: fallbackMeta.email,
      password: '',
      withdrawalPassword: fallbackMeta.withdrawalPassword || '',
      createdAt: fallbackMeta.createdAt || new Date().toISOString(),
    };

    if (derivedAccount.withdrawalPassword && /^\d{6}$/.test(derivedAccount.withdrawalPassword)) {
      await supabase.from('profiles').upsert(
        {
          id: userId,
          username: derivedAccount.username,
          email: derivedAccount.email,
          withdrawal_password: derivedAccount.withdrawalPassword,
        },
        { onConflict: 'id' }
      );
    }

    return derivedAccount;
  }

  return null;
}

export async function signUpWithSupabase(params: {
  username: string;
  email: string;
  password: string;
  withdrawalPassword: string;
}): Promise<{
  account?: UserAccount;
  needsEmailConfirmation?: boolean;
  errorField?: 'username' | 'email' | 'general';
  errorMessage?: string;
}> {
  if (!supabase) {
    return { errorField: 'general', errorMessage: 'সার্ভার সংযোগ পাওয়া যায়নি।' };
  }

  const trimmedUsername = params.username.trim();
  const trimmedEmail = params.email.trim().toLowerCase();

  const available = await checkUsernameAvailable(trimmedUsername);
  if (!available) {
    return {
      errorField: 'username',
      errorMessage: 'এই ইউজার নামটি ইতিমধ্যে ব্যবহৃত হয়েছে।',
    };
  }

  const { data, error } = await supabase.auth.signUp({
    email: trimmedEmail,
    password: params.password,
    options: {
      data: {
        username: trimmedUsername,
        withdrawal_password: params.withdrawalPassword,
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

  if (!data.session) {
    return {
      needsEmailConfirmation: true,
    };
  }

  const { error: profileError } = await supabase.from('profiles').upsert(
    {
      id: user.id,
      username: trimmedUsername,
      email: trimmedEmail,
      withdrawal_password: params.withdrawalPassword,
    },
    { onConflict: 'id' }
  );

  if (profileError && profileError.message.toLowerCase().includes('duplicate')) {
    return {
      errorField: 'username',
      errorMessage: 'এই ইউজার নামটি ইতিমধ্যে ব্যবহৃত হয়েছে।',
    };
  }

  return {
    account: {
      id: user.id,
      username: trimmedUsername,
      email: trimmedEmail,
      password: '',
      withdrawalPassword: params.withdrawalPassword,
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
    createdAt: data.user.created_at,
  });

  if (!account) {
    return { errorMessage: 'প্রোফাইল তথ্য লোড করা যায়নি।' };
  }

  return { account };
}

export async function verifyAndUpdateWithdrawalPasswordInSupabase(params: {
  userId: string;
  email: string;
  currentLoginPassword: string;
  newWithdrawalPassword: string;
}): Promise<{ ok: boolean; error?: string }> {
  if (!supabase) return { ok: false, error: 'সার্ভার সংযোগ পাওয়া যায়নি।' };

  const { error: verifyError } = await supabase.auth.signInWithPassword({
    email: params.email,
    password: params.currentLoginPassword,
  });

  if (verifyError) {
    return { ok: false, error: 'বর্তমান লগইন পাসওয়ার্ড সঠিক নয়।' };
  }

  const { error: updateError } = await supabase
    .from('profiles')
    .update({
      withdrawal_password: params.newWithdrawalPassword,
      updated_at: new Date().toISOString(),
    })
    .eq('id', params.userId);

  await supabase.auth.updateUser({
    data: { withdrawal_password: params.newWithdrawalPassword },
  });

  if (updateError) {
    return { ok: false, error: 'উত্তোলন পাসওয়ার্ড হালনাগাদ করা যায়নি।' };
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

export async function loadPortfolioFromSupabase(userId: string): Promise<UserPortfolio | null> {
  if (!supabase) return null;
  const { data, error } = await supabase
    .from('user_portfolios')
    .select('balance, total_earned, active_rentals, bills, withdrawals, deposits')
    .eq('user_id', userId)
    .maybeSingle();

  if (error || !data) return null;

  return {
    balance: Number(data.balance) || 0,
    totalEarned: Number(data.total_earned) || 0,
    activeRentals: Array.isArray(data.active_rentals) ? data.active_rentals : [],
    bills: Array.isArray(data.bills) ? data.bills : [],
    withdrawals: Array.isArray(data.withdrawals) ? data.withdrawals : [],
    deposits: Array.isArray(data.deposits) ? data.deposits : [],
  };
}

export async function savePortfolioToSupabase(
  userId: string,
  portfolio: UserPortfolio
): Promise<void> {
  if (!supabase) return;
  await supabase.from('user_portfolios').upsert(
    {
      user_id: userId,
      balance: portfolio.balance,
      total_earned: portfolio.totalEarned,
      active_rentals: portfolio.activeRentals,
      bills: portfolio.bills,
      withdrawals: portfolio.withdrawals,
      deposits: portfolio.deposits,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'user_id' }
  );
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
    points: typeof data.points === 'number' ? data.points : 280,
    bankCard: data.bank_card ?? null,
    spinsUsedToday: typeof data.spins_used_today === 'number' ? data.spins_used_today : 0,
    tier1SpinsUsed: typeof data.tier1_spins_used === 'number' ? data.tier1_spins_used : 0,
  };
}

export async function saveExtrasToSupabase(
  userId: string,
  extras: RemoteProfileExtras
): Promise<void> {
  if (!supabase) return;
  await supabase.from('user_extras').upsert(
    {
      user_id: userId,
      points: extras.points,
      bank_card: extras.bankCard,
      spins_used_today: extras.spinsUsedToday,
      tier1_spins_used: extras.tier1SpinsUsed,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'user_id' }
  );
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
  await supabase.from('user_extras').upsert(
    {
      user_id: userId,
      team_claims: claims,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'user_id' }
  );
}
