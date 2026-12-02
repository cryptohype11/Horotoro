export type AuthMode = 'login' | 'register';

export type Language = 'bn' | 'en';

export interface UserAccount {
  id: string;
  username: string;
  email: string;
  password: string;
  withdrawalPassword: string;
  createdAt: string;
}

export interface AuthFormErrors {
  username?: string;
  email?: string;
  password?: string;
  withdrawalPassword?: string;
  terms?: string;
  general?: string;
}
