import { getSupabaseAdmin } from './supabaseAdmin';
import { fetchCachedGoldPrices } from './goldSync';
import { getPaydayCycleForMonth } from '@/lib/format';
import type { MonthlyReportPayload } from './pdfReport';

const MONTH_ID = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

export function getMonthDateRange(year: number, month: number): {
  startDate: string;
  endDate: string;
  period: string;
  periodLabel: string;
} {
  const mm = String(month).padStart(2, '0');
  const cycle = getPaydayCycleForMonth(year, month);
  const asciiRange = cycle.rangeLabel.replace(/–/g, '-');
  return {
    startDate: cycle.startDate,
    endDate: cycle.endDate,
    period: `${year}-${mm}`,
    periodLabel: `${MONTH_ID[month - 1] || mm} ${year} (${asciiRange})`,
  };
}

export async function buildMonthlyReport(params: {
  month: number;
  year: number;
  pocketId?: string | null;
  userId?: string | null;
}): Promise<MonthlyReportPayload> {
  const supabase = getSupabaseAdmin();
  const { startDate, endDate, period, periodLabel } = getMonthDateRange(params.year, params.month);

  let txQuery = supabase
    .from('transactions')
    .select('id, pocket_id, user_id, type, category, amount, transaction_date, notes, receipt_url, receipt_name')
    .gte('transaction_date', startDate)
    .lte('transaction_date', endDate)
    .order('transaction_date', { ascending: true })
    .order('created_at', { ascending: true });

  if (params.pocketId && params.pocketId !== 'all') {
    txQuery = txQuery.eq('pocket_id', params.pocketId);
  }
  if (params.userId && params.userId !== 'all') {
    txQuery = txQuery.eq('user_id', params.userId);
  }

  const [txRes, pocketsRes, goldsRes, goldPricesRes] = await Promise.all([
    txQuery,
    supabase
      .from('saving_pockets')
      .select('id, name, balance, is_archived')
      .eq('is_archived', false)
      .order('created_at', { ascending: true }),
    supabase.from('gold_assets').select('brand, weight_gram, quantity'),
    fetchCachedGoldPrices(),
  ]);

  if (txRes.error) throw new Error(txRes.error.message);
  if (pocketsRes.error) throw new Error(pocketsRes.error.message);
  if (goldsRes.error) throw new Error(goldsRes.error.message);

  const pockets = (pocketsRes.data || []).map((p) => ({
    id: p.id,
    name: p.name,
    balance: Number(p.balance),
  }));
  const pocketNameById = new Map(pockets.map((p) => [p.id, p.name]));

  const transactions = (txRes.data || []).map((t) => ({
    id: t.id,
    pocket_id: t.pocket_id,
    user_id: t.user_id,
    type: t.type as string,
    category: t.category as string,
    amount: Number(t.amount),
    transaction_date: t.transaction_date as string,
    notes: (t.notes || '') as string,
    pocket_name: pocketNameById.get(t.pocket_id) || 'Kantong Diarsipkan',
  }));

  // Per PRD: only count income & expense for cashflow summary (exclude transfer_in / transfer_out)
  const cashflowTx = transactions.filter((t) => t.type === 'income' || t.type === 'expense');
  const totalIncome = cashflowTx
    .filter((t) => t.type === 'income')
    .reduce((sum, t) => sum + t.amount, 0);
  const totalExpense = cashflowTx
    .filter((t) => t.type === 'expense')
    .reduce((sum, t) => sum + t.amount, 0);
  const netCashflow = totalIncome - totalExpense;
  const savingsRatePercent =
    totalIncome > 0 ? Number(((netCashflow / totalIncome) * 100).toFixed(1)) : 0;

  const catMap = new Map<string, number>();
  for (const tx of cashflowTx) {
    const key = `${tx.type}|${tx.category}`;
    catMap.set(key, (catMap.get(key) || 0) + tx.amount);
  }

  const categories = Array.from(catMap.entries())
    .map(([key, amount]) => {
      const [type, category] = key.split('|');
      const base = type === 'income' ? totalIncome : totalExpense;
      return {
        type,
        category,
        amount,
        percent: base > 0 ? Number(((amount / base) * 100).toFixed(1)) : 0,
      };
    })
    .sort((a, b) => b.amount - a.amount);

  const priceByBrand = new Map(goldPricesRes.prices.map((p) => [p.brand, p.buyback_price]));
  let totalGoldGrams = 0;
  let totalGoldValuation = 0;
  for (const g of goldsRes.data || []) {
    const grams = Number(g.weight_gram) * Number(g.quantity);
    const price = priceByBrand.get(g.brand) || 0;
    totalGoldGrams += grams;
    totalGoldValuation += Math.round(grams * price);
  }

  const totalSavings = pockets.reduce((sum, p) => sum + p.balance, 0);
  const generatedAt = new Date().toLocaleString('id-ID', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Asia/Jakarta',
  });

  return {
    period,
    period_label: periodLabel,
    generated_at: `${generatedAt} WIB`,
    summary: {
      total_income: totalIncome,
      total_expense: totalExpense,
      net_cashflow: netCashflow,
      savings_rate_percent: savingsRatePercent,
    },
    categories,
    asset_snapshot: {
      pockets: pockets.map((p) => ({ name: p.name, balance: p.balance })),
      total_gold_grams: Number(totalGoldGrams.toFixed(3)),
      total_gold_valuation: totalGoldValuation,
      total_net_worth: totalSavings + totalGoldValuation,
    },
    transactions,
  };
}
