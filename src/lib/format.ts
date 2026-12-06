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
