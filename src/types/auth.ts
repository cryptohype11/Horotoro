export type AuthMode = 'login' | 'register';

export type Language = 'bn' | 'en';

export interface UserAccount {
  id: string;
  username: string;
  email: string;
  password: string;
  withdrawalPassword: string;
  referralCode?: string;
  isAdmin?: boolean;
  createdAt: string;
}

export interface AuthFormErrors {
  username?: string;
  email?: string;
  password?: string;
  withdrawalPassword?: string;
  inviteCode?: string;
  terms?: string;
  general?: string;
}
