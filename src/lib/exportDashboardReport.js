// Xuất báo cáo tổng hợp Dashboard ra file .xlsx (nhiều sheet)
// exceljs được lazy-load: chỉ tải khi người dùng bấm "Xuất báo cáo"

const COLORS = {
  amber: 'FFF59E0B',
  amberLight: 'FFFEF3C7',
  slate: 'FFF1F5F9',
  white: 'FFFFFFFF',
  slateText: 'FF334155',
};

const THIN_BORDER = {
  top: { style: 'thin', color: { argb: 'FFCBD5E1' } },
  left: { style: 'thin', color: { argb: 'FFCBD5E1' } },
  bottom: { style: 'thin', color: { argb: 'FFCBD5E1' } },
  right: { style: 'thin', color: { argb: 'FFCBD5E1' } },
};

function styleTitle(ws, row, text, span) {
  row.height = 30;
  const cell = row.getCell(1);
  cell.value = text;
  cell.font = { bold: true, size: 15, color: { argb: COLORS.white } };
  cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLORS.amber } };
  cell.alignment = { vertical: 'middle', horizontal: 'center' };
  ws.mergeCells(row.number, 1, row.number, span);
}

function styleSectionTitle(ws, row, text, span) {
  const cell = row.getCell(1);
  cell.value = text;
  cell.font = { bold: true, size: 12, color: { argb: COLORS.white } };
  cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF475569' } };
  cell.alignment = { vertical: 'middle', horizontal: 'left' };
  ws.mergeCells(row.number, 1, row.number, span);
}

function styleHeaderRow(row) {
  row.height = 22;
  row.eachCell({ includeEmpty: true }, (cell) => {
    cell.font = { bold: true, color: { argb: COLORS.white } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLORS.amber } };
    cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
    cell.border = THIN_BORDER;
  });
}

function styleDataRow(row, { zebra = false } = {}) {
  row.eachCell({ includeEmpty: true }, (cell) => {
    cell.border = THIN_BORDER;
    if (zebra) {
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLORS.slate } };
    }
    cell.alignment = { vertical: 'middle' };
  });
}

function styleTotalRow(row) {
  row.font = { bold: true };
  row.eachCell({ includeEmpty: true }, (cell) => {
    cell.border = THIN_BORDER;
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLORS.amberLight } };
  });
}

function percent(value, total) {
  return total > 0 ? value / total : 0;
}

function formatDateTime(date) {
  return date.toLocaleString('vi-VN', {
    day: '2-digit', month: '2-digit', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  });
}

/**
 * Tạo và tải file báo cáo .xlsx tổng hợp.
 *
 * @param {object} data
 * @param {object} data.stats        Kết quả useMemo của Dashboard (pageRows, languageList, artifactList, trend...)
 * @param {object} data.activeUsers  { total, byPage }
 * @param {number} data.artifactTotal Tổng số hiện vật trong hệ thống
 * @param {Array}  data.listenEvents Danh sách lượt nghe thô { artifact_code, language, created_at }
 */
