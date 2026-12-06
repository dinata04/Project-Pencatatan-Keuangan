'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { getInitials } from '@/lib/format';
import { ApiClientError, apiRequest } from '@/services/apiClient';
import type {
  AppState,
  GoldAsset,
  GoldBrand,
  GoldPrices,
  LedgerTransactionType,
  Pocket,
  PocketIconName,
  PocketTheme,
  ToastItem,
  ToastType,
  Transaction,
  User,
} from '@/types/finance';

export interface SavePocketPayload {
  name: string;
  desc: string;
  balance?: number;
  target: number;
  theme: Pocket['theme'];
  icon: Pocket['icon'];
}

export interface SaveGoldPayload {
  brand: GoldBrand;
  grams: number;
  pieces: number;
  buyDate: string;
  buyPrice: number;
  note: string;
}

export interface SaveTransactionPayload {
  type: 'income' | 'expense';
  amount: number;
  pocketId: string;
  category: string;
  date: string;
  note: string;
  receiptName: string | null;
  receiptUrl: string | null;
}

export interface SaveUserPayload {
  name: string;
  email: string;
  password?: string;
  role: User['role'];
}

interface TransactionModalState {
  open: boolean;
  editId: string | null;
  defaultPocketId: string | null;
}

interface ApiUser {
  id: string;
  full_name: string;
  email: string;
  role: 'admin' | 'member';
  is_active: boolean;
  last_login_at: string | null;
}

interface ApiPocket {
  id: string;
  name: string;
  description: string | null;
  balance: number;
  target_amount: number | null;
  icon: string;
  color: string;
}

interface ApiGoldPrice {
  brand: string;
  buyback_price: number;
  fetched_at: string;
}

interface ApiGoldAsset {
  id: string;
  brand: string;
  weight_gram: number;
  quantity: number;
  purchase_date: string;
  purchase_price: number;
  serial_number: string | null;
}

interface ApiTransaction {
  id: string;
  pocket_id: string;
  pocket_name?: string;
  user_id: string;
  user_name?: string;
  type: LedgerTransactionType;
  category: string;
  amount: number;
  transaction_date: string;
  notes: string | null;
  receipt_url: string | null;
  receipt_name: string | null;
  reference_id?: string | null;
}

interface ApiBootstrap {
  user: ApiUser;
  pockets: ApiPocket[];
  gold_assets: ApiGoldAsset[];
  gold_prices: ApiGoldPrice[];
  gold_fetched_at: string | null;
  transactions: ApiTransaction[];
  users: ApiUser[];
}

interface ApiTransferResult {
  reference_id: string;
  transfer_out_id: string;
  transfer_in_id: string;
  from_pocket: ApiPocket;
  to_pocket: ApiPocket;
}

const EMPTY_STATE: AppState = {
  currentUserId: null,
  goldLastUpdated: 'Belum disinkronkan',
  goldPrices: { Antam: 0, UBS: 0, Galeri24: 0 },
  users: [],
  pockets: [],
  golds: [],
  transactions: [],
};

const VALID_THEMES = new Set<PocketTheme>(['mint', 'lavender', 'sky', 'gold']);
const VALID_ICONS = new Set<PocketIconName>(['shield', 'grad', 'plane', 'home', 'wallet', 'savings']);

function formatTimestampWIB(iso: string | null | undefined): string {
  if (!iso) return 'Belum disinkronkan';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return `${d.toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })} WIB`;
}

function mapApiUser(u: ApiUser): User {
  return {
    id: u.id,
    name: u.full_name,
    email: u.email,
    password: '',
    role: u.role === 'admin' ? 'Admin' : 'Member',
    active: u.is_active,
    initials: getInitials(u.full_name),
    lastLogin: u.last_login_at ? formatTimestampWIB(u.last_login_at) : 'Belum pernah',
  };
}

