import { useState } from 'react';
import {
  X,
  Phone,
  PhoneCall,
  Mail,
  Clock,
  Check,
  Copy,
  HelpCircle,
  MessageSquare,
  FileText,
  Building,
} from 'lucide-react';

export default function ForgotCodeModal({ onClose }) {
  const [copiedPhone, setCopiedPhone] = useState(false);
  const [copiedEmail, setCopiedEmail] = useState(false);

  const contactData = {
    primaryPhone: '+250 788 496 519',
    email: 'registry@anglicanchurch.rw',
    whatsapp: '250788496519',
    hours: 'Mon – Fri: 8:30 AM – 5:00 PM (EAT) | Sunday: 9:00 AM – 1:00 PM',
    office: 'Diocesan Registry Office, Anglican Church Secretariat',
  };

  function copyToClipboard(text, type) {
    if (navigator?.clipboard?.writeText) {
      navigator.clipboard.writeText(text);
      if (type === 'phone') {
        setCopiedPhone(true);
        setTimeout(() => setCopiedPhone(false), 2000);
      } else {
        setCopiedEmail(true);
        setTimeout(() => setCopiedEmail(false), 2000);
      }
    }
  }

  return (
    <div className="fixed inset-0 bg-ink/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 overflow-y-auto animate-fadeIn">
      <div
        className="bg-parchment-50 border-2 border-gold/50 shadow-2xl w-full max-w-lg my-6 relative overflow-hidden"
        role="dialog"
        aria-modal="true"
        aria-labelledby="forgot-code-title"
      >
        {/* Top decorative header */}
        <div className="bg-navy px-6 py-5 text-parchment-50 flex items-center justify-between border-b border-gold/40 relative">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full border border-gold/60 flex items-center justify-center text-gold bg-navy-dark">
              <PhoneCall size={18} strokeWidth={1.75} />
            </div>
            <div>
              <h2 id="forgot-code-title" className="font-display font-semibold text-xl text-parchment-50">
                Forgot Your Record Code?
              </h2>
              <p className="font-sans text-xs text-parchment-50/70 tracking-wide">
                Parish Registry Support & Code Recovery
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-parchment-50/70 hover:text-parchment-50 p-1.5 rounded-sm hover:bg-white/10 transition-colors cursor-pointer"
            aria-label="Close modal"
          >
            <X size={20} strokeWidth={2} />
          </button>
        </div>

        <div className="p-6 sm:p-7 space-y-6">
          <p className="font-body text-sm text-ink/80 leading-relaxed">
            If you do not know or have misplaced your official baptism record code (<span className="font-mono font-medium text-navy">EAR-XXXX</span>), our parish registry desk can look up your physical registry entry and provide your code.
          </p>

          {/* Direct call banner */}
          <div className="bg-white border border-gold/40 p-4 relative">
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1">
                <p className="font-sans text-[11px] uppercase tracking-wider text-navy/60 font-semibold">
                  Registry Help Desk Hotline
                </p>
                <div className="flex items-center gap-2">
                  <span className="font-display text-xl sm:text-2xl font-bold text-navy">
                    {contactData.primaryPhone}
                  </span>
                </div>
                <p className="font-sans text-xs text-ink/60">
                  Direct Line &bull; Voice &amp; WhatsApp Registry Assistance
                </p>
              </div>

              <button
                type="button"
                onClick={() => copyToClipboard(contactData.primaryPhone, 'phone')}
                className="font-sans text-xs flex items-center gap-1 text-navy/70 hover:text-navy border border-navy/20 px-2.5 py-1.5 bg-parchment-50 hover:bg-parchment-100 transition-colors cursor-pointer"
                title="Copy phone number"
              >
                {copiedPhone ? (
                  <>
                    <Check size={13} className="text-emerald-600" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy size={13} />
                    Copy
                  </>
                )}
              </button>
            </div>

            {/* Quick Action Buttons */}
            <div className="grid grid-cols-2 gap-2.5 mt-4 pt-3 border-t border-navy/10">
              <a
                href={`tel:${contactData.primaryPhone.replace(/\s+/g, '')}`}
                className="font-sans font-medium text-xs bg-navy text-parchment-50 py-2.5 px-3 flex items-center justify-center gap-2 hover:bg-navy-dark transition-colors text-center"
              >
                <Phone size={14} />
                Call Registry Desk
              </a>
              <a
                href={`https://wa.me/${contactData.whatsapp}?text=${encodeURIComponent(
                  'Hello Parish Registry, I need assistance recovering my Baptism Record Code.'
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="font-sans font-medium text-xs bg-emerald-700 text-white py-2.5 px-3 flex items-center justify-center gap-2 hover:bg-emerald-800 transition-colors text-center"
              >
                <MessageSquare size={14} />
                WhatsApp Office
              </a>
            </div>
          </div>

          {/* Checklist of details to prepare */}
          <div className="bg-navy/5 border border-navy/10 p-4 space-y-2.5">
            <div className="flex items-center gap-2 text-navy font-display font-medium text-sm">
              <FileText size={16} className="text-gold-dark" />
              <span>Information to have ready when you call:</span>
            </div>
            <ul className="font-body text-xs text-ink/80 space-y-1.5 pl-5 list-disc leading-relaxed">
              <li>Your full name as given at Holy Baptism</li>
              <li>Approximate year or date of baptism</li>
              <li>Parish or church branch where the baptism took place</li>
              <li>Father’s and Mother’s names (as recorded)</li>
              <li>Name of the officiating Priest or Pastor (if known)</li>
            </ul>
          </div>

          {/* Office hours and location */}
          <div className="space-y-2 text-xs font-sans text-ink/70 pt-1">
            <div className="flex items-start gap-2.5">
              <Clock size={15} className="text-navy/60 shrink-0 mt-0.5" />
              <div>
                <span className="font-medium text-navy">Working Hours:</span> {contactData.hours}
              </div>
            </div>
            <div className="flex items-start gap-2.5">
              <Mail size={15} className="text-navy/60 shrink-0 mt-0.5" />
              <div className="flex items-center gap-2">
                <span className="font-medium text-navy">Email:</span>
                <a href={`mailto:${contactData.email}`} className="text-navy hover:underline">
                  {contactData.email}
                </a>
              </div>
            </div>
            <div className="flex items-start gap-2.5">
              <Building size={15} className="text-navy/60 shrink-0 mt-0.5" />
              <div>
                <span className="font-medium text-navy">Registry Office:</span> {contactData.office}
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="bg-parchment-100 px-6 py-3.5 border-t border-navy/10 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="font-sans font-medium text-sm bg-navy/10 hover:bg-navy/20 text-navy px-5 py-2 transition-colors cursor-pointer"
          >
            Back to Search
          </button>
        </div>
      </div>
    </div>
  );
}
