// Excel and PDF generation. Libraries are bundled in vendor/ and loaded only when needed.
import { formatRupees, formatDateShort } from './format.js';

const loaded = {};
function loadScript(src) {
  loaded[src] ||= new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = src; s.onload = resolve;
    s.onerror = () => { delete loaded[src]; reject(new Error('Could not load ' + src)); };
    document.head.appendChild(s);
  });
  return loaded[src];
}

const rupees = (paise) => paise / 100;
// jsPDF's built-in fonts cannot draw the rupee symbol, so the PDF uses "Rs."
const pdfMoney = (paise) => formatRupees(paise, { decimals: true }).replace('₹', 'Rs. ');

const INDIAN_FORMAT = '[>=10000000]##\\,##\\,##\\,##0.00;[>=100000]##\\,##\\,##0.00;##,##0.00';

export async function makeExcel(report) {
  if (!globalThis.XLSX) await loadScript('vendor/xlsx.full.min.js');
  const X = globalThis.XLSX;

  const head = [[report.title]];
  if (report.userName) head.push(['Name', report.userName]);
  head.push(['Generated on', formatDateShort(report.generatedOn)], []);
  const summary = X.utils.aoa_to_sheet([
    ...head,
    ['Category', 'Budget (₹)', 'Spent (₹)', 'Remaining (₹)', 'Status'],
    ...[...report.summaryRows, report.total].map((r) => [r.category, rupees(r.budget), rupees(r.spent), rupees(r.remaining), r.status]),
  ]);
  summary['!cols'] = [{ wch: 24 }, { wch: 16 }, { wch: 16 }, { wch: 16 }, { wch: 22 }];
  const first = head.length + 1; // 0-based index of first data row
  for (let r = first; r < first + report.summaryRows.length + 1; r++) {
    for (const col of ['B', 'C', 'D']) {
      const cell = summary[col + (r + 1)];
      if (cell) cell.z = INDIAN_FORMAT;
    }
  }

  const rows = report.expenseRows.map((e) => [
    formatDateShort(e.date), e.category, e.method, e.note, rupees(e.amountPaise)]);
  const expenses = X.utils.aoa_to_sheet([['Date', 'Category', 'Method', 'Note', 'Amount (₹)'], ...rows]);
  expenses['!cols'] = [{ wch: 14 }, { wch: 18 }, { wch: 10 }, { wch: 36 }, { wch: 16 }];
  rows.forEach((_, i) => { const c = expenses['E' + (i + 2)]; if (c) c.z = INDIAN_FORMAT; });

  const wb = X.utils.book_new();
  X.utils.book_append_sheet(wb, summary, 'Summary');
  X.utils.book_append_sheet(wb, expenses, 'Expenses');
  const data = X.write(wb, { bookType: 'xlsx', type: 'array' });
  return new Blob([data], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
}

export async function makePdf(report) {
  if (!globalThis.jspdf) await loadScript('vendor/jspdf.umd.min.js');
  if (!globalThis.jspdf.jsPDF.API.autoTable) await loadScript('vendor/jspdf.plugin.autotable.min.js');
  const doc = new globalThis.jspdf.jsPDF({ unit: 'pt', format: 'a4' });
  const table = (opts) => (doc.autoTable ? doc.autoTable(opts) : globalThis.jspdf.autoTable(doc, opts));
  const theme = { headStyles: { fillColor: [15, 118, 110] }, styles: { fontSize: 10 }, margin: { left: 40, right: 40 } };

  doc.setFontSize(18); doc.setFont(undefined, 'bold');
  doc.text(report.title, 40, 50);
  doc.setFontSize(10); doc.setFont(undefined, 'normal');
  doc.text([report.userName && `Name: ${report.userName}`, `Generated on ${formatDateShort(report.generatedOn)}`]
    .filter(Boolean), 40, 68);

  const right = { halign: 'right' };
  table({
    ...theme, startY: report.userName ? 100 : 88,
    head: [['Category', 'Budget', 'Spent', 'Remaining', 'Status']],
    body: [...report.summaryRows, report.total].map((r) => [
      r.category, pdfMoney(r.budget), pdfMoney(r.spent), pdfMoney(r.remaining), r.status]),
    columnStyles: { 1: right, 2: right, 3: right, 4: { cellWidth: 100 } },
    styles: { fontSize: 9, cellPadding: 4 },
    didParseCell: (d) => {
      if (d.section === 'head' && d.column.index > 0 && d.column.index < 4) d.cell.styles.halign = 'right';
      if (d.section === 'body' && d.row.index === report.summaryRows.length) d.cell.styles.fontStyle = 'bold';
    },
  });

  const y = (doc.lastAutoTable?.finalY ?? 200) + 28;
  doc.setFontSize(13); doc.setFont(undefined, 'bold');
  doc.text('All expenses', 40, y);
  table({
    ...theme, startY: y + 8,
    head: [['Date', 'Category', 'Method', 'Note', 'Amount']],
    body: report.expenseRows.length
      ? report.expenseRows.map((e) => [formatDateShort(e.date), e.category, e.method, e.note, pdfMoney(e.amountPaise)])
      : [['No expenses this month', '', '', '', '']],
    columnStyles: { 4: right },
    didParseCell: (d) => { if (d.section === 'head' && d.column.index === 4) d.cell.styles.halign = 'right'; },
  });
  return doc.output('blob');
}
