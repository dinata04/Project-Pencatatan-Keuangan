import type { GoldAsset, GoldPrices, Pocket } from '@/types/finance';

export function formatRp(num: number): string {
  const n = Number(num) || 0;
  const sign = n < 0 ? '-Rp ' : 'Rp ';
  return sign + Math.abs(Math.round(n)).toLocaleString('id-ID');
}

export function formatDateID(iso: string): string {
  if (!iso) return '-';
  const d = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function formatMonthYearID(yyyyMm: string): string {
  if (!yyyyMm || !yyyyMm.includes('-')) return 'Semua Periode';
  const [year, month] = yyyyMm.split('-');
  const d = new Date(Number(year), Number(month) - 1, 1);
  return d.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' });
}

export function formatThousandInput(value: string): string {
  const digits = value.replace(/\D/g, '');
  return digits ? Number(digits).toLocaleString('id-ID') : '';
}

export function parseDigits(value: string): number {
  const digits = value.replace(/\D/g, '');
  return Number(digits) || 0;
}

export function getGoldValuation(gold: GoldAsset, goldPrices: GoldPrices): number {
  const price = Number(goldPrices[gold.brand]) || 0;
  return Number(gold.grams) * Number(gold.pieces) * price;
}

export function getTotalSavings(pockets: Pocket[]): number {
  return pockets.reduce((sum, pocket) => sum + (Number(pocket.balance) || 0), 0);
}

export function getTotalGoldValue(golds: GoldAsset[], goldPrices: GoldPrices): number {
  return golds.reduce((sum, gold) => sum + getGoldValuation(gold, goldPrices), 0);
}

export function getTotalGoldGrams(golds: GoldAsset[]): number {
  return golds.reduce((sum, gold) => sum + Number(gold.grams) * Number(gold.pieces), 0);
}

export function getTotalGoldBuyCost(golds: GoldAsset[]): number {
  return golds.reduce((sum, gold) => sum + (Number(gold.buyPrice) || 0), 0);
}

export function getInitials(name: string): string {
  return (
    name
      .split(' ')
      .filter(Boolean)
      .map((word) => word[0])
      .join('')
      .toUpperCase()
      .slice(0, 2) || 'AG'
  );
}

export const PAYDAY_CUTOFF_DAY = 25;

const SHORT_MONTHS_ID = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
];

function toLocalISO(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function getTodayLocalISO(): string {
  return toLocalISO(new Date());
}

export interface PaydayCycle {
  key: string;
  startDate: string;
  endDate: string;
  shortLabel: string;
  shortRange: string;
  rangeLabel: string;
}

/**
 * Computes a payday cashflow cycle using the 25th cutoff:
 * - If today is on/after the 25th -> 25th of this month to 24th of next month
 * - If today is before the 25th   -> 25th of previous month to 24th of this month
 * `offsetMonths` shifts the cycle backward (e.g. -1 = previous cycle, 0 = active cycle).
 */
export function getPaydayCycle(baseDate: Date = new Date(), offsetMonths = 0): PaydayCycle {
  const baseYear = baseDate.getFullYear();
  const baseMonth = baseDate.getMonth();
  const anchorMonth = baseDate.getDate() >= PAYDAY_CUTOFF_DAY ? baseMonth : baseMonth - 1;

  const start = new Date(baseYear, anchorMonth + offsetMonths, PAYDAY_CUTOFF_DAY);
  const end = new Date(start.getFullYear(), start.getMonth() + 1, PAYDAY_CUTOFF_DAY - 1);

  const startMonthShort = SHORT_MONTHS_ID[start.getMonth()];
  const endMonthShort = SHORT_MONTHS_ID[end.getMonth()];
  const startDate = toLocalISO(start);
  const endDate = toLocalISO(end);

  return {
    key: `${startDate}_${endDate}`,
    startDate,
    endDate,
    shortLabel: endMonthShort,
    shortRange: `${start.getDate()} ${startMonthShort}–${end.getDate()} ${endMonthShort}`,
    rangeLabel: `${start.getDate()} ${startMonthShort} – ${end.getDate()} ${endMonthShort} ${end.getFullYear()}`,
  };
}

export function getRecentPaydayCycles(count = 6, baseDate: Date = new Date()): PaydayCycle[] {
  const cycles: PaydayCycle[] = [];
  for (let i = -(count - 1); i <= 0; i += 1) {
    cycles.push(getPaydayCycle(baseDate, i));
  }
  return cycles;
}

/**
 * Returns the 25th-cutoff payday cycle associated with a selected report month (YYYY-MM).
 * Example: (2027, 1) -> 2026-12-25 to 2027-01-24.
 */
export function getPaydayCycleForMonth(year: number, month1Based: number): PaydayCycle {
  const start = new Date(year, month1Based - 2, PAYDAY_CUTOFF_DAY);
  const end = new Date(year, month1Based - 1, PAYDAY_CUTOFF_DAY - 1);

  const startMonthShort = SHORT_MONTHS_ID[start.getMonth()];
  const endMonthShort = SHORT_MONTHS_ID[end.getMonth()];
  const startDate = toLocalISO(start);
  const endDate = toLocalISO(end);

  const startYearSuffix = start.getFullYear() !== end.getFullYear() ? ` ${start.getFullYear()}` : '';

  return {
    key: `${startDate}_${endDate}`,
    startDate,
    endDate,
    shortLabel: endMonthShort,
    shortRange: `${start.getDate()} ${startMonthShort}–${end.getDate()} ${endMonthShort}`,
    rangeLabel: `${start.getDate()} ${startMonthShort}${startYearSuffix} – ${end.getDate()} ${endMonthShort} ${end.getFullYear()}`,
  };
}

/**
 * Returns YYYY-MM of the currently active payday cycle (e.g. on Jan 1 -> '2027-01'; on Jan 25 -> '2027-02').
 */
export function getActivePaydayYearMonth(baseDate: Date = new Date()): string {
  const cycle = getPaydayCycle(baseDate, 0);
  return cycle.endDate.slice(0, 7);
}
