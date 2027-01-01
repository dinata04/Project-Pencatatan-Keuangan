import { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/server/auth';
import { getSupabaseAdmin } from '@/lib/server/supabaseAdmin';
import { fetchCachedGoldPrices } from '@/lib/server/goldSync';
import { apiError, ok } from '@/lib/server/response';

const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

function buildLastSixMonths(year: number, month: number) {
  const result: Array<{ year: number; month: number; key: string; label: string }> = [];
  for (let offset = 5; offset >= 0; offset -= 1) {
    const d = new Date(year, month - 1 - offset, 1);
    const y = d.getFullYear();
    const m = d.getMonth() + 1;
    result.push({
      year: y,
      month: m,
      key: `${y}-${String(m).padStart(2, '0')}`,
      label: SHORT_MONTHS[m - 1],
    });
  }
  return result;
}

export async function GET(request: NextRequest) {
  const auth = await requireAuth(request);
  if (!auth.ok) return auth.response;

  try {
    const { searchParams } = new URL(request.url);
    const now = new Date();
    const month = Math.min(12, Math.max(1, Number(searchParams.get('month')) || now.getMonth() + 1));
    const year = Math.min(2100, Math.max(2000, Number(searchParams.get('year')) || now.getFullYear()));

    const months = buildLastSixMonths(year, month);
    const firstMonth = months[0];
    const startRange = `${firstMonth.key}-01`;
    const endLastDay = new Date(year, month, 0).getDate();
    const endRange = `${year}-${String(month).padStart(2, '0')}-${String(endLastDay).padStart(2, '0')}`;
    const targetMonthKey = `${year}-${String(month).padStart(2, '0')}`;

    const supabase = getSupabaseAdmin();

    const [pocketsRes, goldsRes, goldPricesRes, trendTxRes, recentTxRes, usersRes] = await Promise.all([
      supabase
        .from('saving_pockets')
        .select('id, name, description, balance, target_amount, icon, color, created_at')
        .eq('is_archived', false)
        .order('created_at', { ascending: true }),
      supabase.from('gold_assets').select('id, brand, weight_gram, quantity, purchase_price'),
      fetchCachedGoldPrices(),
      supabase
        .from('transactions')
        .select('type, amount, transaction_date')
        .in('type', ['income', 'expense'])
        .gte('transaction_date', startRange)
        .lte('transaction_date', endRange),
      supabase
        .from('transactions')
        .select('id, pocket_id, user_id, type, category, amount, transaction_date, notes, receipt_url, receipt_name')
        .order('transaction_date', { ascending: false })
        .order('created_at', { ascending: false })
        .limit(5),
      supabase.from('users').select('id, full_name'),
    ]);

    if (pocketsRes.error) throw new Error(pocketsRes.error.message);
    if (goldsRes.error) throw new Error(goldsRes.error.message);
    if (trendTxRes.error) throw new Error(trendTxRes.error.message);
    if (recentTxRes.error) throw new Error(recentTxRes.error.message);

    const pockets = (pocketsRes.data || []).map((p) => {
      const balance = Number(p.balance);
      const targetAmount = p.target_amount !== null ? Number(p.target_amount) : null;
      const progressPercent =
        targetAmount && targetAmount > 0
          ? Math.min(100, Math.round((balance / targetAmount) * 100))
          : 0;
      return {
        id: p.id,
        name: p.name,
        description: p.description,
        balance,
        target_amount: targetAmount,
        icon: p.icon,
        color: p.color,
        progress_percent: progressPercent,
      };
    });

    const totalCashSavings = pockets.reduce((sum, p) => sum + p.balance, 0);

    const priceByBrand = new Map(goldPricesRes.prices.map((p) => [p.brand, p.buyback_price]));
    let totalWeightGram = 0;
    let totalValuation = 0;
    let totalPurchaseCost = 0;

    for (const g of goldsRes.data || []) {
      const grams = Number(g.weight_gram) * Number(g.quantity);
      const buyback = priceByBrand.get(g.brand) || 0;
      totalWeightGram += grams;
      totalValuation += Math.round(grams * buyback);
      totalPurchaseCost += Number(g.purchase_price) || 0;
    }

    const profitLossAmount = totalValuation - totalPurchaseCost;
    const profitLossPercent =
      totalPurchaseCost > 0
        ? Number(((profitLossAmount / totalPurchaseCost) * 100).toFixed(1))
        : 0;

    const netWorth = totalCashSavings + totalValuation;

    const trendMap = new Map<string, { income: number; expense: number }>();
    months.forEach((m) => trendMap.set(m.key, { income: 0, expense: 0 }));

    for (const tx of trendTxRes.data || []) {
      const key = String(tx.transaction_date).slice(0, 7);
      const bucket = trendMap.get(key);
      if (!bucket) continue;
      if (tx.type === 'income') bucket.income += Number(tx.amount);
      else if (tx.type === 'expense') bucket.expense += Number(tx.amount);
    }

    const cashflowTrend6m = months.map((m) => {
      const b = trendMap.get(m.key) || { income: 0, expense: 0 };
      return {
        period: m.key,
        month_label: m.label,
        income: b.income,
        expense: b.expense,
      };
    });

    const currentMonthFlow = trendMap.get(targetMonthKey) || { income: 0, expense: 0 };
    const cashPercent = netWorth > 0 ? Number(((totalCashSavings / netWorth) * 100).toFixed(1)) : 100;
    const goldPercent = netWorth > 0 ? Number(((totalValuation / netWorth) * 100).toFixed(1)) : 0;

    const pocketMap = new Map(pockets.map((p) => [p.id, p.name]));
    const userMap = new Map((usersRes.data || []).map((u) => [u.id, u.full_name]));

    const recentTransactions = (recentTxRes.data || []).map((t) => ({
      id: t.id,
      pocket_id: t.pocket_id,
      pocket_name: pocketMap.get(t.pocket_id) || 'Umum',
      user_id: t.user_id,
      user_name: userMap.get(t.user_id) || 'Anggota',
      type: t.type,
      category: t.category,
      amount: Number(t.amount),
      transaction_date: t.transaction_date,
      notes: t.notes,
      receipt_url: t.receipt_url,
      receipt_name: t.receipt_name,
    }));

    return ok(
      {
        period: targetMonthKey,
        net_worth: netWorth,
        gold_summary: {
          total_weight_gram: Number(totalWeightGram.toFixed(3)),
          total_valuation: totalValuation,
          total_purchase_cost: totalPurchaseCost,
          profit_loss_amount: profitLossAmount,
          profit_loss_percent: profitLossPercent,
          last_updated_at: goldPricesRes.fetched_at,
          is_stale: goldPricesRes.is_stale,
          live_prices: goldPricesRes.prices,
        },
        monthly_cashflow: {
          total_income: currentMonthFlow.income,
          total_expense: currentMonthFlow.expense,
          net_cashflow: currentMonthFlow.income - currentMonthFlow.expense,
        },
        cashflow_trend_6m: cashflowTrend6m,
        asset_composition: {
          cash_savings: { amount: totalCashSavings, percent: cashPercent },
          gold_assets: { amount: totalValuation, percent: goldPercent },
        },
        pockets,
        recent_transactions: recentTransactions,
      },
      'Ringkasan dashboard berhasil dimuat.'
    );
  } catch (err) {
    console.error('[GET /api/v1/dashboard/summary]', err);
    return apiError(500, 'INTERNAL_SERVER_ERROR', 'Gagal memuat ringkasan dashboard.');
  }
}
