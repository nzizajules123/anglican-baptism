import { useState, useEffect } from 'react';
import { Download, ArrowLeft, Stamp, CheckCircle2, Loader2 } from 'lucide-react';
import { exportCertificateAsPdf } from '../utils/pdfExport';
import {
  subscribeToCertificateSettings,
  getLocalCertificateSettings,
  DEFAULT_SAMPLE_SIGNATURE,
} from '../firebase';

function formatDate(value) {
  if (!value) return '\u2014';
  const date = value?.toDate ? value.toDate() : new Date(value);
  if (Number.isNaN(date.getTime())) return '\u2014';
  return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
}

function DetailField({ label, value }) {
  return (
    <div>
      <p className="font-sans text-[10px] sm:text-[11px] tracking-[0.14em] text-navy/60 uppercase">{label}</p>
      <p className="font-display text-base sm:text-xl text-ink mt-0.5 break-words">{value || '\u2014'}</p>
    </div>
  );
}

export default function CertificateCard({ record, onBack }) {
  const [downloading, setDownloading] = useState(false);
  const [downloaded, setDownloaded] = useState(false);
  const [settings, setSettings] = useState(getLocalCertificateSettings());

  useEffect(() => {
    const unsub = subscribeToCertificateSettings((updated) => {
      setSettings(updated);
    });
    return () => {
      if (unsub) unsub();
    };
  }, []);

  async function handleDownload() {
    setDownloading(true);
    try {
      await exportCertificateAsPdf(record, settings);
      setDownloaded(true);
      setTimeout(() => setDownloaded(false), 4000);
    } catch (err) {
      console.error('Download PDF error:', err);
      alert('Could not generate PDF. Please try again.');
    } finally {
      setDownloading(false);
    }
  }

  const signatureUrl =
    record.signatureUrl || settings.officiantSignatureUrl || DEFAULT_SAMPLE_SIGNATURE;

  return (
    <div className="w-full max-w-3xl mx-auto px-1 sm:px-0">
      <button
        onClick={onBack}
        className="font-sans text-sm text-navy/70 hover:text-navy flex items-center gap-1.5 mb-4 sm:mb-5 transition-colors cursor-pointer"
      >
        <ArrowLeft size={15} strokeWidth={2} />
        <span>Look up another code</span>
      </button>

      <div className="relative bg-parchment-50 border border-gold/40 shadow-[0_1px_0_0_rgba(184,147,58,0.4),0_18px_40px_-20px_rgba(27,42,69,0.5)] px-4 py-7 sm:px-10 sm:py-12 md:px-14 md:py-14 overflow-hidden">
        {/* Double engraved border */}
        <div className="pointer-events-none absolute inset-2 sm:inset-3 border border-gold/30" />

        <div className="text-center">
          <p className="font-body italic text-xs sm:text-sm text-navy/70">
            {settings.churchName || 'The Anglican Church'}
          </p>
          {settings.dioceseName && (
            <p className="font-sans text-[10px] sm:text-[11px] uppercase tracking-wider text-navy/50 mt-0.5">
              {settings.dioceseName}
            </p>
          )}
          <h1 className="font-display font-semibold text-2xl sm:text-3xl md:text-4xl text-navy mt-1">
            {settings.certificateTitle || 'Certificate of Holy Baptism'}
          </h1>
          <div className="rule-gold w-32 sm:w-40 mx-auto mt-3 sm:mt-4" />
        </div>

        <div className="text-center mt-6 sm:mt-8">
          <p className="font-body text-xs sm:text-sm text-ink/80">{settings.certifyText || 'This is to certify that'}</p>
          <p className="font-display italic font-semibold text-2xl sm:text-3xl md:text-[2.5rem] text-wine mt-1.5 sm:mt-2 leading-tight break-words">
            {record.fullName}
          </p>
          <p className="font-body text-xs sm:text-sm text-ink/80 mt-2.5 sm:mt-3 max-w-xl mx-auto leading-relaxed px-2 sm:px-0">
            born {formatDate(record.dateOfBirth)}
            {record.placeOfBirth ? ` in ${record.placeOfBirth}` : ''}, was baptized according to the rites of
            the Anglican Church on <span className="text-ink font-medium">{formatDate(record.dateOfBaptism)}</span>
            {record.placeOfBaptism ? ` at ${record.placeOfBaptism}` : ''}.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-4 sm:gap-y-6 mt-8 sm:mt-10 max-w-lg mx-auto px-3 sm:px-0 text-left">
          <DetailField label="Father's Name" value={record.fatherName} />
          <DetailField label="Mother's Name" value={record.motherName} />
          <DetailField label="Officiant" value={record.officiant || settings.officiantName} />
          <DetailField label="Registry No." value={record.registryNumber} />
        </div>

        {/* Bottom Section: Record Code & Officiant Signature + Seal */}
        <div className="flex flex-col sm:flex-row gap-6 items-center sm:items-end justify-between mt-10 sm:mt-12 pt-6 border-t border-navy/10 text-center sm:text-left">
          {/* Record Code */}
          <div className="font-sans text-xs text-ink/50 order-1 sm:order-none">
            <p className="tracking-[0.14em] uppercase text-[10px] sm:text-xs">Record Code</p>
            <p className="font-display text-base sm:text-lg text-navy mt-0.5 font-semibold">{record.accessCode}</p>
          </div>

          {/* Officiant Signature Section */}
          <div className="flex flex-col items-center justify-end text-center order-3 sm:order-none">
            {settings.showSignature !== false && signatureUrl && (
              <div className="h-10 sm:h-12 flex items-center justify-center -mb-1">
                <img
                  src={signatureUrl}
                  alt="Officiant Signature"
                  className="max-h-9 sm:max-h-11 max-w-[140px] sm:max-w-[150px] object-contain mix-blend-multiply select-none"
                  crossOrigin="anonymous"
                />
              </div>
            )}
            <div className="w-40 sm:w-44 border-t border-navy/30 pt-1">
              <p className="font-body italic text-xs text-ink/70 truncate">
                {record.officiant
                  ? `${record.officiant}`
                  : settings.registrarTitle || 'Officiant / Registrar Signature'}
              </p>
              <p className="font-sans text-[10px] text-navy/50 uppercase tracking-wider truncate">
                {settings.officiantTitle || 'Officiating Minister'}
              </p>
            </div>
          </div>

          {/* Parish Registry Seal Stamp */}
          <div className="flex justify-center sm:justify-end order-2 sm:order-none">
            <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-full border-2 border-wine/70 flex items-center justify-center text-wine relative shrink-0">
              <div className="absolute inset-1 sm:inset-1.5 rounded-full border border-wine/40" />
              <Stamp size={20} strokeWidth={1.5} />
            </div>
          </div>
        </div>
      </div>

      <div className="mt-6 flex flex-col sm:flex-row items-center justify-center gap-3 px-2">
        <button
          onClick={handleDownload}
          disabled={downloading}
          className="w-full sm:w-auto font-sans font-medium text-sm bg-navy text-parchment-50 px-7 py-3.5 flex items-center justify-center gap-2 hover:bg-navy-dark disabled:opacity-50 transition-colors shadow-xs cursor-pointer"
        >
          {downloading ? (
            <>
              <Loader2 size={16} strokeWidth={2} className="animate-spin" />
              <span>Generating Official PDF...</span>
            </>
          ) : downloaded ? (
            <>
              <CheckCircle2 size={16} strokeWidth={2} className="text-emerald-300" />
              <span>Certificate Downloaded</span>
            </>
          ) : (
            <>
              <Download size={16} strokeWidth={2} />
              <span>Download certificate (PDF)</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
}