function mapApiPocket(p: ApiPocket): Pocket {
  const theme: PocketTheme = VALID_THEMES.has(p.color as PocketTheme)
    ? (p.color as PocketTheme)
    : 'mint';
  const icon: PocketIconName = VALID_ICONS.has(p.icon as PocketIconName)
    ? (p.icon as PocketIconName)
    : 'wallet';

  return {
    id: p.id,
    name: p.name,
    desc: p.description || '',
    balance: Number(p.balance) || 0,
    target: Number(p.target_amount) || 0,
    theme,
    icon,
  };
}

function mapApiGold(g: ApiGoldAsset): GoldAsset {
  const brand: GoldBrand =
    g.brand === 'Antam' || g.brand === 'UBS' || g.brand === 'Galeri24' ? g.brand : 'Antam';
  return {
    id: g.id,
    brand,
    grams: Number(g.weight_gram),
    pieces: Number(g.quantity),
    buyDate: g.purchase_date,
    buyPrice: Number(g.purchase_price) || 0,
    note: g.serial_number || '',
  };
}

function mapApiTransaction(t: ApiTransaction): Transaction {
  return {
    id: t.id,
    type: t.type,
    amount: Number(t.amount),
    pocketId: t.pocket_id,
    pocketName: t.pocket_name,
    category: t.category,
    date: t.transaction_date,
    note: t.notes || '',
    userId: t.user_id,
    userName: t.user_name,
    receiptName: t.receipt_name,
    receiptUrl: t.receipt_url,
    referenceId: t.reference_id ?? null,
  };
}

function mapGoldPricesList(list: ApiGoldPrice[]): GoldPrices {
  const prices: GoldPrices = { Antam: 0, UBS: 0, Galeri24: 0 };
  for (const p of list || []) {
    if (p.brand === 'Antam' || p.brand === 'UBS' || p.brand === 'Galeri24') {
      prices[p.brand] = Number(p.buyback_price);
    }
  }
  return prices;
}

interface AppContextValue {
  state: AppState;
  hydrated: boolean;
  currentUser: User | null;
  isAdmin: boolean;
  toasts: ToastItem[];
  showToast: (message: string, type?: ToastType) => void;
  refreshAllData: () => Promise<void>;

  // Auth
  login: (email: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  logout: () => Promise<void>;

  // Global modals
  txModal: TransactionModalState;
  openTransactionModal: (editId?: string | null, defaultPocketId?: string | null) => void;
  closeTransactionModal: () => void;
  moreModalOpen: boolean;
  setMoreModalOpen: (open: boolean) => void;
  resetModalOpen: boolean;
  setResetModalOpen: (open: boolean) => void;

  // Domain actions
  savePocket: (payload: SavePocketPayload, editId?: string | null) => Promise<boolean>;
  deletePocket: (pocketId: string) => Promise<boolean>;
  transferPocketBalance: (fromId: string, toId: string, amount: number) => Promise<boolean>;

  saveGold: (payload: SaveGoldPayload, editId?: string | null) => Promise<boolean>;
  deleteGold: (goldId: string) => Promise<boolean>;
  simulateLiveGoldPrices: () => Promise<void>;

  saveTransaction: (payload: SaveTransactionPayload, editId?: string | null) => Promise<boolean>;
  deleteTransaction: (txId: string) => Promise<boolean>;

  saveUser: (payload: SaveUserPayload, editId?: string | null) => Promise<boolean>;
  resetUserPassword: (userId: string, newPassword: string) => Promise<boolean>;
  toggleUserStatus: (userId: string) => Promise<boolean>;
  deleteUser: (userId: string) => Promise<boolean>;

  confirmResetDemo: () => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AppState>(EMPTY_STATE);
  const [hydrated, setHydrated] = useState(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [txModal, setTxModal] = useState<TransactionModalState>({
    open: false,
    editId: null,
    defaultPocketId: null,
  });
  const [moreModalOpen, setMoreModalOpen] = useState(false);
  const [resetModalOpen, setResetModalOpen] = useState(false);

  const showToast = useCallback((message: string, type: ToastType = 'success') => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev, { id, message, type }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 3400);
  }, []);

