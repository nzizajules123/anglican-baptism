import { useState, useRef, useEffect, useCallback } from 'react';
import {
  X,
  Upload,
  PenTool,
  RotateCcw,
  Check,
  Download,
  Loader2,
  Sparkles,
  Eye,
  Settings,
  Link,
  Trash2,
  ExternalLink,
  AlertCircle,
  FileCheck,
} from 'lucide-react';
import {
  subscribeToCertificateSettings,
  saveCertificateSettings,
  DEFAULT_SAMPLE_SIGNATURE,
} from '../firebase';
import { exportCertificateAsPdf } from '../utils/pdfExport';

const SAMPLE_PRESETS = [
  {
    name: 'Classical Cursive (Vector Ink)',
    description: 'Traditional ecclesiastical calligraphic stroke',
    url: DEFAULT_SAMPLE_SIGNATURE,
  },
  {
    name: 'Rev. Flourished Signature',
    description: 'High-contrast sweeping penmanship',
    url: 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="320" height="90" viewBox="0 0 320 90"><path d="M 30 65 Q 50 15 70 60 Q 85 20 100 55 T 140 45 T 180 50 M 60 72 Q 170 85 290 52 M 80 20 L 80 75 M 130 30 Q 150 10 160 40" fill="none" stroke="%231B2A45" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  },
  {
    name: 'Priestly Loop Penmanship',
    description: 'Elegant looped formal parish script',
    url: 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="320" height="90" viewBox="0 0 320 90"><path d="M 20 50 C 60 10, 80 80, 110 30 C 130 10, 140 60, 170 40 C 200 20, 220 70, 260 30 M 35 75 Q 160 92 295 50" fill="none" stroke="%231B2A45" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  },
];

