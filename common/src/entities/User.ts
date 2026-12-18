import { Identifiable } from './Identifiable.js';

export interface User extends Identifiable {
  email: string;
  name: string;
  locale: string;
  role: 'USER' | 'ADMIN';
  emailVerified: boolean;
  /** A confirmed authenticator app or at least one passkey. */
  secondFactorEnabled: boolean;
  locked: boolean;
  lastSeen: string | null;
  createdAt: string;
}

interface UserWithPassword extends User {
  password: string;
}

export type UserCreateData = Omit<
  UserWithPassword,
  | 'id'
  | 'emailVerified'
  | 'secondFactorEnabled'
  | 'lastSeen'
  | 'createdAt'
  | 'role'
  | 'locale'
  | 'locked'
> &
  Partial<Pick<UserWithPassword, 'role' | 'locale' | 'locked'>>;

export type UserUpdateData = Partial<
  Omit<UserWithPassword, 'id' | 'secondFactorEnabled' | 'createdAt'>
>;

export type UserStatus = 'active' | 'locked' | 'unverified';

export interface UserQuery {
  cursor?: string;
  limit?: number;
  sortBy?: keyof User;
  sortType?: 'asc' | 'desc';
  search?: string;
  name?: string;
  email?: string;
  role?: User['role'];
  status?: UserStatus;
}