  const applyBootstrap = useCallback((data: ApiBootstrap) => {
    const activeUser = mapApiUser(data.user);
    const users = data.users.map(mapApiUser);
    const hasActiveUser = users.some((u) => u.id === activeUser.id);
    const finalUsers = hasActiveUser
      ? users.map((u) => (u.id === activeUser.id ? activeUser : u))
      : [activeUser, ...users];

    setState({
      currentUserId: activeUser.id,
      goldLastUpdated: formatTimestampWIB(data.gold_fetched_at),
      goldPrices: mapGoldPricesList(data.gold_prices),
      users: finalUsers,
      pockets: data.pockets.map(mapApiPocket),
      golds: data.gold_assets.map(mapApiGold),
      transactions: data.transactions.map(mapApiTransaction),
    });
  }, []);

  const refreshAllData = useCallback(async () => {
    const res = await apiRequest<ApiBootstrap>('/api/v1/bootstrap');
    applyBootstrap(res.data);
  }, [applyBootstrap]);

  // Single-request startup hydration (replaces /auth/me + 4 separate API calls)
  useEffect(() => {
    try {
      window.localStorage.removeItem('celengan_kita_state_v5');
    } catch {
      // Ignore storage restrictions
    }

    let active = true;
    (async () => {
      try {
        const res = await apiRequest<ApiBootstrap>('/api/v1/bootstrap');
        if (!active) return;
        applyBootstrap(res.data);
      } catch {
        if (!active) return;
        setState(EMPTY_STATE);
      } finally {
        if (active) setHydrated(true);
      }
    })();

    return () => {
      active = false;
    };
  }, [applyBootstrap]);

  const currentUser = useMemo(() => {
    const found = state.users.find((u) => u.id === state.currentUserId) || null;
    return found && found.active ? found : null;
  }, [state.users, state.currentUserId]);

  const isAdmin = currentUser?.role === 'Admin';

  const handleApiFailure = useCallback(
    (err: unknown, fallbackMessage: string) => {
      if (err instanceof ApiClientError) {
        showToast(err.message, 'error');
        if (err.status === 401 || err.errorCode === 'ACCOUNT_INACTIVE') {
          setState(EMPTY_STATE);
        }
        return;
      }
      showToast(fallbackMessage, 'error');
    },
    [showToast]
  );

  const login = useCallback(
    async (emailRaw: string, passwordRaw: string): Promise<{ ok: boolean; error?: string }> => {
      try {
        const res = await apiRequest<{ user: ApiUser; access_token: string }>(
          '/api/v1/auth/login',
          {
            method: 'POST',
            body: JSON.stringify({ email: emailRaw.trim(), password: passwordRaw }),
          },
          false
        );

        await refreshAllData();
        showToast(res.message || `Selamat datang di Celengan Kita, ${res.data.user.full_name}!`);
        return { ok: true };
      } catch (err) {
        const msg =
          err instanceof ApiClientError
            ? err.message
            : 'Gagal terhubung ke server. Periksa koneksi dan konfigurasi .env.local.';
        return { ok: false, error: msg };
      }
    },
    [refreshAllData, showToast]
  );

  const logout = useCallback(async () => {
    setState(EMPTY_STATE);
    showToast('Anda telah keluar dari Celengan Kita.', 'info');
    try {
      await apiRequest('/api/v1/auth/logout', { method: 'POST' }, false);
    } catch {
      // Ignore logout network error after clearing client session
    }
  }, [showToast]);

  const openTransactionModal = useCallback(
    (editId: string | null = null, defaultPocketId: string | null = null) => {
      if (state.pockets.length === 0) {
        showToast('Buat minimal 1 kantong tabungan terlebih dahulu.', 'error');
        return;
      }
      setTxModal({ open: true, editId, defaultPocketId });
    },
    [state.pockets.length, showToast]
  );

