'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { getInitials } from '@/lib/format';
import { ApiClientError, apiRequest } from '@/services/apiClient';
import type {
  AppState,
  FamilyStatus,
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
  familyStatus: FamilyStatus;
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
  family_status?: string | null;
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
  initial_transaction?: ApiTransaction | null;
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
  const familyStatus: FamilyStatus =
    u.family_status === 'Istri' || u.family_status === 'Anak'
      ? u.family_status
      : 'Kepala Keluarga';
  return {
    id: u.id,
    name: u.full_name,
    email: u.email,
    password: '',
    role: u.role === 'admin' ? 'Admin' : 'Member',
    familyStatus,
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

export type AppTheme = 'light' | 'dark';

interface AppContextValue {
  state: AppState;
  hydrated: boolean;
  theme: AppTheme;
  toggleTheme: () => void;
  currentUser: User | null;
  isAdmin: boolean;
  toasts: ToastItem[];
  showToast: (message: string, type?: ToastType) => string;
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
  const [theme, setTheme] = useState<AppTheme>('light');
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [txModal, setTxModal] = useState<TransactionModalState>({
    open: false,
    editId: null,
    defaultPocketId: null,
  });
  const [moreModalOpen, setMoreModalOpen] = useState(false);
  const [resetModalOpen, setResetModalOpen] = useState(false);

  // Maps temporary optimistic IDs to their in-flight creation promise / resolved DB UUID
  const pendingIdsRef = useRef<Map<string, Promise<string>>>(new Map());
  const resolvedIdsRef = useRef<Map<string, string>>(new Map());
  const sessionEpochRef = useRef(0);
  const goldFetchedAtRef = useRef<string | null>(null);
  const goldSyncInFlightRef = useRef(false);

  const makeTempId = (prefix: string) =>
    `temp-${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

  const resolveRealId = useCallback(async (id: string): Promise<string> => {
    const mapped = resolvedIdsRef.current.get(id);
    if (mapped) return mapped;
    const pending = pendingIdsRef.current.get(id);
    if (pending) return pending;
    return id;
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => {
      const next: AppTheme = prev === 'dark' ? 'light' : 'dark';
      document.documentElement.dataset.theme = next;
      try {
        window.localStorage.setItem('celengan_kita_theme', next);
      } catch {
        // Ignore storage restrictions
      }
      return next;
    });
  }, []);

  useEffect(() => {
    const domTheme = document.documentElement.dataset.theme;
    if (domTheme === 'dark' || domTheme === 'light') {
      setTheme(domTheme);
      return;
    }
    try {
      const stored = window.localStorage.getItem('celengan_kita_theme');
      const initial: AppTheme =
        stored === 'dark' || stored === 'light'
          ? stored
          : window.matchMedia('(prefers-color-scheme: dark)').matches
            ? 'dark'
            : 'light';
      document.documentElement.dataset.theme = initial;
      setTheme(initial);
    } catch {
      // Ignore storage restrictions
    }
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const showToast = useCallback((message: string, type: ToastType = 'success'): string => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev.slice(-2), { id, message, type }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 3400);
    return id;
  }, []);

  const applyBootstrap = useCallback((data: ApiBootstrap) => {
    const activeUser = mapApiUser(data.user);
    const users = data.users.map(mapApiUser);
    const hasActiveUser = users.some((u) => u.id === activeUser.id);
    const finalUsers = hasActiveUser
      ? users.map((u) => (u.id === activeUser.id ? activeUser : u))
      : [activeUser, ...users];

    goldFetchedAtRef.current = data.gold_fetched_at || null;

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
    const epoch = sessionEpochRef.current;
    (async () => {
      try {
        const res = await apiRequest<ApiBootstrap>('/api/v1/bootstrap');
        if (!active || sessionEpochRef.current !== epoch) return;
        applyBootstrap(res.data);
      } catch {
        if (!active || sessionEpochRef.current !== epoch) return;
        setState((prev) => (prev.currentUserId ? prev : EMPTY_STATE));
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
        const res = await apiRequest<{
          user: ApiUser;
          access_token: string;
          bootstrap?: ApiBootstrap;
        }>(
          '/api/v1/auth/login',
          {
            method: 'POST',
            body: JSON.stringify({ email: emailRaw.trim(), password: passwordRaw }),
          },
          false
        );

        sessionEpochRef.current += 1;
        if (res.data.bootstrap) {
          applyBootstrap(res.data.bootstrap);
        } else {
          await refreshAllData();
        }
        setHydrated(true);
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
    [applyBootstrap, refreshAllData, showToast]
  );

  const logout = useCallback(async () => {
    sessionEpochRef.current += 1;
    setState(EMPTY_STATE);
    setHydrated(true);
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

  // --- POCKETS (Instant 0ms Optimistic Create/Edit/Delete + Instant Toast + Rollback) ---
  const savePocket = useCallback(
    async (payload: SavePocketPayload, editId: string | null = null): Promise<boolean> => {
      const cleanName = payload.name.trim();
      if (!cleanName) {
        showToast('Nama tabungan wajib diisi.', 'error');
        return false;
      }

      if (editId) {
        const previous = state.pockets.find((p) => p.id === editId) || null;
        if (!previous) return false;
        const nextBalance =
          payload.balance !== undefined ? Math.max(0, Math.round(payload.balance)) : previous.balance;

        // Instant optimistic edit + instant toast (0ms)
        setState((prev) => ({
          ...prev,
          pockets: prev.pockets.map((p) =>
            p.id === editId
              ? {
                  ...p,
                  name: cleanName,
                  desc: payload.desc || '',
                  balance: nextBalance,
                  target: payload.target > 0 ? payload.target : 0,
                  theme: payload.theme,
                  icon: payload.icon,
                }
              : p
          ),
        }));
        const toastId = showToast('Kantong tabungan berhasil diperbarui.');

        void (async () => {
          try {
            const realId = await resolveRealId(editId);
            const res = await apiRequest<ApiPocket>(`/api/v1/pockets/${realId}`, {
              method: 'PATCH',
              body: JSON.stringify({
                name: cleanName,
                description: payload.desc || null,
                balance: nextBalance,
                target_amount: payload.target > 0 ? payload.target : null,
                icon: payload.icon,
                color: payload.theme,
              }),
            });
            const updated = mapApiPocket(res.data);
            setState((prev) => ({
              ...prev,
              pockets: prev.pockets.map((p) => (p.id === editId || p.id === updated.id ? updated : p)),
            }));
          } catch (err) {
            dismissToast(toastId);
            setState((prev) => ({
              ...prev,
              pockets: prev.pockets.map((p) => (p.id === editId || p.id === previous.id ? previous : p)),
            }));
            handleApiFailure(err, 'Gagal memperbarui kantong tabungan.');
          }
        })();

        return true;
      }

      // Instant optimistic create + instant toast (0ms)
      const initialBalance = Math.max(0, Math.round(payload.balance ?? 0));
      const tempPocketId = makeTempId('pocket');
      const tempTxId = initialBalance > 0 ? makeTempId('tx') : null;
      const today = new Date().toISOString().slice(0, 10);
      const authorId = currentUser?.id || state.currentUserId || '';
      const authorName = currentUser?.name || 'Admin';

      const optimisticPocket: Pocket = {
        id: tempPocketId,
        name: cleanName,
        desc: payload.desc || '',
        balance: initialBalance,
        target: payload.target > 0 ? payload.target : 0,
        theme: payload.theme,
        icon: payload.icon,
      };

      const optimisticTx: Transaction | null = tempTxId
        ? {
            id: tempTxId,
            type: 'income',
            amount: initialBalance,
            pocketId: tempPocketId,
            pocketName: cleanName,
            category: 'Saldo Awal',
            date: today,
            note: `Saldo awal kantong ${cleanName}`,
            userId: authorId,
            userName: authorName,
            receiptName: null,
            receiptUrl: null,
            referenceId: null,
          }
        : null;

      setState((prev) => ({
        ...prev,
        pockets: [...prev.pockets, optimisticPocket],
        transactions: optimisticTx ? [optimisticTx, ...prev.transactions] : prev.transactions,
      }));
      const toastId = showToast('Kantong tabungan baru berhasil dibuat.');

      const createPromise = (async () => {
        try {
          const res = await apiRequest<ApiPocket>('/api/v1/pockets', {
            method: 'POST',
            body: JSON.stringify({
              name: cleanName,
              description: payload.desc || null,
              initial_balance: initialBalance,
              target_amount: payload.target > 0 ? payload.target : null,
              icon: payload.icon,
              color: payload.theme,
            }),
          });
          const createdPocket = mapApiPocket(res.data);
          const createdInitTx = res.data.initial_transaction
            ? mapApiTransaction(res.data.initial_transaction)
            : null;

          resolvedIdsRef.current.set(tempPocketId, createdPocket.id);
          if (tempTxId && createdInitTx) {
            resolvedIdsRef.current.set(tempTxId, createdInitTx.id);
          }

          setState((prev) => ({
            ...prev,
            pockets: prev.pockets.map((p) =>
              p.id === tempPocketId
                ? {
                    ...createdPocket,
                    balance: createdPocket.balance + (p.balance - initialBalance),
                  }
                : p
            ),
            transactions: prev.transactions.map((t) => {
              if (tempTxId && t.id === tempTxId && createdInitTx) {
                return {
                  ...createdInitTx,
                  pocketName: createdPocket.name,
                  userName: authorName,
                };
              }
              if (t.pocketId === tempPocketId) {
                return { ...t, pocketId: createdPocket.id, pocketName: createdPocket.name };
              }
              return t;
            }),
          }));
          return createdPocket.id;
        } catch (err) {
          dismissToast(toastId);
          setState((prev) => ({
            ...prev,
            pockets: prev.pockets.filter((p) => p.id !== tempPocketId),
            transactions: tempTxId
              ? prev.transactions.filter((t) => t.id !== tempTxId)
              : prev.transactions,
          }));
          handleApiFailure(err, 'Gagal membuat kantong tabungan.');
          throw err;
        } finally {
          pendingIdsRef.current.delete(tempPocketId);
        }
      })();

      pendingIdsRef.current.set(tempPocketId, createPromise);
      void createPromise.catch(() => {});
      return true;
    },
    [
      state.pockets,
      state.currentUserId,
      currentUser,
      resolveRealId,
      showToast,
      dismissToast,
      handleApiFailure,
    ]
  );

  const deletePocket = useCallback(
    async (pocketId: string): Promise<boolean> => {
      const target = state.pockets.find((p) => p.id === pocketId);
      if (!target) return false;
      if (Number(target.balance) > 0) {
        showToast('Pindahkan atau tarik seluruh saldo sebelum menghapus kantong.', 'error');
        return false;
      }

      setState((prev) => ({
        ...prev,
        pockets: prev.pockets.filter((p) => p.id !== pocketId),
      }));
      const toastId = showToast('Kantong tabungan berhasil dihapus.');

      void (async () => {
        try {
          const realId = await resolveRealId(pocketId);
          await apiRequest(`/api/v1/pockets/${realId}`, { method: 'DELETE' });
        } catch (err) {
          dismissToast(toastId);
          setState((prev) => ({
            ...prev,
            pockets: prev.pockets.some((p) => p.id === target.id)
              ? prev.pockets
              : [...prev.pockets, target],
          }));
          handleApiFailure(err, 'Gagal menghapus kantong tabungan.');
        }
      })();

      return true;
    },
    [state.pockets, resolveRealId, showToast, dismissToast, handleApiFailure]
  );

  const transferPocketBalance = useCallback(
    async (fromId: string, toId: string, amount: number): Promise<boolean> => {
      const cleanAmount = Math.round(amount);
      if (fromId === toId) {
        showToast('Kantong asal dan tujuan tidak boleh sama.', 'error');
        return false;
      }
      if (!cleanAmount || cleanAmount <= 0) {
        showToast('Nominal pindah saldo harus lebih dari Rp 0.', 'error');
        return false;
      }
      const fromPocket = state.pockets.find((p) => p.id === fromId);
      const toPocket = state.pockets.find((p) => p.id === toId);
      if (!fromPocket || !toPocket) {
        showToast('Kantong tabungan tidak ditemukan.', 'error');
        return false;
      }
      if (cleanAmount > fromPocket.balance) {
        showToast(
          `Saldo kantong ${fromPocket.name} tidak mencukupi untuk pemindahan ini.`,
          'error'
        );
        return false;
      }

      const today = new Date().toISOString().slice(0, 10);
      const authorId = currentUser?.id || state.currentUserId || '';
      const authorName = currentUser?.name || 'Admin';
      const tempOutId = makeTempId('tx-out');
      const tempInId = makeTempId('tx-in');

      const optimisticOut: Transaction = {
        id: tempOutId,
        type: 'transfer_out',
        amount: cleanAmount,
        pocketId: fromPocket.id,
        pocketName: fromPocket.name,
        category: 'Pindah Saldo',
        date: today,
        note: `Pindah saldo ke ${toPocket.name}`,
        userId: authorId,
        userName: authorName,
        receiptName: null,
        receiptUrl: null,
        referenceId: null,
      };
      const optimisticIn: Transaction = {
        id: tempInId,
        type: 'transfer_in',
        amount: cleanAmount,
        pocketId: toPocket.id,
        pocketName: toPocket.name,
        category: 'Pindah Saldo',
        date: today,
        note: `Terima saldo dari ${fromPocket.name}`,
        userId: authorId,
        userName: authorName,
        receiptName: null,
        receiptUrl: null,
        referenceId: null,
      };

      // Instant optimistic transfer + instant toast (0ms)
      setState((prev) => ({
        ...prev,
        pockets: prev.pockets.map((p) => {
          if (p.id === fromId) return { ...p, balance: p.balance - cleanAmount };
          if (p.id === toId) return { ...p, balance: p.balance + cleanAmount };
          return p;
        }),
        transactions: [optimisticIn, optimisticOut, ...prev.transactions],
      }));
      const toastId = showToast('Saldo berhasil dipindahkan antar kantong.');

      void (async () => {
        try {
          const [realFromId, realToId] = await Promise.all([
            resolveRealId(fromId),
            resolveRealId(toId),
          ]);
          const res = await apiRequest<ApiTransferResult>(`/api/v1/pockets/${realFromId}/transfer`, {
            method: 'POST',
            body: JSON.stringify({
              target_pocket_id: realToId,
              amount: cleanAmount,
              transaction_date: today,
            }),
          });
          const fromUpdated = mapApiPocket(res.data.from_pocket);
          const toUpdated = mapApiPocket(res.data.to_pocket);

          setState((prev) => ({
            ...prev,
            pockets: prev.pockets.map((p) => {
              if (p.id === fromId || p.id === fromUpdated.id) return fromUpdated;
              if (p.id === toId || p.id === toUpdated.id) return toUpdated;
              return p;
            }),
            transactions: prev.transactions.map((t) => {
              if (t.id === tempOutId) {
                return {
                  ...t,
                  id: res.data.transfer_out_id,
                  pocketId: fromUpdated.id,
                  referenceId: res.data.reference_id,
                };
              }
              if (t.id === tempInId) {
                return {
                  ...t,
                  id: res.data.transfer_in_id,
                  pocketId: toUpdated.id,
                  referenceId: res.data.reference_id,
                };
              }
              return t;
            }),
          }));
        } catch (err) {
          dismissToast(toastId);
          setState((prev) => ({
            ...prev,
            pockets: prev.pockets.map((p) => {
              if (p.id === fromId) return { ...p, balance: p.balance + cleanAmount };
              if (p.id === toId) return { ...p, balance: p.balance - cleanAmount };
              return p;
            }),
            transactions: prev.transactions.filter((t) => t.id !== tempOutId && t.id !== tempInId),
          }));
          handleApiFailure(err, 'Gagal memindahkan saldo.');
        }
      })();

      return true;
    },
    [
      state.pockets,
      state.currentUserId,
      currentUser,
      resolveRealId,
      showToast,
      dismissToast,
      handleApiFailure,
    ]
  );

  // --- GOLD (Instant 0ms Optimistic Create/Edit/Delete + Instant Toast + Rollback) ---
  const saveGold = useCallback(
    async (payload: SaveGoldPayload, editId: string | null = null): Promise<boolean> => {
      const body = JSON.stringify({
        brand: payload.brand,
        weight_gram: payload.grams,
        quantity: payload.pieces,
        purchase_date: payload.buyDate,
        purchase_price: payload.buyPrice > 0 ? payload.buyPrice : 0,
        serial_number: payload.note || null,
      });

      if (editId) {
        const previous = state.golds.find((g) => g.id === editId) || null;
        if (!previous) return false;

        setState((prev) => ({
          ...prev,
          golds: prev.golds.map((g) =>
            g.id === editId
              ? {
                  ...g,
                  brand: payload.brand,
                  grams: payload.grams,
                  pieces: payload.pieces,
                  buyDate: payload.buyDate,
                  buyPrice: payload.buyPrice > 0 ? payload.buyPrice : 0,
                  note: payload.note || '',
                }
              : g
          ),
        }));
        const toastId = showToast('Aset emas berhasil diperbarui.');

        void (async () => {
          try {
            const realId = await resolveRealId(editId);
            const res = await apiRequest<ApiGoldAsset>(`/api/v1/gold/assets/${realId}`, {
              method: 'PATCH',
              body,
            });
            const mapped = mapApiGold(res.data);
            setState((prev) => ({
              ...prev,
              golds: prev.golds.map((g) => (g.id === editId || g.id === mapped.id ? mapped : g)),
            }));
          } catch (err) {
            dismissToast(toastId);
            setState((prev) => ({
              ...prev,
              golds: prev.golds.map((g) => (g.id === editId || g.id === previous.id ? previous : g)),
            }));
            handleApiFailure(err, 'Gagal memperbarui aset emas.');
          }
        })();

        return true;
      }

      const tempGoldId = makeTempId('gold');
      const optimisticGold: GoldAsset = {
        id: tempGoldId,
        brand: payload.brand,
        grams: payload.grams,
        pieces: payload.pieces,
        buyDate: payload.buyDate,
        buyPrice: payload.buyPrice > 0 ? payload.buyPrice : 0,
        note: payload.note || '',
      };

      setState((prev) => ({
        ...prev,
        golds: [optimisticGold, ...prev.golds],
      }));
      const toastId = showToast('Aset emas baru berhasil ditambahkan.');

      const createPromise = (async () => {
        try {
          const res = await apiRequest<ApiGoldAsset>('/api/v1/gold/assets', { method: 'POST', body });
          const mapped = mapApiGold(res.data);
          resolvedIdsRef.current.set(tempGoldId, mapped.id);
          setState((prev) => ({
            ...prev,
            golds: prev.golds.map((g) => (g.id === tempGoldId ? mapped : g)),
          }));
          return mapped.id;
        } catch (err) {
          dismissToast(toastId);
          setState((prev) => ({
            ...prev,
            golds: prev.golds.filter((g) => g.id !== tempGoldId),
          }));
          handleApiFailure(err, 'Gagal menyimpan aset emas.');
          throw err;
        } finally {
          pendingIdsRef.current.delete(tempGoldId);
        }
      })();

      pendingIdsRef.current.set(tempGoldId, createPromise);
      void createPromise.catch(() => {});
      return true;
    },
    [state.golds, resolveRealId, showToast, dismissToast, handleApiFailure]
  );

  const deleteGold = useCallback(
    async (goldId: string): Promise<boolean> => {
      const target = state.golds.find((g) => g.id === goldId);
      if (!target) return false;

      setState((prev) => ({
        ...prev,
        golds: prev.golds.filter((g) => g.id !== goldId),
      }));
      const toastId = showToast('Aset emas telah dihapus.');

      void (async () => {
        try {
          const realId = await resolveRealId(goldId);
          await apiRequest(`/api/v1/gold/assets/${realId}`, { method: 'DELETE' });
        } catch (err) {
          dismissToast(toastId);
          setState((prev) => ({
            ...prev,
            golds: prev.golds.some((g) => g.id === target.id) ? prev.golds : [target, ...prev.golds],
          }));
          handleApiFailure(err, 'Gagal menghapus aset emas.');
        }
      })();

      return true;
    },
    [state.golds, resolveRealId, showToast, dismissToast, handleApiFailure]
  );

  const simulateLiveGoldPrices = useCallback(async () => {
    if (goldSyncInFlightRef.current) return;
    goldSyncInFlightRef.current = true;
    try {
      const res = await apiRequest<{
        prices: ApiGoldPrice[];
        fetched_at: string;
        price_source_status: string;
      }>('/api/v1/gold/prices/sync', { method: 'POST' });

      goldFetchedAtRef.current = res.data.fetched_at;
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
    } finally {
      goldSyncInFlightRef.current = false;
    }
  }, [showToast, handleApiFailure]);

  // Automatic real-time background gold price sync (on stale load, every 15 min, & on tab focus)
  useEffect(() => {
    if (!hydrated || !currentUser) return;

    const AUTO_SYNC_INTERVAL_MS = 15 * 60 * 1000;

    const isStale = () => {
      const iso = goldFetchedAtRef.current;
      if (!iso) return true;
      const ts = new Date(iso).getTime();
      return Number.isNaN(ts) || Date.now() - ts >= AUTO_SYNC_INTERVAL_MS;
    };

    const syncSilent = async () => {
      if (goldSyncInFlightRef.current) return;
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      goldSyncInFlightRef.current = true;
      try {
        const res = await apiRequest<{
          prices: ApiGoldPrice[];
          fetched_at: string;
          price_source_status: string;
        }>('/api/v1/gold/prices/sync', { method: 'POST' });

        goldFetchedAtRef.current = res.data.fetched_at;
        setState((prev) => ({
          ...prev,
          goldPrices: mapGoldPricesList(res.data.prices),
          goldLastUpdated: formatTimestampWIB(res.data.fetched_at),
        }));
      } catch {
        // Silent background sync: keep existing cached prices on transient network error
      } finally {
        goldSyncInFlightRef.current = false;
      }
    };

    if (isStale()) {
      void syncSilent();
    }

    const timerId = window.setInterval(() => {
      if (isStale()) {
        void syncSilent();
      }
    }, AUTO_SYNC_INTERVAL_MS);

    const handleVisibility = () => {
      if (document.visibilityState === 'visible' && isStale()) {
        void syncSilent();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      window.clearInterval(timerId);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [hydrated, currentUser]);

  // --- TRANSACTIONS (Instant 0ms Optimistic Create/Edit/Delete + Instant Toast + Rollback) ---
  const saveTransaction = useCallback(
    async (payload: SaveTransactionPayload, editId: string | null = null): Promise<boolean> => {
      const cleanAmount = Math.round(payload.amount);
      if (!cleanAmount || cleanAmount <= 0) {
        showToast('Nominal harus lebih dari Rp 0.', 'error');
        return false;
      }

      const existingTx = editId ? state.transactions.find((t) => t.id === editId) || null : null;
      const targetPocket = state.pockets.find((p) => p.id === payload.pocketId);
      if (!targetPocket) {
        showToast('Kantong tabungan tidak ditemukan.', 'error');
        return false;
      }

      // Instant 0ms client pre-validation of pocket balance rules
      if (existingTx) {
        if (existingTx.pocketId === payload.pocketId) {
          const oldRevert = existingTx.type === 'income' ? -existingTx.amount : existingTx.amount;
          const newDelta = payload.type === 'income' ? cleanAmount : -cleanAmount;
          if (targetPocket.balance + oldRevert + newDelta < 0) {
            showToast(
              `Saldo kantong ${targetPocket.name} tidak mencukupi untuk perubahan mutasi ini.`,
              'error'
            );
            return false;
          }
        } else {
          const oldPocket = state.pockets.find((p) => p.id === existingTx.pocketId);
          const oldRevert = existingTx.type === 'income' ? -existingTx.amount : existingTx.amount;
          if (oldPocket && oldPocket.balance + oldRevert < 0) {
            showToast(
              `Mengubah kantong akan membuat saldo kantong ${oldPocket.name} menjadi negatif.`,
              'error'
            );
            return false;
          }
          if (payload.type === 'expense' && targetPocket.balance < cleanAmount) {
            showToast(
              `Saldo kantong ${targetPocket.name} tidak mencukupi untuk pengeluaran ini.`,
              'error'
            );
            return false;
          }
        }
      } else if (payload.type === 'expense' && targetPocket.balance < cleanAmount) {
        showToast(
          `Saldo kantong ${targetPocket.name} tidak mencukupi untuk pengeluaran ini.`,
          'error'
        );
        return false;
      }

      const authorId = currentUser?.id || state.currentUserId || '';
      const authorName = currentUser?.name || 'Anggota';

      if (editId && existingTx) {
        const oldRevert = existingTx.type === 'income' ? -existingTx.amount : existingTx.amount;
        const newDelta = payload.type === 'income' ? cleanAmount : -cleanAmount;

        const optimisticTx: Transaction = {
          ...existingTx,
          type: payload.type,
          amount: cleanAmount,
          pocketId: payload.pocketId,
          pocketName: targetPocket.name,
          category: payload.category,
          date: payload.date,
          note: payload.note,
          receiptName: payload.receiptName,
          receiptUrl: payload.receiptUrl,
        };

        // Instant optimistic edit + pocket balance update + instant toast (0ms)
        setState((prev) => ({
          ...prev,
          pockets: prev.pockets.map((p) => {
            let bal = p.balance;
            if (p.id === existingTx.pocketId) bal += oldRevert;
            if (p.id === payload.pocketId) bal += newDelta;
            return bal !== p.balance ? { ...p, balance: bal } : p;
          }),
          transactions: prev.transactions.map((t) => (t.id === editId ? optimisticTx : t)),
        }));
        const toastId = showToast('Mutasi diperbarui & saldo kantong disesuaikan.');

        void (async () => {
          try {
            const [realTxId, realPocketId] = await Promise.all([
              resolveRealId(editId),
              resolveRealId(payload.pocketId),
            ]);
            const res = await apiRequest<ApiTransaction>(`/api/v1/transactions/${realTxId}`, {
              method: 'PATCH',
              body: JSON.stringify({
                pocket_id: realPocketId,
                type: payload.type,
                category: payload.category,
                amount: cleanAmount,
                transaction_date: payload.date,
                notes: payload.note,
                receipt_url: payload.receiptUrl,
                receipt_name: payload.receiptName,
                keep_receipt: true,
              }),
            });
            const mapped = mapApiTransaction(res.data);
            setState((prev) => {
              const pocket = prev.pockets.find((p) => p.id === mapped.pocketId);
              const author = prev.users.find((u) => u.id === mapped.userId);
              const enriched: Transaction = {
                ...mapped,
                pocketName: pocket?.name || mapped.pocketName || targetPocket.name,
                userName: author?.name || mapped.userName || existingTx.userName,
              };
              return {
                ...prev,
                transactions: prev.transactions.map((t) =>
                  t.id === editId || t.id === enriched.id ? enriched : t
                ),
              };
            });
          } catch (err) {
            dismissToast(toastId);
            setState((prev) => ({
              ...prev,
              pockets: prev.pockets.map((p) => {
                let bal = p.balance;
                if (p.id === payload.pocketId) bal -= newDelta;
                if (p.id === existingTx.pocketId) bal -= oldRevert;
                return bal !== p.balance ? { ...p, balance: bal } : p;
              }),
              transactions: prev.transactions.map((t) =>
                t.id === editId || t.id === existingTx.id ? existingTx : t
              ),
            }));
            handleApiFailure(err, 'Gagal memperbarui mutasi.');
          }
        })();

        return true;
      }

      // Instant optimistic create + pocket balance update + instant toast (0ms)
      const tempTxId = makeTempId('tx');
      const delta = payload.type === 'income' ? cleanAmount : -cleanAmount;
      const optimisticTx: Transaction = {
        id: tempTxId,
        type: payload.type,
        amount: cleanAmount,
        pocketId: payload.pocketId,
        pocketName: targetPocket.name,
        category: payload.category,
        date: payload.date,
        note: payload.note,
        userId: authorId,
        userName: authorName,
        receiptName: payload.receiptName,
        receiptUrl: payload.receiptUrl,
        referenceId: null,
      };

      setState((prev) => ({
        ...prev,
        pockets: prev.pockets.map((p) =>
          p.id === payload.pocketId ? { ...p, balance: p.balance + delta } : p
        ),
        transactions: [optimisticTx, ...prev.transactions],
      }));
      const toastId = showToast('Mutasi berhasil dicatat.');

      const createPromise = (async () => {
        try {
          const realPocketId = await resolveRealId(payload.pocketId);
          const res = await apiRequest<ApiTransaction>('/api/v1/transactions', {
            method: 'POST',
            body: JSON.stringify({
              pocket_id: realPocketId,
              type: payload.type,
              category: payload.category,
              amount: cleanAmount,
              transaction_date: payload.date,
              notes: payload.note,
              receipt_url: payload.receiptUrl,
              receipt_name: payload.receiptName,
            }),
          });
          const mapped = mapApiTransaction(res.data);
          resolvedIdsRef.current.set(tempTxId, mapped.id);

          setState((prev) => {
            const pocket = prev.pockets.find((p) => p.id === mapped.pocketId);
            const author = prev.users.find((u) => u.id === mapped.userId);
            const enriched: Transaction = {
              ...mapped,
              pocketName: pocket?.name || mapped.pocketName || targetPocket.name,
              userName: author?.name || mapped.userName || authorName,
            };
            return {
              ...prev,
              transactions: prev.transactions.map((t) => (t.id === tempTxId ? enriched : t)),
            };
          });
          return mapped.id;
        } catch (err) {
          dismissToast(toastId);
          setState((prev) => ({
            ...prev,
            pockets: prev.pockets.map((p) =>
              p.id === payload.pocketId || p.id === resolvedIdsRef.current.get(payload.pocketId)
                ? { ...p, balance: p.balance - delta }
                : p
            ),
            transactions: prev.transactions.filter((t) => t.id !== tempTxId),
          }));
          handleApiFailure(err, 'Gagal menyimpan mutasi.');
          throw err;
        } finally {
          pendingIdsRef.current.delete(tempTxId);
        }
      })();

      pendingIdsRef.current.set(tempTxId, createPromise);
      void createPromise.catch(() => {});
      return true;
    },
    [
      state.transactions,
      state.pockets,
      state.currentUserId,
      currentUser,
      resolveRealId,
      showToast,
      dismissToast,
      handleApiFailure,
    ]
  );

  const deleteTransaction = useCallback(
    async (txId: string): Promise<boolean> => {
      const target = state.transactions.find((t) => t.id === txId);
      if (!target) return false;

      const revertDelta = target.type === 'income' ? -target.amount : target.amount;
      const pocket = state.pockets.find((p) => p.id === target.pocketId);
      if (pocket && pocket.balance + revertDelta < 0) {
        showToast(
          `Penghapusan pemasukan ini akan membuat saldo kantong ${pocket.name} menjadi negatif.`,
          'error'
        );
        return false;
      }

      // Instant optimistic removal + pocket balance revert + instant toast (0ms)
      setState((prev) => ({
        ...prev,
        transactions: prev.transactions.filter((t) => t.id !== txId),
        pockets: prev.pockets.map((p) =>
          p.id === target.pocketId ? { ...p, balance: p.balance + revertDelta } : p
        ),
      }));
      const toastId = showToast('Transaksi dihapus & saldo kantong dikembalikan.');

      void (async () => {
        try {
          const realId = await resolveRealId(txId);
          await apiRequest(`/api/v1/transactions/${realId}`, { method: 'DELETE' });
        } catch (err) {
          dismissToast(toastId);
          setState((prev) => ({
            ...prev,
            transactions: prev.transactions.some((t) => t.id === target.id)
              ? prev.transactions
              : [target, ...prev.transactions],
            pockets: prev.pockets.map((p) =>
              p.id === target.pocketId ? { ...p, balance: p.balance - revertDelta } : p
            ),
          }));
          handleApiFailure(err, 'Gagal menghapus transaksi.');
        }
      })();

      return true;
    },
    [state.transactions, state.pockets, resolveRealId, showToast, dismissToast, handleApiFailure]
  );

  // --- USERS (Instant 0ms Optimistic Create/Edit/Toggle/Delete + Instant Toast + Rollback) ---
  const saveUser = useCallback(
    async (payload: SaveUserPayload, editId: string | null = null): Promise<boolean> => {
      const cleanName = payload.name.trim();
      const cleanEmail = payload.email.trim().toLowerCase();
      const role = payload.role === 'Admin' ? 'admin' : 'member';

      // Instant 0ms duplicate-email pre-check against loaded users
      const duplicate = state.users.find(
        (u) => u.email.toLowerCase() === cleanEmail && u.id !== editId
      );
      if (duplicate) {
        showToast('Email sudah terdaftar pada anggota lain.', 'error');
        return false;
      }

      if (editId) {
        const previous = state.users.find((u) => u.id === editId) || null;
        if (!previous) return false;

        if (previous.role === 'Admin' && previous.active && payload.role !== 'Admin') {
          const otherAdmins = state.users.filter(
            (u) => u.role === 'Admin' && u.active && u.id !== editId
          );
          if (otherAdmins.length === 0) {
            showToast(
              'Tidak dapat menurunkan peran satu-satunya Admin aktif tersisa.',
              'error'
            );
            return false;
          }
        }

        setState((prev) => ({
          ...prev,
          users: prev.users.map((u) =>
            u.id === editId
              ? {
                  ...u,
                  name: cleanName,
                  email: cleanEmail,
                  role: payload.role,
                  familyStatus: payload.familyStatus,
                  initials: getInitials(cleanName),
                }
              : u
          ),
        }));
        const toastId = showToast('Data anggota berhasil diperbarui.');

        void (async () => {
          try {
            const realId = await resolveRealId(editId);
            const res = await apiRequest<ApiUser>(`/api/v1/users/${realId}`, {
              method: 'PATCH',
              body: JSON.stringify({
                full_name: cleanName,
                email: cleanEmail,
                role,
                family_status: payload.familyStatus,
              }),
            });
            const mapped = mapApiUser(res.data);
            setState((prev) => ({
              ...prev,
              users: prev.users.map((u) => (u.id === editId || u.id === mapped.id ? mapped : u)),
            }));
          } catch (err) {
            dismissToast(toastId);
            setState((prev) => ({
              ...prev,
              users: prev.users.map((u) => (u.id === editId || u.id === previous.id ? previous : u)),
            }));
            handleApiFailure(err, 'Gagal memperbarui data anggota.');
          }
        })();

        return true;
      }

      const tempUserId = makeTempId('user');
      const optimisticUser: User = {
        id: tempUserId,
        name: cleanName,
        email: cleanEmail,
        password: '',
        role: payload.role,
        familyStatus: payload.familyStatus,
        active: true,
        initials: getInitials(cleanName),
        lastLogin: 'Belum pernah',
      };

      setState((prev) => ({
        ...prev,
        users: [...prev.users, optimisticUser],
      }));
      const toastId = showToast('Anggota baru berhasil ditambahkan.');

      const createPromise = (async () => {
        try {
          const res = await apiRequest<ApiUser>('/api/v1/users', {
            method: 'POST',
            body: JSON.stringify({
              full_name: cleanName,
              email: cleanEmail,
              password: payload.password,
              role,
              family_status: payload.familyStatus,
            }),
          });
          const mapped = mapApiUser(res.data);
          resolvedIdsRef.current.set(tempUserId, mapped.id);
          setState((prev) => ({
            ...prev,
            users: prev.users.map((u) => (u.id === tempUserId ? mapped : u)),
          }));
          return mapped.id;
        } catch (err) {
          dismissToast(toastId);
          setState((prev) => ({
            ...prev,
            users: prev.users.filter((u) => u.id !== tempUserId),
          }));
          handleApiFailure(err, 'Gagal menambahkan anggota baru.');
          throw err;
        } finally {
          pendingIdsRef.current.delete(tempUserId);
        }
      })();

      pendingIdsRef.current.set(tempUserId, createPromise);
      void createPromise.catch(() => {});
      return true;
    },
    [state.users, resolveRealId, showToast, dismissToast, handleApiFailure]
  );

  const resetUserPassword = useCallback(
    async (userId: string, newPassword: string): Promise<boolean> => {
      if (newPassword.length < 8) {
        showToast('Kata sandi baru minimal 8 karakter.', 'error');
        return false;
      }
      const target = state.users.find((u) => u.id === userId);
      const toastId = showToast(
        `Kata sandi ${target?.name || 'anggota'} berhasil direset & sesi aktifnya dicabut.`
      );

      void (async () => {
        try {
          const realId = await resolveRealId(userId);
          await apiRequest(`/api/v1/users/${realId}/reset-password`, {
            method: 'POST',
            body: JSON.stringify({ new_password: newPassword }),
          });
        } catch (err) {
          dismissToast(toastId);
          handleApiFailure(err, 'Gagal mereset kata sandi.');
        }
      })();

      return true;
    },
    [state.users, resolveRealId, showToast, dismissToast, handleApiFailure]
  );

  const toggleUserStatus = useCallback(
    async (userId: string): Promise<boolean> => {
      const target = state.users.find((u) => u.id === userId);
      if (!target) return false;
      const nextActive = !target.active;

      if (target.role === 'Admin' && target.active && !nextActive) {
        const otherAdmins = state.users.filter(
          (u) => u.role === 'Admin' && u.active && u.id !== userId
        );
        if (otherAdmins.length === 0) {
          showToast('Tidak dapat menonaktifkan satu-satunya Admin aktif tersisa.', 'error');
          return false;
        }
      }

      // Instant optimistic status flip + instant toast (0ms)
      setState((prev) => ({
        ...prev,
        users: prev.users.map((u) => (u.id === userId ? { ...u, active: nextActive } : u)),
      }));
      const toastId = showToast(
        `Status ${target.name} diubah menjadi ${nextActive ? 'Aktif' : 'Nonaktif'}.`
      );

      void (async () => {
        try {
          const realId = await resolveRealId(userId);
          await apiRequest<ApiUser>(`/api/v1/users/${realId}`, {
            method: 'PATCH',
            body: JSON.stringify({ is_active: nextActive }),
          });
        } catch (err) {
          dismissToast(toastId);
          setState((prev) => ({
            ...prev,
            users: prev.users.map((u) => (u.id === userId ? { ...u, active: target.active } : u)),
          }));
          handleApiFailure(err, 'Gagal mengubah status anggota.');
        }
      })();

      return true;
    },
    [state.users, resolveRealId, showToast, dismissToast, handleApiFailure]
  );

  const deleteUser = useCallback(
    async (userId: string): Promise<boolean> => {
      const target = state.users.find((u) => u.id === userId);
      if (!target) return false;

      if (userId === state.currentUserId) {
        showToast('Anda tidak dapat menghapus akun Anda sendiri.', 'error');
        return false;
      }

      if (target.role === 'Admin' && target.active) {
        const otherAdmins = state.users.filter(
          (u) => u.role === 'Admin' && u.active && u.id !== userId
        );
        if (otherAdmins.length === 0) {
          showToast('Tidak dapat menghapus satu-satunya Admin aktif tersisa.', 'error');
          return false;
        }
      }

      const txCount = state.transactions.filter((t) => t.userId === userId).length;
      if (txCount > 0) {
        showToast(
          `Anggota ini masih memiliki ${txCount} transaksi. Gunakan Nonaktifkan agar riwayat keuangan tetap terjaga.`,
          'error'
        );
        return false;
      }

      // Instant optimistic remove + instant toast (0ms)
      setState((prev) => ({
        ...prev,
        users: prev.users.filter((u) => u.id !== userId),
      }));
      const toastId = showToast(`Anggota ${target.name} berhasil dihapus.`);

      void (async () => {
        try {
          const realId = await resolveRealId(userId);
          await apiRequest(`/api/v1/users/${realId}`, { method: 'DELETE' });
        } catch (err) {
          dismissToast(toastId);
          setState((prev) => ({
            ...prev,
            users: prev.users.some((u) => u.id === target.id) ? prev.users : [...prev.users, target],
          }));
          handleApiFailure(err, 'Gagal menghapus anggota.');
        }
      })();

      return true;
    },
    [
      state.users,
      state.transactions,
      state.currentUserId,
      resolveRealId,
      showToast,
      dismissToast,
      handleApiFailure,
    ]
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
      theme,
      toggleTheme,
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
      theme,
      toggleTheme,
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
