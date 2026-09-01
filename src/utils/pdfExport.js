import { jsPDF } from 'jspdf';
import { getLocalCertificateSettings, DEFAULT_SAMPLE_SIGNATURE } from '../firebase';

function formatDate(value) {
  if (!value) return '\u2014';
  const date = value?.toDate ? value.toDate() : new Date(value);
  if (Number.isNaN(date.getTime())) return '\u2014';
  return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
}

/**
 * Loads an image from a URL or data URI and converts to a PNG DataURL for jsPDF.
 */
async function loadSignatureAsDataUrl(url) {
  if (!url) return null;
  if (url.startsWith('data:image/png') || url.startsWith('data:image/jpeg')) {
    return url;
  }
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'Anonymous';
    img.onload = () => {
      try {
        const c = document.createElement('canvas');
        c.width = img.naturalWidth || img.width || 320;
        c.height = img.naturalHeight || img.height || 90;
        const ctx = c.getContext('2d');
        ctx.drawImage(img, 0, 0);
        resolve(c.toDataURL('image/png'));
      } catch (err) {
        console.warn('Canvas conversion note for signature:', err?.message);
        resolve(url);
      }
    };
    img.onerror = () => {
      console.warn('Could not load signature image URL:', url);
      resolve(null);
    };
    img.src = url;
  });
}

export async function exportCertificateAsPdf(record, customSettings = null) {
  const settings = customSettings || getLocalCertificateSettings();

  // A4 Landscape: 297mm x 210mm
  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4',
  });

  const width = doc.internal.pageSize.getWidth();
  const height = doc.internal.pageSize.getHeight();

  // Background: Light parchment
  doc.setFillColor(250, 246, 234);
  doc.rect(0, 0, width, height, 'F');

  // Outer gold border
  doc.setDrawColor(184, 147, 58);
  doc.setLineWidth(0.8);
  doc.rect(10, 10, width - 20, height - 20);

  // Inner hairline border
  doc.setDrawColor(27, 42, 69);
  doc.setLineWidth(0.2);
  doc.rect(13, 13, width - 26, height - 26);

  // Header Church Name & Diocese
  doc.setFont('times', 'italic');
  doc.setFontSize(11);
  doc.setTextColor(27, 42, 69);
  doc.text(settings.churchName || 'The Anglican Church', width / 2, 26, { align: 'center' });

  if (settings.dioceseName) {
    doc.setFont('times', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(100, 100, 100);
    doc.text(settings.dioceseName, width / 2, 31, { align: 'center' });
  }

  // Certificate Title
  doc.setFont('times', 'bold');
  doc.setFontSize(23);
  doc.setTextColor(27, 42, 69);
  doc.text(settings.certificateTitle || 'Certificate of Holy Baptism', width / 2, 40, { align: 'center' });

  // Gold divider
  doc.setDrawColor(184, 147, 58);
  doc.setLineWidth(0.5);
  doc.line(width / 2 - 32, 44, width / 2 + 32, 44);

  // Body Narrative
  doc.setFont('times', 'normal');
  doc.setFontSize(11);
  doc.setTextColor(37, 33, 24);
  doc.text(settings.certifyText || 'This is to certify that', width / 2, 56, { align: 'center' });

  // Full name
  doc.setFont('times', 'bolditalic');
  doc.setFontSize(22);
  doc.setTextColor(107, 31, 42); // wine
  doc.text(record.fullName || '\u2014', width / 2, 68, { align: 'center' });

  // Narrative text
  doc.setFont('times', 'normal');
  doc.setFontSize(11);
  doc.setTextColor(37, 33, 24);

  const birthText = `born ${formatDate(record.dateOfBirth)}${
    record.placeOfBirth ? ' in ' + record.placeOfBirth : ''
  }, was baptized according to the rites`;
  doc.text(birthText, width / 2, 79, { align: 'center' });

  const riteText = `of the Anglican Church on ${formatDate(record.dateOfBaptism)}${
    record.placeOfBaptism ? ' at ' + record.placeOfBaptism : ''
  }.`;
  doc.text(riteText, width / 2, 85, { align: 'center' });

  // Grid details
  const startY = 104;
  const col1X = 40;
  const col2X = width / 2 + 10;
  const rowGap = 15;

  function renderField(x, y, label, value) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(100, 100, 100);
    doc.text(label.toUpperCase(), x, y);

    doc.setFont('times', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(37, 33, 24);
    doc.text(value || '\u2014', x, y + 5);
  }

  renderField(col1X, startY, "Father's Name", record.fatherName);
  renderField(col2X, startY, "Mother's Name", record.motherName);

  renderField(col1X, startY + rowGap, 'Officiant', record.officiant || settings.officiantName);
  renderField(col2X, startY + rowGap, 'Registry No.', record.registryNumber);

  // Footer: Code and Officiant Signature
  const footerY = height - 25;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(100, 100, 100);
  doc.text('RECORD CODE', col1X, footerY - 5);

  doc.setFont('times', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(27, 42, 69);
  doc.text(record.accessCode || '\u2014', col1X, footerY + 1);

  // Officiant Signature Image Rendering
  const signatureUrl =
    record.signatureUrl || settings.officiantSignatureUrl || DEFAULT_SAMPLE_SIGNATURE;

  if (settings.showSignature !== false && signatureUrl) {
    try {
      const signatureData = await loadSignatureAsDataUrl(signatureUrl);
      if (signatureData) {
        // Place signature image neatly above signature line
        doc.addImage(signatureData, 'PNG', col2X + 12, footerY - 14, 46, 13, undefined, 'FAST');
      }
    } catch (sigErr) {
      console.warn('PDF signature embedding notice:', sigErr?.message);
    }
  }

  // Signature line
  doc.setDrawColor(27, 42, 69);
  doc.setLineWidth(0.3);
  doc.line(col2X, footerY, col2X + 70, footerY);

  doc.setFont('times', 'italic');
  doc.setFontSize(9);
  doc.setTextColor(100, 100, 100);
  const signatureLabel =
    settings.registrarTitle ||
    (record.officiant ? `${record.officiant} (Officiant)` : 'Officiant / Registrar Signature');
  doc.text(signatureLabel, col2X + 35, footerY + 5, { align: 'center' });

  // Save
  const fileSafeName = (record.fullName || 'baptism-record')
    .replace(/[^a-z0-9]+/gi, '-')
    .toLowerCase();
  doc.save(`${fileSafeName}-${record.accessCode || 'certificate'}.pdf`);

  return true;
}
