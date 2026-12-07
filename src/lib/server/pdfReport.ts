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
  const goldDark = rgb(0.471, 0.208, 0.059);
  const border = rgb(0.91, 0.925, 0.957);
  const subtleBg = rgb(0.945, 0.957, 0.976);
  const mintBg = rgb(0.941, 0.992, 0.957);
  const roseBg = rgb(1, 0.945, 0.949);
  const lavenderBg = rgb(0.961, 0.969, 1);
  const goldBg = rgb(1, 0.984, 0.922);

  let page: PDFPage = pdfDoc.addPage([PAGE_W, PAGE_H]);
  let y = PAGE_H - MARGIN;

  const ensureSpace = (needed: number) => {
    if (y - needed < MARGIN + 24) {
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

  // --- HEADER ---
  const white = rgb(1, 1, 1);
  const logoSize = 28;
  const logoY = y - 16;

  // Brand logo box (matching Sidebar money icon)
  page.drawRectangle({
    x: MARGIN,
    y: logoY,
    width: logoSize,
    height: logoSize,
    color: jet,
  });
  // Top bill accent line
  page.drawLine({
    start: { x: MARGIN + 8, y: logoY + 21 },
    end: { x: MARGIN + 20, y: logoY + 21 },
    thickness: 1.4,
    color: white,
  });
  // Main banknote outline
  page.drawRectangle({
    x: MARGIN + 5,
    y: logoY + 7,
    width: 18,
    height: 11,
    borderColor: white,
    borderWidth: 1.4,
  });
  // Center coin
  page.drawCircle({
    x: MARGIN + 14,
    y: logoY + 12.5,
    size: 2.3,
    borderColor: white,
    borderWidth: 1.3,
  });

  const brandTextX = MARGIN + logoSize + 9;
  page.drawText('Celengan Kita', {
    x: brandTextX,
    y: logoY + 15,
    size: 14,
    font: fontBold,
    color: jet,
  });
  page.drawText('Tabungan Keluarga', {
    x: brandTextX,
    y: logoY + 3,
    size: 8.5,
    font: fontBold,
    color: lavender,
  });

  y = logoY - 14;

  page.drawText('LAPORAN KEUANGAN BULANAN', {
    x: MARGIN,
    y,
    size: 9.5,
    font: fontBold,
    color: lavender,
  });
  drawRightText(page, 'Arsip Laporan Keluarga', PAGE_W - MARGIN, y + 12, 9.5, fontBold, jet);
  drawRightText(
    page,
    `Dicetak: ${safeWinAnsi(report.generated_at)}`,
    PAGE_W - MARGIN,
    y,
    8.5,
    fontRegular,
    muted
  );
  y -= 14;

  page.drawText(`Periode: ${safeWinAnsi(report.period_label)}`, {
    x: MARGIN,
    y,
    size: 10,
    font: fontBold,
    color: body,
  });
  drawRightText(
    page,
    `Laporan_Celengan_Kita_${report.period}.pdf`,
    PAGE_W - MARGIN,
    y,
    8,
    fontRegular,
    muted
  );
  y -= 12;

  page.drawLine({
    start: { x: MARGIN, y },
    end: { x: PAGE_W - MARGIN, y },
    thickness: 1.5,
    color: jet,
  });
  y -= 20;

  // --- 1. RINGKASAN ARUS KAS ---
  page.drawText('1. RINGKASAN ARUS KAS', {
    x: MARGIN,
    y,
    size: 10.5,
    font: fontBold,
    color: jet,
  });
  y -= 10;

  const kpiGap = 8;
  const kpiW = (CONTENT_W - kpiGap * 3) / 4;
  const kpiH = 44;
  const kpis = [
    {
      label: 'Pemasukan',
      value: formatRpPdf(report.summary.total_income),
      bg: mintBg,
      color: emerald,
    },
    {
      label: 'Pengeluaran',
      value: formatRpPdf(report.summary.total_expense),
      bg: roseBg,
      color: rose,
    },
    {
      label: 'Net Cashflow',
      value: `${report.summary.net_cashflow >= 0 ? '+' : ''}${formatRpPdf(report.summary.net_cashflow)}`,
      bg: subtleBg,
      color: jet,
    },
    {
      label: 'Savings Rate',
      value: `${report.summary.savings_rate_percent.toFixed(1)}%`,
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
      y: y - 14,
      size: 8.5,
      font: fontBold,
      color: muted,
    });
    page.drawText(truncateText(k.value, 20), {
      x: x + 8,
      y: y - 32,
      size: 10.5,
      font: fontBold,
      color: k.color,
    });
  });
  y -= kpiH + 22;

  // --- 2. REKAPITULASI PER KATEGORI ---
  ensureSpace(60);
  page.drawText('2. REKAPITULASI PER KATEGORI', {
    x: MARGIN,
    y,
    size: 10.5,
    font: fontBold,
    color: jet,
  });
  y -= 14;

  page.drawText('Kategori', { x: MARGIN, y, size: 8.5, font: fontBold, color: muted });
  drawRightText(page, 'Nominal', PAGE_W - MARGIN - 65, y, 8.5, fontBold, muted);
  drawRightText(page, 'Porsi', PAGE_W - MARGIN, y, 8.5, fontBold, muted);
  y -= 6;
  page.drawLine({ start: { x: MARGIN, y }, end: { x: PAGE_W - MARGIN, y }, thickness: 0.8, color: border });
  y -= 13;

  if (report.categories.length === 0) {
    page.drawText('Belum ada mutasi pada periode ini.', {
      x: MARGIN,
      y,
      size: 9,
      font: fontRegular,
      color: muted,
    });
    y -= 16;
  } else {
    for (const row of report.categories) {
      ensureSpace(18);
      const tag = row.type === 'income' ? '[Masuk] ' : '[Keluar] ';
      page.drawText(truncateText(`${tag}${row.category}`, 45), {
        x: MARGIN,
        y,
        size: 9,
        font: fontBold,
        color: row.type === 'income' ? emerald : rose,
      });
      drawRightText(
        page,
        formatRpPdf(row.amount),
        PAGE_W - MARGIN - 65,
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
        9,
        fontRegular,
        muted
      );
      y -= 15;
    }
  }
  y -= 10;

  // --- 3. POSISI ASET (SNAPSHOT) ---
  ensureSpace(70);
  page.drawText('3. POSISI ASET (SNAPSHOT)', {
    x: MARGIN,
    y,
    size: 10.5,
    font: fontBold,
    color: jet,
  });
  y -= 14;

  page.drawText('Aset / Kantong', { x: MARGIN, y, size: 8.5, font: fontBold, color: muted });
  drawRightText(page, 'Saldo / Valuasi', PAGE_W - MARGIN, y, 8.5, fontBold, muted);
  y -= 6;
  page.drawLine({ start: { x: MARGIN, y }, end: { x: PAGE_W - MARGIN, y }, thickness: 0.8, color: border });
  y -= 13;

  for (const p of report.asset_snapshot.pockets) {
    ensureSpace(18);
    page.drawText(truncateText(p.name, 50), { x: MARGIN, y, size: 9, font: fontBold, color: body });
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
  drawRightText(
    page,
    formatRpPdf(report.asset_snapshot.total_gold_valuation),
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
  drawRightText(
    page,
    formatRpPdf(report.asset_snapshot.total_net_worth),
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
      if (y - 18 < MARGIN + 24) {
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

  // Footers with page numbering
  const pages = pdfDoc.getPages();
  pages.forEach((p, idx) => {
    p.drawLine({
      start: { x: MARGIN, y: MARGIN + 10 },
      end: { x: PAGE_W - MARGIN, y: MARGIN + 10 },
      thickness: 0.6,
      color: border,
    });
    p.drawText('Celengan Kita - Laporan Keuangan Keluarga', {
      x: MARGIN,
      y: MARGIN - 2,
      size: 8,
      font: fontRegular,
      color: muted,
    });
    drawRightText(
      p,
      `Halaman ${idx + 1} dari ${pages.length}`,
      PAGE_W - MARGIN,
      MARGIN - 2,
      8,
      fontRegular,
      muted
    );
  });

  return pdfDoc.save();
}