export async function exportDashboardReport({ stats, activeUsers, artifactTotal, listenEvents }) {
  // Lazy-load exceljs (bundle khá lớn, không cần tải khi chỉ xem dashboard)
  const excelModule = await import('exceljs');
  let ExcelJS = excelModule.default ?? excelModule;

  // Fallback cho bundle UMD (một số cấu hình bundler chỉ gắn ExcelJS vào window)
  if (!ExcelJS?.Workbook && typeof window !== 'undefined' && window.ExcelJS?.Workbook) {
    ExcelJS = window.ExcelJS;
  }
  if (!ExcelJS?.Workbook) {
    throw new Error('Không tải được thư viện Excel (exceljs)');
  }

  const wb = new ExcelJS.Workbook();
  wb.creator = 'Museum Audio Guide';
  wb.created = new Date();

  const generatedAt = new Date();
  const totalVisits = stats.totalVisits || 0;
  const totalListens = stats.totalListens || 0;

  // ==========================================================
  // Sheet 1: Tổng quan
  // ==========================================================
  const ws1 = wb.addWorksheet('Tổng quan', {
    views: [{ showGridLines: false }],
    properties: { defaultRowHeight: 20 },
  });
  ws1.columns = [
    { width: 38 },
    { width: 24 },
    { width: 20 },
    { width: 26 },
  ];

  styleTitle(ws1, ws1.addRow([]), 'BÁO CÁO TỔNG HỢP – MUSEUM AUDIO GUIDE', 4);
  ws1.addRow([`Thời điểm xuất báo cáo: ${formatDateTime(generatedAt)}`]).getCell(1).font = { italic: true, color: { argb: COLORS.slateText } };
  ws1.addRow(['Nguồn dữ liệu: Supabase – hệ thống thuyết minh tự động bảo tàng']).getCell(1).font = { italic: true, color: { argb: COLORS.slateText } };
  ws1.addRow([]);

  styleSectionTitle(ws1, ws1.addRow([]), '1. CHỈ SỐ TỔNG QUAN', 4);
  const overviewHeader = ws1.addRow(['Chỉ số', 'Giá trị', 'Đơn vị', 'Ghi chú']);
  styleHeaderRow(overviewHeader);

  const topLangName = stats.topLanguage
    ? `${stats.topLanguage.flag} ${stats.topLanguage.name}`
    : '—';

  const overviewRows = [
    ['Tổng lượt truy cập (toàn bộ trang)', totalVisits, 'lượt', 'Cộng dồn: trang chủ + nhập mã + trình phát'],
    ['Người đang truy cập', activeUsers.total, 'người', 'Có hoạt động trong 5 phút gần nhất'],
    ['Tổng lượt nghe audio', totalListens, 'lượt', 'Ghi nhận khi audio thực sự phát'],
    ['Số hiện vật đã có lượt nghe', stats.uniqueArtifacts, 'hiện vật', `Trên tổng ${artifactTotal ?? 0} hiện vật`],
    ['Tổng số hiện vật trong hệ thống', artifactTotal ?? 0, 'hiện vật', 'Bao gồm tất cả hồ sơ AudioGuide'],
    ['Ngôn ngữ được nghe nhiều nhất', topLangName, '', stats.topLanguage ? `${stats.topLanguage.count} lượt nghe` : 'Chưa có dữ liệu'],
  ];

  overviewRows.forEach((r, i) => {
    const row = ws1.addRow(r);
    styleDataRow(row, { zebra: i % 2 === 1 });
    if (typeof r[1] === 'number') row.getCell(2).numFmt = '#,##0';
    row.getCell(2).font = { bold: true };
  });

  ws1.addRow([]);
  styleSectionTitle(ws1, ws1.addRow([]), '2. CƠ CẤU TRUY CẬP THEO TRANG', 4);
  const pageHeader = ws1.addRow(['Trang', 'Lượt truy cập', 'Tỷ lệ', 'Đang online']);
  styleHeaderRow(pageHeader);

  stats.pageRows.forEach((p, i) => {
    const row = ws1.addRow([p.label, p.visits, percent(p.visits, totalVisits), p.online]);
    styleDataRow(row, { zebra: i % 2 === 1 });
    row.getCell(2).numFmt = '#,##0';
    row.getCell(3).numFmt = '0.0%';
    row.getCell(4).numFmt = '#,##0';
  });
  const pageTotal = ws1.addRow(['Cộng', totalVisits, totalVisits > 0 ? 1 : 0, activeUsers.total]);
  pageTotal.getCell(3).numFmt = '0.0%';
  styleTotalRow(pageTotal);

  // ==========================================================
  // Sheet 2: Truy cập theo trang
  // ==========================================================
  const ws2 = wb.addWorksheet('Truy cập theo trang');
  ws2.columns = [
    { header: 'Trang', key: 'page', width: 34 },
    { header: 'Lượt truy cập', key: 'visits', width: 16 },
    { header: 'Tỷ lệ (%)', key: 'share', width: 12 },
    { header: 'Đang online', key: 'online', width: 14 },
  ];
  styleHeaderRow(ws2.getRow(1));
  ws2.views = [{ state: 'frozen', ySplit: 1 }];

  stats.pageRows.forEach((p, i) => {
    const row = ws2.addRow({
      page: p.label,
      visits: p.visits,
      share: percent(p.visits, totalVisits),
      online: p.online,
    });
    styleDataRow(row, { zebra: i % 2 === 1 });
    row.getCell('visits').numFmt = '#,##0';
    row.getCell('share').numFmt = '0.0%';
    row.getCell('online').numFmt = '#,##0';
  });
  const ws2Total = ws2.addRow({
    page: 'Cộng',
    visits: totalVisits,
    share: totalVisits > 0 ? 1 : 0,
    online: activeUsers.total,
  });
  ws2Total.getCell('share').numFmt = '0.0%';
  styleTotalRow(ws2Total);

  // ==========================================================
  // Sheet 3: Lượt nghe theo ngôn ngữ
  // ==========================================================
  const ws3 = wb.addWorksheet('Lượt nghe theo ngôn ngữ');
  ws3.columns = [
    { header: 'Mã', key: 'code', width: 8 },
    { header: 'Ngôn ngữ', key: 'name', width: 24 },
    { header: 'Lượt nghe', key: 'count', width: 14 },
    { header: 'Tỷ lệ (%)', key: 'share', width: 12 },
  ];
  styleHeaderRow(ws3.getRow(1));
  ws3.views = [{ state: 'frozen', ySplit: 1 }];

  stats.languageList.forEach((l, i) => {
    const row = ws3.addRow({
      code: l.code,
      name: `${l.flag} ${l.name}`,
      count: l.count,
      share: percent(l.count, totalListens),
    });
    styleDataRow(row, { zebra: i % 2 === 1 });
    row.getCell('count').numFmt = '#,##0';
    row.getCell('share').numFmt = '0.0%';
  });
  const ws3Total = ws3.addRow({ code: '', name: 'Cộng', count: totalListens, share: totalListens > 0 ? 1 : 0 });
  ws3Total.getCell('share').numFmt = '0.0%';
  styleTotalRow(ws3Total);

  // ==========================================================
  // Sheet 4: Lượt nghe theo hiện vật (ma trận ngôn ngữ)
  // ==========================================================
  const langCodes = stats.languageList.map(l => l.code);
  const ws4 = wb.addWorksheet('Lượt nghe theo hiện vật');
  ws4.columns = [
    { header: 'Mã hiện vật', key: 'code', width: 16 },
    { header: 'Tổng lượt nghe', key: 'total', width: 15 },
    ...langCodes.map(code => ({ header: code, key: `lang_${code}`, width: 7 })),
    { header: 'Ngôn ngữ nhiều nhất', key: 'topLang', width: 20 },
  ];
  styleHeaderRow(ws4.getRow(1));
  ws4.views = [{ state: 'frozen', ySplit: 1, xSplit: 2 }];

  stats.artifactList.forEach((a, i) => {
    const langCounts = {};
    langCodes.forEach(code => { langCounts[`lang_${code}`] = a.languages[code] || 0; });

    const topEntry = Object.entries(a.languages).sort((x, y) => y[1] - x[1])[0];
    const topLang = topEntry ? `${topEntry[0]} (${topEntry[1]})` : '—';

    const row = ws4.addRow({
      code: a.artifact_code,
      total: a.total,
      ...langCounts,
      topLang,
    });
    styleDataRow(row, { zebra: i % 2 === 1 });
    row.getCell('total').numFmt = '#,##0';
    row.getCell('total').font = { bold: true };
    langCodes.forEach(code => { row.getCell(`lang_${code}`).numFmt = '#,##0'; });
  });

  const ws4TotalValues = { code: 'Cộng', total: totalListens, topLang: '' };
  langCodes.forEach(code => {
    ws4TotalValues[`lang_${code}`] = stats.languageList.find(l => l.code === code)?.count || 0;
  });
  const ws4Total = ws4.addRow(ws4TotalValues);
  styleTotalRow(ws4Total);

  // ==========================================================
  // Sheet 5: Xu hướng 14 ngày
  // ==========================================================
  const ws5 = wb.addWorksheet('Xu hướng 14 ngày');
  ws5.columns = [
    { header: 'Ngày', key: 'date', width: 16 },
    { header: 'Lượt nghe', key: 'listens', width: 14 },
  ];
  styleHeaderRow(ws5.getRow(1));
  ws5.views = [{ state: 'frozen', ySplit: 1 }];

  stats.trend.forEach((t, i) => {
    const row = ws5.addRow(t);
    styleDataRow(row, { zebra: i % 2 === 1 });
    row.getCell('listens').numFmt = '#,##0';
  });

  // ==========================================================
  // Sheet 6: Nhật ký lượt nghe (dữ liệu thô)
  // ==========================================================
  const ws6 = wb.addWorksheet('Nhật ký lượt nghe');
  ws6.columns = [
    { header: 'Thời gian', key: 'time', width: 22 },
    { header: 'Mã hiện vật', key: 'code', width: 16 },
    { header: 'Ngôn ngữ', key: 'lang', width: 12 },
  ];
  styleHeaderRow(ws6.getRow(1));
  ws6.views = [{ state: 'frozen', ySplit: 1 }];
  ws6.autoFilter = { from: 'A1', to: 'C1' };

  (listenEvents || []).forEach((ev, i) => {
    const row = ws6.addRow({
      time: ev.created_at ? formatDateTime(new Date(ev.created_at)) : '—',
      code: ev.artifact_code,
      lang: ev.language,
    });
    styleDataRow(row, { zebra: i % 2 === 1 });
  });

  // ==========================================================
  // Tải file về máy
  // ==========================================================
  const buffer = await wb.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });

  const now = new Date();
  const stamp = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  const filename = `bao-cao-museum-audio-guide-${stamp}.xlsx`;

  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 2000);

  return filename;
}
