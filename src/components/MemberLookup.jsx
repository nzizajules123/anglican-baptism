import { useState } from 'react';
import { Search, ShieldCheck, AlertCircle, Loader2, PhoneCall, HelpCircle } from 'lucide-react';
import { getBaptismRecordByCode } from '../firebase';
import CertificateCard from './CertificateCard';
import ForgotCodeModal from './ForgotCodeModal';

export default function MemberLookup() {
  const [digits, setDigits] = useState('');
  const [status, setStatus] = useState('idle'); // idle | loading | error
  const [errorMessage, setErrorMessage] = useState('');
  const [record, setRecord] = useState(null);
  const [showForgotModal, setShowForgotModal] = useState(false);

  function handleInputChange(e) {
    const rawVal = e.target.value;
    // Extract only digits from user input or pasted text (e.g., handles "EAR-0001" or "0001")
    const numericOnly = rawVal.replace(/\D/g, '').slice(0, 8);
    setDigits(numericOnly);
    if (status === 'error') {
      setStatus('idle');
      setErrorMessage('');
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!digits.trim()) return;

    setStatus('loading');
    setErrorMessage('');

    const fullCode = `EAR-${digits.trim()}`;

    try {
      const data = await getBaptismRecordByCode(fullCode);
      setRecord(data);
      setStatus('idle');
    } catch (err) {
      setStatus('error');
      setErrorMessage(
        err?.message || `No baptism record was found for EAR-${digits}. Please check your certificate code.`
      );
    }
  }

  function handleBack() {
    setRecord(null);
    setDigits('');
    setStatus('idle');
    setErrorMessage('');
  }

  return (
    <>
      {record ? (
        <CertificateCard record={record} onBack={handleBack} />
      ) : (
        <div className="w-full max-w-md mx-auto text-center">
          <div className="w-14 h-14 rounded-full border-2 border-gold flex items-center justify-center mx-auto text-navy relative">
            <div className="absolute inset-1 rounded-full border border-gold/50" />
            <ShieldCheck size={22} strokeWidth={1.5} />
          </div>

          <h1 className="font-display font-semibold text-3xl text-navy mt-5">Find your baptism form</h1>
          <p className="font-body text-ink/70 mt-2 leading-relaxed">
            Enter the numbers from your baptism certificate code to view and download your record.
          </p>

          <form onSubmit={handleSubmit} className="mt-8">
            <label htmlFor="code-digits" className="sr-only">
              Certificate Code Number
            </label>

            {/* Unified Input with Constant EAR- Prefix */}
            <div className="flex items-stretch bg-parchment-50 border-2 border-navy/20 focus-within:border-gold transition-all shadow-xs">
              <div className="bg-navy/10 border-r border-navy/20 px-4 py-3.5 flex items-center select-none shrink-0">
                <span className="font-display font-bold text-2xl text-navy tracking-wider">EAR-</span>
              </div>
              <input
                id="code-digits"
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                maxLength={8}
                value={digits}
                onChange={handleInputChange}
                placeholder="0001"
                autoComplete="off"
                autoFocus
                className="w-full font-display text-2xl tracking-[0.1em] text-navy bg-transparent px-4 py-3.5 outline-none placeholder:text-navy/25"
              />
            </div>

            <p className="font-sans text-xs text-navy/60 text-left mt-2 flex items-center justify-between">
              <span>Type numbers only (e.g. 0001)</span>
              <span className="font-medium text-navy/80">Code: EAR-{digits || '____'}</span>
            </p>

            {status === 'error' && (
              <div className="flex flex-col items-center gap-2 mt-4 text-wine font-sans text-sm bg-wine/5 border border-wine/20 p-3">
                <div className="flex items-center gap-1.5 text-center">
                  <AlertCircle size={16} strokeWidth={2} className="shrink-0" />
                  <span>{errorMessage}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setShowForgotModal(true)}
                  className="text-xs text-navy underline hover:text-navy-dark font-medium transition-colors cursor-pointer mt-1"
                >
                  Don’t remember your code? Click here to call the registry office
                </button>
              </div>
            )}

            <button
              type="submit"
              disabled={status === 'loading' || !digits.trim()}
              className="mt-5 w-full font-sans font-medium text-sm bg-navy text-parchment-50 px-6 py-3.5 flex items-center justify-center gap-2 hover:bg-navy-dark disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
            >
              {status === 'loading' ? (
                <>
                  <Loader2 size={16} strokeWidth={2} className="animate-spin" />
                  Searching for EAR-{digits}&hellip;
                </>
              ) : (
                <>
                  <Search size={16} strokeWidth={2} />
                  View my record
                </>
              )}
            </button>
          </form>

          {/* Forgot Code Parish Contact Banner */}
          <div className="mt-7 pt-5 border-t border-navy/10">
            <button
              type="button"
              onClick={() => setShowForgotModal(true)}
              className="inline-flex items-center gap-2 font-sans text-xs font-semibold text-navy/80 hover:text-navy bg-navy/5 hover:bg-navy/10 border border-navy/15 px-4 py-2.5 rounded-full transition-all cursor-pointer"
            >
              <PhoneCall size={14} className="text-gold-dark" />
              <span>Forgot your record code? Call Parish Office</span>
            </button>
            <p className="font-sans text-[11px] text-ink/50 mt-2 leading-relaxed">
              The registry office will verify your identity and give you your official code.
            </p>
          </div>
        </div>
      )}

      {showForgotModal && <ForgotCodeModal onClose={() => setShowForgotModal(false)} />}
    </>
  );
}
