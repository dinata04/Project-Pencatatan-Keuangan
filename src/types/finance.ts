export type UserRole = 'Admin' | 'Member';
export type FamilyStatus = 'Kepala Keluarga' | 'Istri' | 'Anak';

export type PocketTheme = 'mint' | 'lavender' | 'sky' | 'gold';

export type PocketIconName = 'shield' | 'grad' | 'plane' | 'home' | 'wallet' | 'savings';

export type GoldBrand = 'Antam' | 'UBS' | 'Galeri24';

export type TransactionType = 'income' | 'expense';
export type LedgerTransactionType = 'income' | 'expense' | 'transfer_in' | 'transfer_out';

export type ToastType = 'success' | 'error' | 'info';

export interface User {
  id: string;
  name: string;
  email: string;
  password: string;
  role: UserRole;
  familyStatus: FamilyStatus;
  active: boolean;
  initials: string;
  lastLogin: string;
}

export interface Pocket {
  id: string;
  name: string;
  desc: string;
  balance: number;
  target: number;
  theme: PocketTheme;
  icon: PocketIconName;
}

export interface GoldAsset {
  id: string;
  brand: GoldBrand;
  grams: number;
  pieces: number;
  buyDate: string;
  buyPrice: number;
  note: string;
}

export interface Transaction {
  id: string;
  type: LedgerTransactionType;
  amount: number;
  pocketId: string;
  pocketName?: string;
  category: string;
  date: string;
  note: string;
  userId: string;
  userName?: string;
  receiptName: string | null;
  receiptUrl: string | null;
  referenceId?: string | null;
}

export type GoldPrices = Record<GoldBrand, number>;

export interface AppState {
  currentUserId: string | null;
  goldLastUpdated: string;
  goldPrices: GoldPrices;
  users: User[];
  pockets: Pocket[];
  golds: GoldAsset[];
  transactions: Transaction[];
}

export interface TransactionFilters {
  startDate: string;
  endDate: string;
  type: 'all' | LedgerTransactionType;
  category: string;
  pocketId: string;
  userId: string;
  search: string;
}

export interface ReportFilters {
  month: string;
  pocketId: string;
  userId: string;
}

export interface ToastItem {
  id: string;
  message: string;
  type: ToastType;
}
