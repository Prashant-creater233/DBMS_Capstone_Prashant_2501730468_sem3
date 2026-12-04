const PDFDocument = require('pdfkit');

const csvCell = (v) => {
  if (v === null || v === undefined) return '';
  let s = v instanceof Date ? v.toISOString() : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`; // neutralise spreadsheet formula injection
  return `"${s.replace(/"/g, '""')}"`;
};

/** columns: [{ key, label, w? }]  rows: array of objects */
function sendReport(res, { format, filename, title, subtitle, columns, rows }) {
  if (format === 'pdf') {
    const doc = new PDFDocument({ size: 'A4', layout: 'landscape', margin: 36 });
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}.pdf"`);
    doc.pipe(res);
    doc.font('Helvetica-Bold').fontSize(18).fillColor('#0B1B3A').text(title);
    doc.font('Helvetica').fontSize(9).fillColor('#64748B')
      .text(`${subtitle || ''}  |  Generated ${new Date().toISOString().slice(0, 16).replace('T', ' ')} UTC  |  ${rows.length} row(s)`);
    const usable = doc.page.width - 72;
    const totalW = columns.reduce((a, c) => a + (c.w || 1), 0);
    const widths = columns.map((c) => ((c.w || 1) / totalW) * usable);
    let y = doc.y + 14;
    const drawRow = (vals, header, zebra) => {
      const h = 20;
      if (y + h > doc.page.height - 40) { doc.addPage(); y = 36; drawRow(columns.map((c) => c.label), true); }
      if (header) doc.rect(36, y, usable, h).fill('#0B1B3A');
      else if (zebra) doc.rect(36, y, usable, h).fill('#F1F5F9');
      let x = 36;
      vals.forEach((v, i) => {
        doc.font(header ? 'Helvetica-Bold' : 'Helvetica').fontSize(8.5).fillColor(header ? '#FFFFFF' : '#0F172A')
          .text(v == null ? '' : String(v), x + 5, y + 6, { width: widths[i] - 10, height: 10, ellipsis: true, lineBreak: false });
        x += widths[i];
      });
      y += h;
    };
    drawRow(columns.map((c) => c.label), true);
    rows.forEach((r, i) => drawRow(columns.map((c) => r[c.key]), false, i % 2 === 1));
    doc.end();
    return;
  }
  const lines = [columns.map((c) => csvCell(c.label)).join(',')];
  rows.forEach((r) => lines.push(columns.map((c) => csvCell(r[c.key])).join(',')));
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}.csv"`);
  res.send('\uFEFF' + lines.join('\r\n'));
}

module.exports = { sendReport };
