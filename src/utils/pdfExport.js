import { jsPDF } from 'jspdf';

function formatDate(value) {
  if (!value) return '\u2014';
  const date = value?.toDate ? value.toDate() : new Date(value);
  if (Number.isNaN(date.getTime())) return '\u2014';
  return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
}

/**
 * Renders a baptism certificate as a landscape A4 PDF and triggers a download.
 * @param {object} record - baptism record fields (fullName, dateOfBirth, dateOfBaptism, ...)
 */
export function exportCertificateAsPdf(record) {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();

  const navy = [27, 42, 69];
  const gold = [184, 147, 58];
  const wine = [107, 31, 42];
  const ink = [37, 33, 24];

  // Parchment background
  doc.setFillColor(250, 246, 234);
  doc.rect(0, 0, pageWidth, pageHeight, 'F');

  // Outer engraved border
  doc.setDrawColor(...gold);
  doc.setLineWidth(2);
  doc.rect(24, 24, pageWidth - 48, pageHeight - 48);
  doc.setLineWidth(0.75);
  doc.rect(32, 32, pageWidth - 64, pageHeight - 64);

  // Corner flourish marks
  const cornerSize = 16;
  doc.setDrawColor(...navy);
  [
    [24, 24, 1, 1],
    [pageWidth - 24, 24, -1, 1],
    [24, pageHeight - 24, 1, -1],
    [pageWidth - 24, pageHeight - 24, -1, -1],
  ].forEach(([x, y, dx, dy]) => {
    doc.line(x, y, x + cornerSize * dx, y);
    doc.line(x, y, x, y + cornerSize * dy);
  });

  const centerX = pageWidth / 2;

  // Heading
  doc.setTextColor(...navy);
  doc.setFont('times', 'italic');
  doc.setFontSize(13);
  doc.text('The Anglican Church', centerX, 78, { align: 'center' });

  doc.setFont('times', 'bold');
  doc.setFontSize(30);
  doc.text('Certificate of Holy Baptism', centerX, 108, { align: 'center' });

  doc.setDrawColor(...gold);
  doc.setLineWidth(1);
  doc.line(centerX - 110, 122, centerX + 110, 122);

  // Body text
  doc.setTextColor(...ink);
  doc.setFont('times', 'normal');
  doc.setFontSize(13);
  doc.text('This is to certify that', centerX, 160, { align: 'center' });

  doc.setFont('times', 'bolditalic');
  doc.setFontSize(26);
  doc.setTextColor(...wine);
  doc.text(record.fullName || '\u2014', centerX, 196, { align: 'center' });

  doc.setTextColor(...ink);
  doc.setFont('times', 'normal');
  doc.setFontSize(13);
  doc.text(
    `born ${formatDate(record.dateOfBirth)}${record.placeOfBirth ? ' in ' + record.placeOfBirth : ''}, was baptized`,
    centerX,
    222,
    { align: 'center' }
  );
  doc.text(
    `according to the rites of the Anglican Church on ${formatDate(record.dateOfBaptism)}`,
    centerX,
    242,
    { align: 'center' }
  );
  if (record.placeOfBaptism) {
    doc.text(`at ${record.placeOfBaptism}`, centerX, 262, { align: 'center' });
  }

  // Two-column details block
  const colLeftX = centerX - 210;
  const colRightX = centerX + 30;
  let rowY = 300;
  const lineGap = 22;

  function detailRow(x, label, value) {
    doc.setFont('times', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(...navy);
    doc.text(label.toUpperCase(), x, rowY);
    doc.setFont('times', 'normal');
    doc.setFontSize(12);
    doc.setTextColor(...ink);
    doc.text(value || '\u2014', x, rowY + 15);
  }

  detailRow(colLeftX, "Father's Name", record.fatherName);
  detailRow(colRightX, "Mother's Name", record.motherName);
  rowY += lineGap + 20;
  detailRow(colLeftX, 'Officiant', record.officiant);
  detailRow(colRightX, 'Registry No.', record.registryNumber);

  // Access code seal (bottom right)
  const sealX = pageWidth - 110;
  const sealY = pageHeight - 118;
  doc.setDrawColor(...wine);
  doc.setLineWidth(1.5);
  doc.circle(sealX, sealY, 44);
  doc.setLineWidth(0.5);
  doc.circle(sealX, sealY, 38);
  doc.setFont('times', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(...wine);
  doc.text('RECORD CODE', sealX, sealY - 6, { align: 'center' });
  doc.setFontSize(13);
  doc.text(record.accessCode || '\u2014', sealX, sealY + 10, { align: 'center' });

  // Signature line (bottom left)
  doc.setDrawColor(...ink);
  doc.setLineWidth(0.75);
  doc.line(70, pageHeight - 100, 260, pageHeight - 100);
  doc.setFont('times', 'italic');
  doc.setFontSize(10);
  doc.setTextColor(...ink);
  doc.text('Officiating Minister', 70, pageHeight - 86);

  doc.line(70, pageHeight - 60, 260, pageHeight - 60);
  doc.text('Date Issued', 70, pageHeight - 46);
  doc.setFont('times', 'normal');
  doc.text(formatDate(new Date()), 74, pageHeight - 68);

  const fileSafeName = (record.fullName || 'baptism-certificate').replace(/[^a-z0-9]+/gi, '-').toLowerCase();
  doc.save(`${fileSafeName}-${record.accessCode || 'certificate'}.pdf`);
}
