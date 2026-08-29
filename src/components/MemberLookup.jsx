import { useState } from 'react';
import { httpsCallable } from 'firebase/functions';
import { Search, ShieldCheck, AlertCircle, Loader2 } from 'lucide-react';
import { functions } from '../firebase';
import CertificateCard from './CertificateCard';

export default function MemberLookup() {
  const [code, setCode] = useState('');
  const [status, setStatus] = useState('idle'); // idle | loading | error | rate-limited
  const [errorMessage, setErrorMessage] = useState('');
  const [record, setRecord] = useState(null);

  async function handleSubmit(e) {
    e.preventDefault();
    if (!code.trim()) return;

    setStatus('loading');
    setErrorMessage('');

    try {
      const getRecord = httpsCallable(functions, 'getBaptismRecordByCode');
      const result = await getRecord({ code: code.trim() });
      setRecord(result.data);
      setStatus('idle');
    } catch (err) {
      if (err.code === 'functions/resource-exhausted') {
        setStatus('rate-limited');
        setErrorMessage('Too many attempts. Please wait 15 minutes before trying again.');
      } else {
        setStatus('error');
        setErrorMessage('No record was found for that code. Check it and try again.');
      }
    }
  }

  function handleBack() {
    setRecord(null);
    setCode('');
    setStatus('idle');
    setErrorMessage('');
  }

  if (record) {
    return <CertificateCard record={record} onBack={handleBack} />;
  }

  return (
    <div className="w-full max-w-md mx-auto text-center">
      <div className="w-14 h-14 rounded-full border-2 border-gold flex items-center justify-center mx-auto text-navy relative">
        <div className="absolute inset-1 rounded-full border border-gold/50" />
        <ShieldCheck size={22} strokeWidth={1.5} />
      </div>

      <h1 className="font-display font-semibold text-3xl text-navy mt-5">Find your baptism form</h1>
      <p className="font-body text-ink/70 mt-2 leading-relaxed">
        Enter the record code you were given at your baptism to view and download your certificate.
      </p>

      <form onSubmit={handleSubmit} className="mt-8">
        <label htmlFor="code" className="sr-only">
          Record code
        </label>
        <div className="relative">
          <input
            id="code"
            type="text"
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            placeholder="EAR-0000"
            autoComplete="off"
            className="w-full font-display text-2xl tracking-[0.08em] text-center text-navy bg-parchment-50 border-2 border-navy/20 focus:border-gold px-4 py-4 outline-none placeholder:text-navy/25 transition-colors"
          />
        </div>

        {(status === 'error' || status === 'rate-limited') && (
          <div className="flex items-center justify-center gap-2 mt-3 text-wine font-sans text-sm">
            <AlertCircle size={15} strokeWidth={2} />
            <span>{errorMessage}</span>
          </div>
        )}

        <button
          type="submit"
          disabled={status === 'loading' || !code.trim()}
          className="mt-5 w-full font-sans font-medium text-sm bg-navy text-parchment-50 px-6 py-3.5 flex items-center justify-center gap-2 hover:bg-navy-dark disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
        >
          {status === 'loading' ? (
            <>
              <Loader2 size={16} strokeWidth={2} className="animate-spin" />
              Searching&hellip;
            </>
          ) : (
            <>
              <Search size={16} strokeWidth={2} />
              View my record
            </>
          )}
        </button>
      </form>

      <p className="font-sans text-xs text-ink/40 mt-6 leading-relaxed">
        Lost your code? Contact the church office in person so we can verify your identity and
        recover it.
      </p>
    </div>
  );
}
