import { Download, ArrowLeft, Stamp } from 'lucide-react';
import { exportCertificateAsPdf } from '../utils/pdfExport';

function formatDate(value) {
  if (!value) return '\u2014';
  const date = value?.toDate ? value.toDate() : new Date(value);
  if (Number.isNaN(date.getTime())) return '\u2014';
  return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
}

function DetailField({ label, value }) {
  return (
    <div>
      <p className="font-sans text-[11px] tracking-[0.14em] text-navy/60 uppercase">{label}</p>
      <p className="font-display text-xl text-ink mt-0.5">{value || '\u2014'}</p>
    </div>
  );
}

export default function CertificateCard({ record, onBack }) {
  return (
    <div className="w-full max-w-3xl mx-auto">
      <button
        onClick={onBack}
        className="font-sans text-sm text-navy/70 hover:text-navy flex items-center gap-1.5 mb-5 transition-colors"
      >
        <ArrowLeft size={15} strokeWidth={2} />
        Look up another code
      </button>

      <div className="relative bg-parchment-50 border border-gold/40 shadow-[0_1px_0_0_rgba(184,147,58,0.4),0_18px_40px_-20px_rgba(27,42,69,0.5)] px-8 py-10 sm:px-14 sm:py-14">
        {/* Double engraved border */}
        <div className="pointer-events-none absolute inset-3 border border-gold/30" />

        <div className="text-center">
          <p className="font-body italic text-sm text-navy/70">The Anglican Church</p>
          <h1 className="font-display font-semibold text-3xl sm:text-4xl text-navy mt-1">
            Certificate of Holy Baptism
          </h1>
          <div className="rule-gold w-40 mx-auto mt-4" />
        </div>

        <div className="text-center mt-8">
          <p className="font-body text-ink/80">This is to certify that</p>
          <p className="font-display italic font-semibold text-3xl sm:text-[2.5rem] text-wine mt-2 leading-tight">
            {record.fullName}
          </p>
          <p className="font-body text-ink/80 mt-3 max-w-xl mx-auto leading-relaxed">
            born {formatDate(record.dateOfBirth)}
            {record.placeOfBirth ? ` in ${record.placeOfBirth}` : ''}, was baptized according to the rites of
            the Anglican Church on <span className="text-ink font-medium">{formatDate(record.dateOfBaptism)}</span>
            {record.placeOfBaptism ? ` at ${record.placeOfBaptism}` : ''}.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-x-8 gap-y-6 mt-10 max-w-lg mx-auto">
          <DetailField label="Father's Name" value={record.fatherName} />
          <DetailField label="Mother's Name" value={record.motherName} />
          <DetailField label="Officiant" value={record.officiant} />
          <DetailField label="Registry No." value={record.registryNumber} />
        </div>

        <div className="flex items-end justify-between mt-12 pt-6 border-t border-navy/10">
          <div className="font-sans text-xs text-ink/50">
            <p className="tracking-[0.14em] uppercase">Record Code</p>
            <p className="font-display text-lg text-navy mt-0.5">{record.accessCode}</p>
          </div>

          <div className="w-16 h-16 rounded-full border-2 border-wine/70 flex items-center justify-center text-wine relative shrink-0">
            <div className="absolute inset-1.5 rounded-full border border-wine/40" />
            <Stamp size={22} strokeWidth={1.5} />
          </div>
        </div>
      </div>

      <button
        onClick={() => exportCertificateAsPdf(record)}
        className="mt-6 w-full sm:w-auto sm:mx-auto sm:flex font-sans font-medium text-sm bg-navy text-parchment-50 px-6 py-3.5 flex items-center justify-center gap-2 hover:bg-navy-dark transition-colors"
      >
        <Download size={16} strokeWidth={2} />
        Download as PDF
      </button>
    </div>
  );
}
