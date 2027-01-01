import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from 'pdf-lib';

export interface MonthlyReportPayload {
  period: string; // YYYY-MM
  period_label: string;
  generated_at: string;
  summary: {
    total_income: number;
    total_expense: number;
    net_cashflow: number;
    savings_rate_percent: number;
  };
  categories: Array<{
    type: string;
    category: string;
    amount: number;
    percent: number;
  }>;
  asset_snapshot: {
    pockets: Array<{ name: string; balance: number }>;
    total_gold_grams: number;
    total_gold_valuation: number;
    total_net_worth: number;
  };
  transactions: Array<{
    transaction_date: string;
    type: string;
    category: string;
    notes: string;
    pocket_name: string;
    amount: number;
  }>;
}

function formatRpPdf(num: number): string {
  const n = Number(num) || 0;
  const sign = n < 0 ? '-Rp ' : 'Rp ';
  return sign + Math.abs(Math.round(n)).toLocaleString('id-ID');
}

function safeWinAnsi(text: string): string {
  return String(text || '')
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function truncateText(text: string, maxLen: number): string {
  const clean = safeWinAnsi(text);
  return clean.length > maxLen ? `${clean.slice(0, maxLen - 3)}...` : clean;
}

export async function generateMonthlyReportPdf(report: MonthlyReportPayload): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();
  pdfDoc.setTitle(`Laporan_Celengan_Kita_${report.period}`);
  pdfDoc.setAuthor('Celengan Kita');
  pdfDoc.setSubject(`Laporan Keuangan Bulanan ${report.period_label}`);

  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  // A4 Portrait: 595.28 x 841.89 pt
  const PAGE_W = 595.28;
  const PAGE_H = 841.89;
  const MARGIN = 40;
  const CONTENT_W = PAGE_W - MARGIN * 2;

  const jet = rgb(0.067, 0.094, 0.153);
  const body = rgb(0.2, 0.255, 0.333);
  const muted = rgb(0.392, 0.455, 0.545);
  const emerald = rgb(0.02, 0.588, 0.412);
  const rose = rgb(0.882, 0.114, 0.282);
  const lavender = rgb(0.31, 0.275, 0.898);
  const goldAccent = rgb(0.851, 0.467, 0.024);
  const goldDark = rgb(0.471, 0.208, 0.059);
  const border = rgb(0.91, 0.925, 0.957);
  const subtleBg = rgb(0.945, 0.957, 0.976);
  const mintBg = rgb(0.941, 0.992, 0.957);
  const roseBg = rgb(1, 0.945, 0.949);
  const lavenderBg = rgb(0.961, 0.969, 1);
  const goldBg = rgb(1, 0.984, 0.922);
  const white = rgb(1, 1, 1);

  let page: PDFPage = pdfDoc.addPage([PAGE_W, PAGE_H]);
  let y = PAGE_H - MARGIN;

  const ensureSpace = (needed: number) => {
    if (y - needed < MARGIN + 26) {
      page = pdfDoc.addPage([PAGE_W, PAGE_H]);
      y = PAGE_H - MARGIN;
    }
  };

  const drawRightText = (
    targetPage: PDFPage,
    text: string,
    rightX: number,
    posY: number,
    size: number,
    font: PDFFont,
    color: ReturnType<typeof rgb>
  ) => {
    const clean = safeWinAnsi(text);
    const width = font.widthOfTextAtSize(clean, size);
    targetPage.drawText(clean, { x: rightX - width, y: posY, size, font, color });
  };

  // --- SIMPLE HEADER: LOGO, TITLE, PERIOD ONLY ---
  const logoSize = 28;
  const logoY = y - 24;

  // Brand logo box (money icon)
  page.drawRectangle({
    x: MARGIN,
    y: logoY,
    width: logoSize,
    height: logoSize,
    color: jet,
  });
  page.drawLine({
    start: { x: MARGIN + 8, y: logoY + 21 },
    end: { x: MARGIN + 20, y: logoY + 21 },
    thickness: 1.4,
    color: white,
  });
  page.drawRectangle({
    x: MARGIN + 5,
    y: logoY + 7,
    width: 18,
    height: 11,
    borderColor: white,
    borderWidth: 1.4,
  });
  page.drawCircle({
    x: MARGIN + 14,
    y: logoY + 12.5,
    size: 2.3,
    borderColor: white,
    borderWidth: 1.3,
  });

  page.drawText('Celengan Kita', {
    x: MARGIN + logoSize + 10,
    y: logoY + 9,
    size: 14.5,
    font: fontBold,
    color: jet,
  });

  drawRightText(page, 'Laporan Keuangan Bulanan', PAGE_W - MARGIN, logoY + 15, 13, fontBold, jet);
  drawRightText(
    page,
    `Periode: ${safeWinAnsi(report.period_label)}`,
    PAGE_W - MARGIN,
    logoY + 2,
    9.5,
    fontBold,
    lavender
  );

  y = logoY - 12;
  page.drawLine({
    start: { x: MARGIN, y },
    end: { x: PAGE_W - MARGIN, y },
    thickness: 1.5,
    color: jet,
  });
  y -= 20;

  // --- 1. RINGKASAN ARUS KAS ---
  const incomeCount = report.transactions.filter((t) => t.type === 'income').length;
  const expenseCount = report.transactions.filter((t) => t.type === 'expense').length;
  const totalIn = report.summary.total_income;
  const totalOut = report.summary.total_expense;
  const net = report.summary.net_cashflow;
  const rate = report.summary.savings_rate_percent;
  const expRatio = totalIn > 0 ? Math.min(100, (totalOut / totalIn) * 100) : totalOut > 0 ? 100 : 0;
  const savedRatio = totalIn > 0 ? Math.max(0, 100 - expRatio) : 0;
  const statusLabel =
    totalIn === 0 && totalOut === 0
      ? 'Belum ada data'
      : rate >= 30
        ? 'Sangat Sehat'
        : rate >= 20
          ? 'Sehat (>= 20%)'
          : rate >= 10
            ? 'Cukup Baik'
            : net >= 0
              ? 'Perlu Ditingkatkan'
              : 'Defisit';

  page.drawText('1. RINGKASAN ARUS KAS', {
    x: MARGIN,
    y,
    size: 10.5,
    font: fontBold,
    color: jet,
  });
  drawRightText(
    page,
    net >= 0 ? 'STATUS: SURPLUS' : 'STATUS: DEFISIT',
    PAGE_W - MARGIN,
    y,
    8.5,
    fontBold,
    net >= 0 ? emerald : rose
  );
  y -= 10;

  const kpiGap = 8;
  const kpiW = (CONTENT_W - kpiGap * 3) / 4;
  const kpiH = 54;
  const kpis = [
    {
      label: 'Pemasukan',
      value: formatRpPdf(totalIn),
      sub: `${incomeCount} transaksi masuk`,
      bg: mintBg,
      color: emerald,
    },
    {
      label: 'Pengeluaran',
      value: formatRpPdf(totalOut),
      sub: `${expenseCount} transaksi (${expRatio.toFixed(0)}%)`,
      bg: roseBg,
      color: rose,
    },
    {
      label: 'Arus Kas Bersih',
      value: `${net >= 0 ? '+' : ''}${formatRpPdf(net)}`,
      sub: net >= 0 ? 'Sisa dana tersimpan' : 'Melebihi pemasukan',
      bg: subtleBg,
      color: net >= 0 ? emerald : rose,
    },
    {
      label: 'Rasio Tabungan',
      value: `${rate.toFixed(1)}%`,
      sub: statusLabel,
      bg: lavenderBg,
      color: lavender,
    },
  ];

  kpis.forEach((k, idx) => {
    const x = MARGIN + idx * (kpiW + kpiGap);
    page.drawRectangle({
      x,
      y: y - kpiH,
      width: kpiW,
      height: kpiH,
      color: k.bg,
    });
    page.drawText(k.label, {
      x: x + 8,
      y: y - 13,
      size: 8,
      font: fontBold,
      color: muted,
    });
    page.drawText(truncateText(k.value, 20), {
      x: x + 8,
      y: y - 30,
      size: 10.5,
      font: fontBold,
      color: k.color,
    });
    page.drawText(truncateText(k.sub, 24), {
      x: x + 8,
      y: y - 44,
      size: 7.5,
      font: fontRegular,
      color: muted,
    });
  });
  y -= kpiH + 10;

  // Cashflow stacked proportion bar
  if (totalIn > 0 || totalOut > 0) {
    const boxH = 30;
    page.drawRectangle({
      x: MARGIN,
      y: y - boxH,
      width: CONTENT_W,
      height: boxH,
      color: subtleBg,
      borderColor: border,
      borderWidth: 0.7,
    });
    page.drawText('Proporsi Penggunaan Pemasukan', {
      x: MARGIN + 8,
      y: y - 11,
      size: 8,
      font: fontBold,
      color: body,
    });
    drawRightText(
      page,
      `Keluar ${expRatio.toFixed(1)}%  |  Tersimpan ${savedRatio.toFixed(1)}%`,
      PAGE_W - MARGIN - 8,
      y - 11,
      8,
      fontBold,
      muted
    );
    const barX = MARGIN + 8;
    const barY = y - 23;
    const barW = CONTENT_W - 16;
    const barH = 6;
    page.drawRectangle({ x: barX, y: barY, width: barW, height: barH, color: border });
    if (expRatio > 0) {
      page.drawRectangle({
        x: barX,
        y: barY,
        width: (barW * expRatio) / 100,
        height: barH,
        color: rose,
      });
    }
    if (savedRatio > 0) {
      page.drawRectangle({
        x: barX + (barW * expRatio) / 100,
        y: barY,
        width: (barW * savedRatio) / 100,
        height: barH,
        color: emerald,
      });
    }
    y -= boxH + 18;
  } else {
    y -= 12;
  }

  // --- 2. REKAPITULASI KATEGORI ---
  ensureSpace(70);
  page.drawText('2. REKAPITULASI KATEGORI', {
    x: MARGIN,
    y,
    size: 10.5,
    font: fontBold,
    color: jet,
  });
  y -= 14;

  const expenseCats = report.categories.filter((c) => c.type === 'expense');
  const incomeCats = report.categories.filter((c) => c.type === 'income');

  const drawCategoryGroup = (
    label: string,
    totalVal: number,
    rows: MonthlyReportPayload['categories'],
    accent: ReturnType<typeof rgb>
  ) => {
    if (rows.length === 0) return;
    ensureSpace(30);
    page.drawText(label, { x: MARGIN, y, size: 8.5, font: fontBold, color: accent });
    drawRightText(page, formatRpPdf(totalVal), PAGE_W - MARGIN, y, 8.5, fontBold, muted);
    y -= 5;
    page.drawLine({
      start: { x: MARGIN, y },
      end: { x: PAGE_W - MARGIN, y },
      thickness: 0.7,
      color: border,
    });
    y -= 13;

    for (const row of rows) {
      ensureSpace(22);
      page.drawText(truncateText(row.category, 38), {
        x: MARGIN,
        y,
        size: 9,
        font: fontBold,
        color: jet,
      });
      drawRightText(
        page,
        formatRpPdf(row.amount),
        PAGE_W - MARGIN - 48,
        y,
        9,
        fontBold,
        jet
      );
      drawRightText(
        page,
        `${row.percent.toFixed(1)}%`,
        PAGE_W - MARGIN,
        y,
        8.5,
        fontRegular,
        muted
      );
      // Proportion bar below category
      const barY = y - 5;
      const pctClamp = Math.max(2, Math.min(100, row.percent));
      page.drawRectangle({ x: MARGIN, y: barY, width: CONTENT_W, height: 3, color: border });
      page.drawRectangle({
        x: MARGIN,
        y: barY,
        width: (CONTENT_W * pctClamp) / 100,
        height: 3,
        color: accent,
      });
      y -= 18;
    }
    y -= 4;
  };

  if (expenseCats.length === 0 && incomeCats.length === 0) {
    page.drawText('Belum ada mutasi pada periode ini.', {
      x: MARGIN,
      y,
      size: 9,
      font: fontRegular,
      color: muted,
    });
    y -= 18;
  } else {
    drawCategoryGroup('PENGELUARAN', totalOut, expenseCats, rose);
    drawCategoryGroup('PEMASUKAN', totalIn, incomeCats, emerald);
  }
  y -= 8;

  // --- 3. POSISI & KOMPOSISI ASET ---
  ensureSpace(90);
  const totalNetWorth = report.asset_snapshot.total_net_worth;
  const totalGoldVal = report.asset_snapshot.total_gold_valuation;
  const totalCashVal = Math.max(0, totalNetWorth - totalGoldVal);
  const cashPct = totalNetWorth > 0 ? (totalCashVal / totalNetWorth) * 100 : 100;
  const goldPct = totalNetWorth > 0 ? (totalGoldVal / totalNetWorth) * 100 : 0;

  page.drawText('3. POSISI & KOMPOSISI ASET', {
    x: MARGIN,
    y,
    size: 10.5,
    font: fontBold,
    color: jet,
  });
  drawRightText(
    page,
    `Tunai ${cashPct.toFixed(1)}%  |  Emas ${goldPct.toFixed(1)}%`,
    PAGE_W - MARGIN,
    y,
    8.5,
    fontBold,
    muted
  );
  y -= 9;

  // Asset composition bar
  page.drawRectangle({ x: MARGIN, y: y - 5, width: CONTENT_W, height: 5, color: border });
  if (cashPct > 0) {
    page.drawRectangle({
      x: MARGIN,
      y: y - 5,
      width: (CONTENT_W * cashPct) / 100,
      height: 5,
      color: emerald,
    });
  }
  if (goldPct > 0) {
    page.drawRectangle({
      x: MARGIN + (CONTENT_W * cashPct) / 100,
      y: y - 5,
      width: (CONTENT_W * goldPct) / 100,
      height: 5,
      color: goldAccent,
    });
  }
  y -= 17;

  page.drawText('Aset / Kantong', { x: MARGIN, y, size: 8.5, font: fontBold, color: muted });
  drawRightText(page, 'Porsi', PAGE_W - MARGIN - 105, y, 8.5, fontBold, muted);
  drawRightText(page, 'Saldo / Valuasi', PAGE_W - MARGIN, y, 8.5, fontBold, muted);
  y -= 6;
  page.drawLine({ start: { x: MARGIN, y }, end: { x: PAGE_W - MARGIN, y }, thickness: 0.8, color: border });
  y -= 13;

  for (const p of report.asset_snapshot.pockets) {
    ensureSpace(18);
    const share = totalNetWorth > 0 ? (p.balance / totalNetWorth) * 100 : 0;
    page.drawText(truncateText(p.name, 46), { x: MARGIN, y, size: 9, font: fontBold, color: body });
    drawRightText(page, `${share.toFixed(1)}%`, PAGE_W - MARGIN - 105, y, 8.5, fontRegular, muted);
    drawRightText(page, formatRpPdf(p.balance), PAGE_W - MARGIN, y, 9, fontBold, jet);
    y -= 15;
  }

  ensureSpace(40);
  page.drawRectangle({
    x: MARGIN - 4,
    y: y - 4,
    width: CONTENT_W + 8,
    height: 16,
    color: goldBg,
  });
  page.drawText(
    `Aset Emas (${report.asset_snapshot.total_gold_grams.toFixed(2)} gr)`,
    { x: MARGIN, y, size: 9, font: fontBold, color: goldDark }
  );
  drawRightText(page, `${goldPct.toFixed(1)}%`, PAGE_W - MARGIN - 105, y, 8.5, fontBold, goldDark);
  drawRightText(
    page,
    formatRpPdf(totalGoldVal),
    PAGE_W - MARGIN,
    y,
    9,
    fontBold,
    goldDark
  );
  y -= 14;

  page.drawLine({ start: { x: MARGIN, y }, end: { x: PAGE_W - MARGIN, y }, thickness: 1.2, color: jet });
  y -= 13;
  page.drawText('Total Aset Kita', { x: MARGIN, y, size: 9.5, font: fontBold, color: jet });
  drawRightText(page, '100.0%', PAGE_W - MARGIN - 105, y, 8.5, fontBold, muted);
  drawRightText(
    page,
    formatRpPdf(totalNetWorth),
    PAGE_W - MARGIN,
    y,
    10,
    fontBold,
    jet
  );
  y -= 24;

  // --- 4. RINCIAN MUTASI TRANSAKSI ---
  ensureSpace(50);
  page.drawText(`4. RINCIAN MUTASI TRANSAKSI (${report.transactions.length} ITEM)`, {
    x: MARGIN,
    y,
    size: 10.5,
    font: fontBold,
    color: jet,
  });
  y -= 14;

  const drawTxHeader = () => {
    page.drawText('Tanggal', { x: MARGIN, y, size: 8.5, font: fontBold, color: muted });
    page.drawText('Kategori', { x: MARGIN + 68, y, size: 8.5, font: fontBold, color: muted });
    page.drawText('Catatan', { x: MARGIN + 158, y, size: 8.5, font: fontBold, color: muted });
    page.drawText('Kantong', { x: MARGIN + 332, y, size: 8.5, font: fontBold, color: muted });
    drawRightText(page, 'Nominal', PAGE_W - MARGIN, y, 8.5, fontBold, muted);
    y -= 6;
    page.drawLine({ start: { x: MARGIN, y }, end: { x: PAGE_W - MARGIN, y }, thickness: 0.8, color: border });
    y -= 13;
  };

  drawTxHeader();

  if (report.transactions.length === 0) {
    page.drawText(`Tidak ada mutasi transaksi pada periode ${safeWinAnsi(report.period_label)}.`, {
      x: MARGIN,
      y,
      size: 9,
      font: fontRegular,
      color: muted,
    });
  } else {
    for (const tx of report.transactions) {
      if (y - 18 < MARGIN + 26) {
        page = pdfDoc.addPage([PAGE_W, PAGE_H]);
        y = PAGE_H - MARGIN;
        drawTxHeader();
      }

      const isIn = tx.type === 'income' || tx.type === 'transfer_in';
      const amountLabel = `${isIn ? '+' : '-'}${formatRpPdf(tx.amount)}`;

      page.drawText(safeWinAnsi(tx.transaction_date), {
        x: MARGIN,
        y,
        size: 8.5,
        font: fontRegular,
        color: body,
      });
      page.drawText(truncateText(tx.category, 17), {
        x: MARGIN + 68,
        y,
        size: 8.5,
        font: fontBold,
        color: jet,
      });
      page.drawText(truncateText(tx.notes || '-', 32), {
        x: MARGIN + 158,
        y,
        size: 8.5,
        font: fontRegular,
        color: body,
      });
      page.drawText(truncateText(tx.pocket_name || '-', 17), {
        x: MARGIN + 332,
        y,
        size: 8.5,
        font: fontRegular,
        color: body,
      });
      drawRightText(
        page,
        amountLabel,
        PAGE_W - MARGIN,
        y,
        8.5,
        fontBold,
        isIn ? emerald : rose
      );
      y -= 15;
    }
  }

  // Clean minimal footer with timestamp & page numbering
  const pages = pdfDoc.getPages();
  pages.forEach((p, idx) => {
    p.drawLine({
      start: { x: MARGIN, y: MARGIN + 10 },
      end: { x: PAGE_W - MARGIN, y: MARGIN + 10 },
      thickness: 0.6,
      color: border,
    });
    p.drawText('Celengan Kita', {
      x: MARGIN,
      y: MARGIN - 2,
      size: 8,
      font: fontBold,
      color: muted,
    });
    drawRightText(
      p,
      `Dicetak ${safeWinAnsi(report.generated_at)}  |  Halaman ${idx + 1} dari ${pages.length}`,
      PAGE_W - MARGIN,
      MARGIN - 2,
      8,
      fontRegular,
      muted
    );
  });

  return pdfDoc.save();
}