export default function CertificateDesignModal({ onClose }) {
  const [settings, setSettings] = useState({
    churchName: 'The Anglican Church',
    dioceseName: 'Diocese of Rwanda • Parish Registry',
    certificateTitle: 'Certificate of Holy Baptism',
    certifyText: 'This is to certify that',
    officiantSignatureUrl: DEFAULT_SAMPLE_SIGNATURE,
    officiantName: 'Rev. Emmanuel Rugamba',
    officiantTitle: 'Officiating Priest / Rector',
    registrarTitle: 'Officiant / Registrar Signature',
    showSignature: true,
  });

  const [activeTab, setActiveTab] = useState('signature'); // 'signature' | 'typography' | 'preview'
  const [signatureMethod, setSignatureMethod] = useState('url'); // 'url' | 'upload' | 'draw' | 'presets'
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [testingPdf, setTestingPdf] = useState(false);
  const [imageError, setImageError] = useState(false);
  const [isDragOver, setIsDragOver] = useState(false);
  const [uploadedFileName, setUploadedFileName] = useState('');

  // High-precision drawing canvas state
  const canvasRef = useRef(null);
  const isDrawingRef = useRef(false);
  const [hasDrawn, setHasDrawn] = useState(false);
  const fileInputRef = useRef(null);

  useEffect(() => {
    const unsub = subscribeToCertificateSettings((current) => {
      setSettings(current);
    });
    return () => unsub && unsub();
  }, []);

  function updateField(key, value) {
    setSettings((prev) => ({ ...prev, [key]: value }));
    if (key === 'officiantSignatureUrl') {
      setImageError(false);
    }
  }

  // Handle local image file upload and convert to base64 Data URL
  function processImageFile(file) {
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      alert('Please upload a valid image file (PNG, JPEG, SVG, or WebP). Transparent PNG is recommended.');
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      alert('Image file is too large. Please upload an image under 5MB.');
      return;
    }

    setUploadedFileName(file.name);
    const reader = new FileReader();
    reader.onload = (event) => {
      const dataUrl = event.target?.result;
      if (dataUrl) {
        updateField('officiantSignatureUrl', dataUrl);
      }
    };
    reader.readAsDataURL(file);
  }

  function handleFileUpload(e) {
    const file = e.target.files?.[0];
    processImageFile(file);
  }

  function handleDrop(e) {
    e.preventDefault();
    setIsDragOver(false);
    const file = e.dataTransfer.files?.[0];
    processImageFile(file);
  }

  function handleDragOver(e) {
    e.preventDefault();
    setIsDragOver(true);
  }

  function handleDragLeave() {
    setIsDragOver(false);
  }

  // EXACT POINT COMPUTATION: Accounts for canvas bounding rect, viewport scroll, CSS scaling & DPI
  const getCanvasPoint = useCallback((e) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;

    // Support PointerEvent, MouseEvent, and TouchEvent seamlessly
    let clientX = e.clientX;
    let clientY = e.clientY;

    if (clientX === undefined && e.touches && e.touches.length > 0) {
      clientX = e.touches[0].clientX;
      clientY = e.touches[0].clientY;
    }

    const x = (clientX - rect.left) * scaleX;
    const y = (clientY - rect.top) * scaleY;
    return { x, y };
  }, []);

  function handlePointerDown(e) {
    e.preventDefault();
    const canvas = canvasRef.current;
    if (!canvas) return;

    try {
      if (e.target && e.target.setPointerCapture && e.pointerId) {
        e.target.setPointerCapture(e.pointerId);
      }
    } catch {}

    const ctx = canvas.getContext('2d');
    const { x, y } = getCanvasPoint(e);

    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#1B2A45';

    // Draw initial dot at the exact pressed spot
    ctx.beginPath();
    ctx.arc(x, y, 1.5, 0, Math.PI * 2);
    ctx.fillStyle = '#1B2A45';
    ctx.fill();

    // Start stroke path
    ctx.beginPath();
    ctx.moveTo(x, y);

    isDrawingRef.current = true;
    setHasDrawn(true);
  }

  function handlePointerMove(e) {
    if (!isDrawingRef.current) return;
    e.preventDefault();
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    const { x, y } = getCanvasPoint(e);

    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#1B2A45';
    ctx.lineTo(x, y);
    ctx.stroke();
  }

  function handlePointerUp(e) {
    if (!isDrawingRef.current) return;
    e.preventDefault();
    isDrawingRef.current = false;
    const canvas = canvasRef.current;
    if (!canvas) return;

    try {
      if (e.target && e.target.releasePointerCapture && e.pointerId) {
        e.target.releasePointerCapture(e.pointerId);
      }
    } catch {}
  }

  function clearCanvas() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    setHasDrawn(false);
  }

  function saveDrawnSignature() {
    const canvas = canvasRef.current;
    if (!canvas || !hasDrawn) return;
    const dataUrl = canvas.toDataURL('image/png');
    setUploadedFileName('Digital Ink Signature');
    updateField('officiantSignatureUrl', dataUrl);
  }

  function clearSignature() {
    setUploadedFileName('');
    updateField('officiantSignatureUrl', '');
  }

  async function handleSave() {
    setSaving(true);
    try {
      await saveCertificateSettings(settings);
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 3000);
    } catch (err) {
      alert('Could not save certificate settings: ' + (err?.message || 'Please try again.'));
    } finally {
      setSaving(false);
    }
  }

  async function handleTestPdf() {
    setTestingPdf(true);
    try {
      const sampleRecord = {
        fullName: 'Grace Keza Uwase',
        dateOfBirth: '2023-04-15',
        placeOfBirth: 'Kigali',
        dateOfBaptism: '2023-08-20',
        placeOfBaptism: 'Saint Etienne Cathedral, Kigali',
        fatherName: 'Jean Bosco Mugisha',
        motherName: 'Claire Mukamana',
        officiant: settings.officiantName || 'Rev. Emmanuel Rugamba',
        registryNumber: 'BK-04 / PG-112',
        accessCode: 'EAR-0001',
      };
      await exportCertificateAsPdf(sampleRecord, settings);
    } catch (err) {
      alert('PDF generation error: ' + (err?.message || 'Please check signature URL.'));
    } finally {
      setTestingPdf(false);
    }
  }

  const isDataUrl = settings.officiantSignatureUrl?.startsWith('data:');

  return (
    <div className="fixed inset-0 bg-ink/60 backdrop-blur-xs flex items-center justify-center p-2 sm:p-5 z-50 overflow-y-auto">
      <div className="bg-parchment-50 border-2 border-gold/50 shadow-2xl w-full max-w-4xl my-auto relative flex flex-col max-h-[94vh]">
        {/* Header - Mobile Responsive */}
        <div className="bg-navy px-4 sm:px-6 py-3.5 sm:py-4 text-parchment-50 flex items-center justify-between border-b border-gold/40 shrink-0">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-full border border-gold/60 flex items-center justify-center text-gold bg-navy-dark shrink-0">
              <Settings size={18} strokeWidth={1.75} />
            </div>
            <div className="min-w-0">
              <h2 className="font-display font-semibold text-base sm:text-xl text-parchment-50 truncate">
                Admin Settings &bull; Officiant Signature
              </h2>
              <p className="font-sans text-[11px] sm:text-xs text-parchment-50/70 tracking-wide truncate">
                Upload or update officiant signature &amp; PDF certificate layout
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-parchment-50/70 hover:text-parchment-50 p-2 rounded-sm hover:bg-white/10 transition-colors cursor-pointer shrink-0"
            aria-label="Close"
          >
            <X size={20} strokeWidth={2} />
          </button>
        </div>

        {/* Tab Navigation - Scrollable on mobile */}
        <div className="flex items-center border-b border-navy/10 bg-parchment-100/80 px-3 sm:px-6 pt-2 shrink-0 overflow-x-auto scrollbar-none">
          <button
            type="button"
            onClick={() => setActiveTab('signature')}
            className={`font-sans text-xs sm:text-sm font-medium pb-2.5 px-3 border-b-2 flex items-center gap-1.5 sm:gap-2 transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'signature'
                ? 'border-navy text-navy font-semibold'
                : 'border-transparent text-navy/60 hover:text-navy'
            }`}
          >
            <PenTool size={14} />
            <span>Officiant Signature</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('typography')}
            className={`font-sans text-xs sm:text-sm font-medium pb-2.5 px-3 border-b-2 flex items-center gap-1.5 sm:gap-2 transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'typography'
                ? 'border-navy text-navy font-semibold'
                : 'border-transparent text-navy/60 hover:text-navy'
            }`}
          >
            <Sparkles size={14} />
            <span>Parish Titles &amp; Layout</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('preview')}
            className={`font-sans text-xs sm:text-sm font-medium pb-2.5 px-3 border-b-2 flex items-center gap-1.5 sm:gap-2 transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'preview'
                ? 'border-navy text-navy font-semibold'
                : 'border-transparent text-navy/60 hover:text-navy'
            }`}
          >
            <Eye size={14} />
            <span>Live Preview &amp; PDF</span>
          </button>
        </div>

        {/* Body Content */}
        <div className="p-4 sm:p-7 overflow-y-auto space-y-5 sm:space-y-6 flex-1">
          {/* TAB 1: SIGNATURE CONFIGURATION */}
          {activeTab === 'signature' && (
            <div className="space-y-5">
              {/* Introduction Banner */}
              <div className="bg-navy/5 border border-navy/10 p-3.5 sm:p-4">
                <div className="flex items-start gap-3">
                  <div className="w-8 h-8 rounded-full bg-navy text-gold flex items-center justify-center shrink-0 mt-0.5">
                    <PenTool size={15} />
                  </div>
                  <div>
                    <h3 className="font-display font-semibold text-sm sm:text-base text-navy">
                      Church Officiant Signature Management
                    </h3>
                    <p className="font-body text-xs text-ink/75 mt-0.5 leading-relaxed">
                      Upload an official scanned signature image or provide a hosted image URL. This signature will be automatically stamped on all baptism certificates and PDF downloads across the portal.
                    </p>
                  </div>
                </div>
              </div>

              {/* Sub-Method Selector Buttons */}
              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 pt-1 border-b border-navy/10 pb-3">
                <span className="font-sans text-[11px] sm:text-xs font-semibold text-navy/60 uppercase tracking-wider mr-1 w-full sm:w-auto mb-1 sm:mb-0">
                  Input Mode:
                </span>
                <button
                  type="button"
                  onClick={() => setSignatureMethod('upload')}
                  className={`font-sans text-xs px-3 py-2 sm:py-1.5 flex items-center gap-1.5 transition-colors cursor-pointer min-h-[36px] ${
                    signatureMethod === 'upload'
                      ? 'bg-navy text-parchment-50 font-medium shadow-xs'
                      : 'bg-white hover:bg-parchment-100 text-navy border border-navy/15'
                  }`}
                >
                  <Upload size={13} />
                  Upload File
                </button>
                <button
                  type="button"
                  onClick={() => setSignatureMethod('url')}
                  className={`font-sans text-xs px-3 py-2 sm:py-1.5 flex items-center gap-1.5 transition-colors cursor-pointer min-h-[36px] ${
                    signatureMethod === 'url'
                      ? 'bg-navy text-parchment-50 font-medium shadow-xs'
                      : 'bg-white hover:bg-parchment-100 text-navy border border-navy/15'
                  }`}
                >
                  <Link size={13} />
                  Paste URL
                </button>
                <button
                  type="button"
                  onClick={() => setSignatureMethod('draw')}
                  className={`font-sans text-xs px-3 py-2 sm:py-1.5 flex items-center gap-1.5 transition-colors cursor-pointer min-h-[36px] ${
                    signatureMethod === 'draw'
                      ? 'bg-navy text-parchment-50 font-medium shadow-xs'
                      : 'bg-white hover:bg-parchment-100 text-navy border border-navy/15'
                  }`}
                >
                  <PenTool size={13} />
                  Digital Ink Pad
                </button>
                <button
                  type="button"
                  onClick={() => setSignatureMethod('presets')}
                  className={`font-sans text-xs px-3 py-2 sm:py-1.5 flex items-center gap-1.5 transition-colors cursor-pointer min-h-[36px] ${
                    signatureMethod === 'presets'
                      ? 'bg-navy text-parchment-50 font-medium shadow-xs'
                      : 'bg-white hover:bg-parchment-100 text-navy border border-navy/15'
                  }`}
                >
                  <Sparkles size={13} />
                  Presets
                </button>
              </div>

              {/* METHOD 1: UPLOAD FILE */}
              {signatureMethod === 'upload' && (
                <div className="space-y-4">
                  <div
                    onDrop={handleDrop}
                    onDragOver={handleDragOver}
                    onDragLeave={handleDragLeave}
                    onClick={() => fileInputRef.current?.click()}
                    className={`border-2 border-dashed p-5 sm:p-7 text-center cursor-pointer transition-colors ${
                      isDragOver
                        ? 'border-navy bg-navy/5'
                        : 'border-gold/60 hover:border-navy bg-white'
                    }`}
                  >
                    <input
                      type="file"
                      ref={fileInputRef}
                      onChange={handleFileUpload}
                      accept="image/*"
                      className="hidden"
                    />
                    <div className="w-11 h-11 rounded-full bg-navy/5 text-navy flex items-center justify-center mx-auto mb-2.5">
                      <Upload size={20} strokeWidth={1.75} />
                    </div>
                    <p className="font-display font-medium text-navy text-sm">
                      Click to choose signature image, or drag &amp; drop here
                    </p>
                    <p className="font-sans text-xs text-ink/60 mt-1">
                      Supports PNG (recommended transparent background), JPEG, SVG, or WebP up to 5MB
                    </p>
                    {uploadedFileName && (
                      <div className="inline-flex items-center gap-1.5 bg-emerald-50 text-emerald-700 border border-emerald-200 px-3 py-1 text-xs font-medium mt-3">
                        <FileCheck size={14} />
                        <span>Loaded: {uploadedFileName}</span>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* METHOD 2: URL INPUT */}
              {signatureMethod === 'url' && (
                <div className="space-y-3">
                  <label className="font-sans text-xs uppercase tracking-wider text-navy/70 font-semibold flex flex-wrap items-center justify-between gap-1">
                    <span>Church Officiant Signature Image URL</span>
                    <span className="text-[11px] text-navy/50 font-normal">
                      Direct HTTPS image link
                    </span>
                  </label>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <div className="relative flex-1">
                      <input
                        type="text"
                        value={settings.officiantSignatureUrl || ''}
                        onChange={(e) => updateField('officiantSignatureUrl', e.target.value)}
                        placeholder="https://yourchurch.org/assets/rector-signature.png"
                        className="w-full font-mono text-xs bg-white border border-navy/20 focus:border-gold px-3.5 py-2.5 outline-none transition-colors"
                      />
                    </div>
                    {settings.officiantSignatureUrl && !isDataUrl && (
                      <a
                        href={settings.officiantSignatureUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="font-sans text-xs flex items-center justify-center gap-1.5 bg-parchment-100 hover:bg-parchment-200 text-navy border border-navy/20 px-3.5 py-2.5 transition-colors shrink-0"
                        title="Open image URL in new tab"
                      >
                        <ExternalLink size={14} />
                        <span>View URL</span>
                      </a>
                    )}
                  </div>
                  <p className="font-sans text-[11px] text-ink/60">
                    Transparent PNG format works best on parchment certificates.
                  </p>
                </div>
              )}

              {/* METHOD 3: DIGITAL PEN PAD - TOUCH & POINTER ACCURATE */}
              {signatureMethod === 'draw' && (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-sans text-xs uppercase tracking-wider text-navy/70 font-semibold flex items-center gap-1.5">
                      <PenTool size={13} />
                      Draw Signature (Touch, Stylus, or Mouse)
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={clearCanvas}
                        className="font-sans text-xs flex items-center gap-1 text-navy/60 hover:text-navy p-1.5 transition-colors cursor-pointer"
                      >
                        <RotateCcw size={12} />
                        Clear Pad
                      </button>
                      <button
                        type="button"
                        onClick={saveDrawnSignature}
                        disabled={!hasDrawn}
                        className="font-sans text-xs bg-navy text-parchment-50 px-3 py-1.5 font-medium disabled:opacity-40 transition-colors cursor-pointer shadow-2xs"
                      >
                        Apply Signature
                      </button>
                    </div>
                  </div>

                  <div className="border-2 border-navy/25 bg-parchment-50 relative touch-none shadow-inner overflow-hidden">
                    <canvas
                      ref={canvasRef}
                      width={640}
                      height={160}
                      onPointerDown={handlePointerDown}
                      onPointerMove={handlePointerMove}
                      onPointerUp={handlePointerUp}
                      onPointerCancel={handlePointerUp}
                      onPointerLeave={handlePointerUp}
                      style={{ touchAction: 'none' }}
                      className="w-full h-[120px] sm:h-[140px] cursor-crosshair block select-none bg-parchment-50"
                    />
                    {!hasDrawn && (
                      <div className="absolute inset-0 pointer-events-none flex items-center justify-center text-navy/35 font-display italic text-xs sm:text-sm px-4 text-center">
                        Press your finger, stylus, or cursor here to draw signature smoothly...
                      </div>
                    )}
                  </div>
                  <p className="font-sans text-[11px] text-ink/50">
                    Direct drawing is accurately mapped to touch position with stroke smoothing. Click &ldquo;Apply Signature&rdquo; when finished.
                  </p>
                </div>
              )}

              {/* METHOD 4: PRESETS */}
              {signatureMethod === 'presets' && (
                <div className="space-y-2">
                  <label className="font-sans text-xs uppercase tracking-wider text-navy/70 font-semibold block mb-1">
                    Select a Formal Ecclesiastical Signature Template
                  </label>
                  <div className="grid sm:grid-cols-3 gap-3">
                    {SAMPLE_PRESETS.map((preset, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => {
                          setUploadedFileName(preset.name);
                          updateField('officiantSignatureUrl', preset.url);
                        }}
                        className={`text-left p-3.5 border transition-all cursor-pointer flex flex-col justify-between ${
                          settings.officiantSignatureUrl === preset.url
                            ? 'border-navy bg-navy/5 shadow-xs'
                            : 'border-navy/15 bg-white hover:bg-parchment-50'
                        }`}
                      >
                        <div>
                          <div className="flex items-center justify-between">
                            <span className="font-display font-medium text-sm text-navy">
                              {preset.name}
                            </span>
                            {settings.officiantSignatureUrl === preset.url && (
                              <Check size={14} className="text-emerald-700" />
                            )}
                          </div>
                          <p className="font-sans text-[11px] text-ink/60 mt-1">
                            {preset.description}
                          </p>
                        </div>
                        <div className="h-10 flex items-center justify-center mt-3 bg-parchment-50 border border-navy/10">
                          <img
                            src={preset.url}
                            alt={preset.name}
                            className="max-h-8 max-w-[120px] object-contain mix-blend-multiply"
                          />
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* LIVE ACTIVE SIGNATURE PREVIEW BOX */}
              <div className="border border-gold/40 bg-white p-4 sm:p-5">
                <div className="flex items-center justify-between pb-3 border-b border-navy/10">
                  <div>
                    <h4 className="font-display font-medium text-sm text-navy">
                      Current Active Officiant Signature Preview
                    </h4>
                    <p className="font-sans text-[11px] text-ink/60">
                      {isDataUrl ? 'Source: Scanned / Digital Ink Data' : 'Source: Hosted HTTPS URL'}
                    </p>
                  </div>
                  {settings.officiantSignatureUrl && (
                    <button
                      type="button"
                      onClick={clearSignature}
                      className="font-sans text-xs text-wine hover:text-wine-dark flex items-center gap-1 p-1.5 cursor-pointer"
                      title="Remove signature"
                    >
                      <Trash2 size={13} />
                      Remove
                    </button>
                  )}
                </div>

                <div className="flex flex-col items-center justify-center py-4 min-h-[110px] text-center">
                  {settings.officiantSignatureUrl && !imageError ? (
                    <div className="flex flex-col items-center">
                      <img
                        src={settings.officiantSignatureUrl}
                        alt="Officiant Signature"
                        className="max-h-14 sm:max-h-16 max-w-[260px] object-contain mix-blend-multiply select-none"
                        onError={() => setImageError(true)}
                        crossOrigin="anonymous"
                      />
                      <div className="w-48 sm:w-52 border-t border-navy/30 pt-1.5 mt-1">
                        <p className="font-body italic text-xs text-ink/80">
                          {settings.officiantName || 'Rev. Emmanuel Rugamba'}
                        </p>
                        <p className="font-sans text-[10px] text-navy/50 uppercase tracking-wider">
                          {settings.registrarTitle || 'Officiant / Registrar Signature'}
                        </p>
                      </div>
                    </div>
                  ) : (
                    <div className="text-center py-2 text-wine/80">
                      <AlertCircle size={22} className="mx-auto mb-1 text-wine" />
                      <p className="font-sans text-xs font-medium">
                        {imageError
                          ? 'Unable to load signature from this URL. Please check the URL or upload an image.'
                          : 'No signature image configured. A formal registrar line will be printed.'}
                      </p>
                    </div>
                  )}
                </div>
              </div>

              {/* Officiant Names and Credentials */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 sm:gap-4 pt-1">
                <div>
                  <label className="font-sans text-xs uppercase tracking-wider text-navy/70 font-semibold">
                    Officiant Priest / Rector Full Name
                  </label>
                  <input
                    type="text"
                    value={settings.officiantName || ''}
                    onChange={(e) => updateField('officiantName', e.target.value)}
                    placeholder="Rev. Emmanuel Rugamba"
                    className="w-full font-body bg-white border border-navy/20 focus:border-gold px-3.5 py-2.5 mt-1 outline-none"
                  />
                </div>
                <div>
                  <label className="font-sans text-xs uppercase tracking-wider text-navy/70 font-semibold">
                    Signature Line / Registrar Title
                  </label>
                  <input
                    type="text"
                    value={settings.registrarTitle || ''}
                    onChange={(e) => updateField('registrarTitle', e.target.value)}
                    placeholder="Officiant / Registrar Signature"
                    className="w-full font-body bg-white border border-navy/20 focus:border-gold px-3.5 py-2.5 mt-1 outline-none"
                  />
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: TYPOGRAPHY & PARISH DETAILS */}
          {activeTab === 'typography' && (
            <div className="space-y-4 sm:space-y-5 animate-fadeIn">
              <div className="bg-navy/5 border border-navy/10 p-3.5 sm:p-4">
                <h3 className="font-display font-semibold text-base sm:text-lg text-navy">
                  Certificate Header &amp; Official Inscriptions
                </h3>
                <p className="font-body text-xs text-ink/70 mt-1 leading-relaxed">
                  Customize the ecclesiastical headings and diocese nomenclature printed across all exported certificates.
                </p>
              </div>

              <div className="space-y-3.5 sm:space-y-4">
                <div>
                  <label className="font-sans text-xs uppercase tracking-wider text-navy/70 font-semibold">
                    Primary Church Title
                  </label>
                  <input
                    type="text"
                    value={settings.churchName || ''}
                    onChange={(e) => updateField('churchName', e.target.value)}
                    placeholder="The Anglican Church"
                    className="w-full font-body bg-white border border-navy/20 focus:border-gold px-3.5 py-2.5 mt-1 outline-none"
                  />
                </div>

                <div>
                  <label className="font-sans text-xs uppercase tracking-wider text-navy/70 font-semibold">
                    Diocese / Parish Registry Subtitle
                  </label>
                  <input
                    type="text"
                    value={settings.dioceseName || ''}
                    onChange={(e) => updateField('dioceseName', e.target.value)}
                    placeholder="Diocese of Rwanda • Parish Registry"
                    className="w-full font-body bg-white border border-navy/20 focus:border-gold px-3.5 py-2.5 mt-1 outline-none"
                  />
                </div>

                <div>
                  <label className="font-sans text-xs uppercase tracking-wider text-navy/70 font-semibold">
                    Main Certificate Title
                  </label>
                  <input
                    type="text"
                    value={settings.certificateTitle || ''}
                    onChange={(e) => updateField('certificateTitle', e.target.value)}
                    placeholder="Certificate of Holy Baptism"
                    className="w-full font-body bg-white border border-navy/20 focus:border-gold px-3.5 py-2.5 mt-1 outline-none"
                  />
                </div>

                <div>
                  <label className="font-sans text-xs uppercase tracking-wider text-navy/70 font-semibold">
                    Certification Preamble
                  </label>
                  <input
                    type="text"
                    value={settings.certifyText || ''}
                    onChange={(e) => updateField('certifyText', e.target.value)}
                    placeholder="This is to certify that"
                    className="w-full font-body bg-white border border-navy/20 focus:border-gold px-3.5 py-2.5 mt-1 outline-none"
                  />
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: LIVE PREVIEW & TEST PDF */}
          {activeTab === 'preview' && (
            <div className="space-y-4 sm:space-y-5 animate-fadeIn">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 bg-navy/5 border border-navy/10 p-3.5 sm:p-4">
                <div>
                  <h3 className="font-display font-semibold text-base sm:text-lg text-navy">
                    Live Certificate &amp; PDF Simulation
                  </h3>
                  <p className="font-body text-xs text-ink/70 mt-0.5">
                    This sample preview displays how the certificate layout and signature will export for all users.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleTestPdf}
                  disabled={testingPdf}
                  className="w-full sm:w-auto font-sans font-medium text-xs bg-navy text-parchment-50 px-4 py-2.5 flex items-center justify-center gap-2 hover:bg-navy-dark disabled:opacity-50 transition-colors cursor-pointer shrink-0 shadow-xs"
                >
                  {testingPdf ? (
                    <Loader2 size={14} className="animate-spin" />
                  ) : (
                    <Download size={14} />
                  )}
                  <span>Export Test PDF</span>
                </button>
              </div>

              {/* Scaled Preview Frame */}
              <div className="bg-parchment-50 border-2 border-gold/40 p-4 sm:p-8 text-center relative shadow-md overflow-hidden">
                <div className="pointer-events-none absolute inset-2 border border-gold/30" />

                <p className="font-body italic text-xs text-navy/70">
                  {settings.churchName || 'The Anglican Church'}
                </p>
                <h4 className="font-display font-semibold text-xl sm:text-2xl text-navy mt-0.5">
                  {settings.certificateTitle || 'Certificate of Holy Baptism'}
                </h4>
                <div className="rule-gold w-24 sm:w-28 mx-auto mt-2" />

                <div className="mt-4 sm:mt-5">
                  <p className="font-body text-xs text-ink/80">{settings.certifyText || 'This is to certify that'}</p>
                  <p className="font-display italic font-semibold text-xl sm:text-2xl text-wine mt-1 break-words">
                    Grace Keza Uwase
                  </p>
                  <p className="font-body text-xs text-ink/70 mt-1 max-w-md mx-auto">
                    born 15 April 2023 in Kigali, was baptized on 20 August 2023.
                  </p>
                </div>

                <div className="flex flex-col sm:flex-row items-center sm:items-end justify-between gap-4 mt-6 pt-4 border-t border-navy/10">
                  <div className="text-center sm:text-left font-sans text-[10px] text-ink/50">
                    <p className="uppercase tracking-wider">Record Code</p>
                    <p className="font-display text-base sm:text-lg text-navy font-semibold">EAR-0001</p>
                  </div>

                  {/* Officiant Signature in Preview */}
                  <div className="flex flex-col items-center">
                    {settings.officiantSignatureUrl && (
                      <img
                        src={settings.officiantSignatureUrl}
                        alt="Signature"
                        className="max-h-8 max-w-[130px] object-contain mix-blend-multiply select-none"
                      />
                    )}
                    <div className="w-36 border-t border-navy/30 pt-0.5 mt-0.5">
                      <p className="font-body italic text-[10px] text-ink/70">
                        {settings.registrarTitle || 'Officiant / Registrar Signature'}
                      </p>
                    </div>
                  </div>

                  <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-full border border-wine/60 flex items-center justify-center text-wine text-[10px] sm:text-xs font-display">
                    SEAL
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer with Save Action - Mobile Optimized */}
        <div className="bg-parchment-100 px-4 sm:px-6 py-3.5 border-t border-navy/10 flex flex-col sm:flex-row items-center justify-between gap-2.5 shrink-0">
          <div className="text-xs font-sans text-ink/60 text-center sm:text-left">
            {saveSuccess ? (
              <span className="text-emerald-700 font-medium flex items-center justify-center sm:justify-start gap-1.5">
                <Check size={15} />
                Officiant signature &amp; settings saved successfully!
              </span>
            ) : (
              <span>Changes apply to all future certificate lookups and PDF downloads.</span>
            )}
          </div>

          <div className="flex items-center gap-2.5 w-full sm:w-auto justify-end">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 sm:flex-none font-sans text-xs sm:text-sm px-3.5 py-2.5 text-navy/70 hover:text-navy transition-colors cursor-pointer text-center"
            >
              Close
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={saving}
              className="flex-1 sm:flex-none font-sans font-medium text-xs sm:text-sm bg-navy text-parchment-50 px-5 py-2.5 flex items-center justify-center gap-2 hover:bg-navy-dark disabled:opacity-50 transition-colors shadow-xs cursor-pointer"
            >
              {saving ? <Loader2 size={15} className="animate-spin" /> : <Check size={15} />}
              <span>Save Signature</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