  const closeTransactionModal = useCallback(() => {
    setTxModal({ open: false, editId: null, defaultPocketId: null });
  }, []);

  // --- POCKETS (Direct State Patching & Optimistic Delete) ---
  const savePocket = useCallback(
    async (payload: SavePocketPayload, editId: string | null = null): Promise<boolean> => {
      try {
        if (editId) {
          const res = await apiRequest<ApiPocket>(`/api/v1/pockets/${editId}`, {
            method: 'PATCH',
            body: JSON.stringify({
              name: payload.name,
              description: payload.desc || null,
              target_amount: payload.target > 0 ? payload.target : null,
              icon: payload.icon,
              color: payload.theme,
            }),
          });
          const updated = mapApiPocket(res.data);
          setState((prev) => ({
            ...prev,
            pockets: prev.pockets.map((p) => (p.id === updated.id ? updated : p)),
          }));
          showToast(res.message);
        } else {
          const res = await apiRequest<ApiPocket>('/api/v1/pockets', {
            method: 'POST',
            body: JSON.stringify({
              name: payload.name,
              description: payload.desc || null,
              initial_balance: payload.balance ?? 0,
              target_amount: payload.target > 0 ? payload.target : null,
              icon: payload.icon,
              color: payload.theme,
            }),
          });
          const createdPocket = mapApiPocket(res.data);
          setState((prev) => ({
            ...prev,
            pockets: [...prev.pockets, createdPocket],
          }));
          showToast(res.message);
          // If initial balance created a "Saldo Awal" tx, sync it silently in background
          if ((payload.balance ?? 0) > 0) {
            void refreshAllData().catch(() => {});
          }
        }
        return true;
      } catch (err) {
        handleApiFailure(err, 'Gagal menyimpan kantong tabungan.');
        return false;
      }
    },
    [refreshAllData, showToast, handleApiFailure]
  );

  const deletePocket = useCallback(
    async (pocketId: string): Promise<boolean> => {
      const snapshot = state.pockets;
      setState((prev) => ({
        ...prev,
        pockets: prev.pockets.filter((p) => p.id !== pocketId),
      }));
      try {
        const res = await apiRequest(`/api/v1/pockets/${pocketId}`, { method: 'DELETE' });
        showToast(res.message);
        return true;
      } catch (err) {
        setState((prev) => ({ ...prev, pockets: snapshot }));
        handleApiFailure(err, 'Gagal menghapus kantong tabungan.');
        return false;
      }
    },
    [state.pockets, showToast, handleApiFailure]
  );

  const transferPocketBalance = useCallback(
    async (fromId: string, toId: string, amount: number): Promise<boolean> => {
      try {
        const today = new Date().toISOString().slice(0, 10);
        const res = await apiRequest<ApiTransferResult>(`/api/v1/pockets/${fromId}/transfer`, {
          method: 'POST',
          body: JSON.stringify({
            target_pocket_id: toId,
            amount,
            transaction_date: today,
          }),
        });
        const fromUpdated = mapApiPocket(res.data.from_pocket);
        const toUpdated = mapApiPocket(res.data.to_pocket);
        const authorId = currentUser?.id || state.currentUserId || '';
        const authorName = currentUser?.name || 'Admin';

        const txOut: Transaction = {
          id: res.data.transfer_out_id,
          type: 'transfer_out',
          amount,
          pocketId: fromUpdated.id,
          pocketName: fromUpdated.name,
          category: 'Pindah Saldo',
          date: today,
          note: `Pindah saldo ke ${toUpdated.name}`,
          userId: authorId,
          userName: authorName,
          receiptName: null,
          receiptUrl: null,
          referenceId: res.data.reference_id,
        };

        const txIn: Transaction = {
          id: res.data.transfer_in_id,
          type: 'transfer_in',
          amount,
          pocketId: toUpdated.id,
          pocketName: toUpdated.name,
          category: 'Pindah Saldo',
          date: today,
          note: `Terima saldo dari ${fromUpdated.name}`,
          userId: authorId,
          userName: authorName,
          receiptName: null,
          receiptUrl: null,
          referenceId: res.data.reference_id,
        };

        setState((prev) => ({
          ...prev,
          pockets: prev.pockets.map((p) => {
            if (p.id === fromUpdated.id) return fromUpdated;
            if (p.id === toUpdated.id) return toUpdated;
            return p;
          }),
          transactions: [txIn, txOut, ...prev.transactions],
        }));

        showToast(res.message);
        return true;
      } catch (err) {
        handleApiFailure(err, 'Gagal memindahkan saldo.');
        return false;
      }
    },
    [currentUser, state.currentUserId, showToast, handleApiFailure]
  );

  // --- GOLD (Direct State Patching & Optimistic Delete) ---
  const saveGold = useCallback(
    async (payload: SaveGoldPayload, editId: string | null = null): Promise<boolean> => {
      try {
        const body = JSON.stringify({
          brand: payload.brand,
          weight_gram: payload.grams,
          quantity: payload.pieces,
          purchase_date: payload.buyDate,
          purchase_price: payload.buyPrice > 0 ? payload.buyPrice : 0,
          serial_number: payload.note || null,
        });

        const res = editId
          ? await apiRequest<ApiGoldAsset>(`/api/v1/gold/assets/${editId}`, { method: 'PATCH', body })
          : await apiRequest<ApiGoldAsset>('/api/v1/gold/assets', { method: 'POST', body });

        const mapped = mapApiGold(res.data);
        setState((prev) => ({
          ...prev,
          golds: editId
            ? prev.golds.map((g) => (g.id === mapped.id ? mapped : g))
            : [mapped, ...prev.golds],
        }));
        showToast(res.message);
        return true;
      } catch (err) {
        handleApiFailure(err, 'Gagal menyimpan aset emas.');
        return false;
      }
    },
    [showToast, handleApiFailure]
  );

  const deleteGold = useCallback(
    async (goldId: string): Promise<boolean> => {
      const snapshot = state.golds;
      setState((prev) => ({
        ...prev,
        golds: prev.golds.filter((g) => g.id !== goldId),
      }));
      try {
        const res = await apiRequest(`/api/v1/gold/assets/${goldId}`, { method: 'DELETE' });
        showToast(res.message);
        return true;
      } catch (err) {
        setState((prev) => ({ ...prev, golds: snapshot }));
        handleApiFailure(err, 'Gagal menghapus aset emas.');
        return false;
      }
    },
    [state.golds, showToast, handleApiFailure]
  );

  const simulateLiveGoldPrices = useCallback(async () => {
    try {
      const res = await apiRequest<{
        prices: ApiGoldPrice[];
        fetched_at: string;
        price_source_status: string;
      }>('/api/v1/gold/prices/sync', { method: 'POST' });

      setState((prev) => ({
        ...prev,
        goldPrices: mapGoldPricesList(res.data.prices),
        goldLastUpdated: formatTimestampWIB(res.data.fetched_at),
      }));

      showToast(
        res.message,
        res.data.price_source_status === 'cached_fallback' ? 'info' : 'success'
      );
    } catch (err) {
      handleApiFailure(err, 'Gagal memperbarui harga emas.');
    }
  }, [showToast, handleApiFailure]);

  // --- TRANSACTIONS (Direct State Patching & Optimistic Delete) ---
  const saveTransaction = useCallback(
    async (payload: SaveTransactionPayload, editId: string | null = null): Promise<boolean> => {
      try {
        const existingTx = editId ? state.transactions.find((t) => t.id === editId) || null : null;
        const body = JSON.stringify({
          pocket_id: payload.pocketId,
          type: payload.type,
          category: payload.category,
          amount: payload.amount,
          transaction_date: payload.date,
          notes: payload.note,
          receipt_url: payload.receiptUrl,
          receipt_name: payload.receiptName,
          keep_receipt: true,
        });

        const res = editId
          ? await apiRequest<ApiTransaction>(`/api/v1/transactions/${editId}`, {
              method: 'PATCH',
              body,
            })
          : await apiRequest<ApiTransaction>('/api/v1/transactions', { method: 'POST', body });

        const mapped = mapApiTransaction(res.data);

        setState((prev) => {
          const pocket = prev.pockets.find((p) => p.id === mapped.pocketId);
          const author = prev.users.find((u) => u.id === mapped.userId);
          const enriched: Transaction = {
            ...mapped,
            pocketName: pocket?.name || mapped.pocketName,
            userName: author?.name || mapped.userName,
          };

          const pockets = prev.pockets.map((p) => {
            let bal = p.balance;
            if (existingTx && p.id === existingTx.pocketId) {
              bal += existingTx.type === 'income' ? -existingTx.amount : existingTx.amount;
            }
            if (p.id === enriched.pocketId) {
              bal += enriched.type === 'income' ? enriched.amount : -enriched.amount;
            }
            return bal !== p.balance ? { ...p, balance: bal } : p;
          });

          const transactions = editId
            ? prev.transactions.map((t) => (t.id === enriched.id ? enriched : t))
            : [enriched, ...prev.transactions];

          return { ...prev, pockets, transactions };
        });

        showToast(res.message);
        return true;
      } catch (err) {
        handleApiFailure(err, 'Gagal menyimpan mutasi.');
        return false;
      }
    },
    [state.transactions, showToast, handleApiFailure]
  );

  const deleteTransaction = useCallback(
    async (txId: string): Promise<boolean> => {
      const target = state.transactions.find((t) => t.id === txId);
      if (!target) return false;

      const prevPockets = state.pockets;
      const prevTransactions = state.transactions;

      // Optimistic removal + pocket balance revert
      setState((prev) => ({
        ...prev,
        transactions: prev.transactions.filter((t) => t.id !== txId),
        pockets: prev.pockets.map((p) =>
          p.id === target.pocketId
            ? {
                ...p,
                balance: p.balance + (target.type === 'income' ? -target.amount : target.amount),
              }
            : p
        ),
      }));

      try {
        const res = await apiRequest(`/api/v1/transactions/${txId}`, { method: 'DELETE' });
        showToast(res.message);
        return true;
      } catch (err) {
        setState((prev) => ({ ...prev, pockets: prevPockets, transactions: prevTransactions }));
        handleApiFailure(err, 'Gagal menghapus transaksi.');
        return false;
      }
    },
    [state.pockets, state.transactions, showToast, handleApiFailure]
  );

  // --- USERS (Direct State Patching & Optimistic Status/Delete) ---
  const saveUser = useCallback(
    async (payload: SaveUserPayload, editId: string | null = null): Promise<boolean> => {
      try {
        const role = payload.role === 'Admin' ? 'admin' : 'member';
        const res = editId
          ? await apiRequest<ApiUser>(`/api/v1/users/${editId}`, {
              method: 'PATCH',
              body: JSON.stringify({
                full_name: payload.name,
                email: payload.email,
                role,
              }),
            })
          : await apiRequest<ApiUser>('/api/v1/users', {
              method: 'POST',
              body: JSON.stringify({
                full_name: payload.name,
                email: payload.email,
                password: payload.password,
                role,
              }),
            });

        const mapped = mapApiUser(res.data);
        setState((prev) => ({
          ...prev,
          users: editId
            ? prev.users.map((u) => (u.id === mapped.id ? mapped : u))
            : [...prev.users, mapped],
        }));

        showToast(res.message);
        return true;
      } catch (err) {
        handleApiFailure(err, 'Gagal menyimpan data anggota.');
        return false;
      }
    },
    [showToast, handleApiFailure]
  );

  const resetUserPassword = useCallback(
    async (userId: string, newPassword: string): Promise<boolean> => {
      try {
        const res = await apiRequest(`/api/v1/users/${userId}/reset-password`, {
          method: 'POST',
          body: JSON.stringify({ new_password: newPassword }),
        });
        showToast(res.message);
        return true;
      } catch (err) {
        handleApiFailure(err, 'Gagal mereset kata sandi.');
        return false;
      }
    },
    [showToast, handleApiFailure]
  );

  const toggleUserStatus = useCallback(
    async (userId: string): Promise<boolean> => {
      const target = state.users.find((u) => u.id === userId);
      if (!target) return false;
      const nextActive = !target.active;

      // Optimistic status flip (0ms UI feedback)
      setState((prev) => ({
        ...prev,
        users: prev.users.map((u) => (u.id === userId ? { ...u, active: nextActive } : u)),
      }));

      try {
        const res = await apiRequest<ApiUser>(`/api/v1/users/${userId}`, {
          method: 'PATCH',
          body: JSON.stringify({ is_active: nextActive }),
        });
        showToast(
          res.message || `Status ${target.name} diubah menjadi ${nextActive ? 'Aktif' : 'Nonaktif'}.`
        );
        return true;
      } catch (err) {
        setState((prev) => ({
          ...prev,
          users: prev.users.map((u) => (u.id === userId ? { ...u, active: target.active } : u)),
        }));
        handleApiFailure(err, 'Gagal mengubah status anggota.');
        return false;
      }
    },
    [state.users, showToast, handleApiFailure]
  );

  const deleteUser = useCallback(
    async (userId: string): Promise<boolean> => {
      const snapshot = state.users;
      // Optimistic remove (0ms UI feedback)
      setState((prev) => ({
        ...prev,
        users: prev.users.filter((u) => u.id !== userId),
      }));

      try {
        const res = await apiRequest(`/api/v1/users/${userId}`, { method: 'DELETE' });
        showToast(res.message);
        return true;
      } catch (err) {
        setState((prev) => ({ ...prev, users: snapshot }));
        handleApiFailure(err, 'Gagal menghapus anggota.');
        return false;
      }
    },
    [state.users, showToast, handleApiFailure]
  );

  const confirmResetDemo = useCallback(async () => {
    try {
      const res = await apiRequest('/api/v1/demo/reset', { method: 'POST' });
      setResetModalOpen(false);
      await refreshAllData();
      showToast(res.message, 'info');
    } catch (err) {
      handleApiFailure(err, 'Gagal mereset data demo.');
    }
  }, [refreshAllData, showToast, handleApiFailure]);

  const value = useMemo<AppContextValue>(
    () => ({
      state,
      hydrated,
      currentUser,
      isAdmin,
      toasts,
      showToast,
      refreshAllData,
      login,
      logout,
      txModal,
      openTransactionModal,
      closeTransactionModal,
      moreModalOpen,
      setMoreModalOpen,
      resetModalOpen,
      setResetModalOpen,
      savePocket,
      deletePocket,
      transferPocketBalance,
      saveGold,
      deleteGold,
      simulateLiveGoldPrices,
      saveTransaction,
      deleteTransaction,
      saveUser,
      resetUserPassword,
      toggleUserStatus,
      deleteUser,
      confirmResetDemo,
    }),
    [
      state,
      hydrated,
      currentUser,
      isAdmin,
      toasts,
      showToast,
      refreshAllData,
      login,
      logout,
      txModal,
      openTransactionModal,
      closeTransactionModal,
      moreModalOpen,
      resetModalOpen,
      savePocket,
      deletePocket,
      transferPocketBalance,
      saveGold,
      deleteGold,
      simulateLiveGoldPrices,
      saveTransaction,
      deleteTransaction,
      saveUser,
      resetUserPassword,
      toggleUserStatus,
      deleteUser,
      confirmResetDemo,
    ]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useApp must be used within AppProvider');
  }
  return ctx;
}