import { useEffect, useState, useMemo } from 'react';
import {
  Plus,
  Download,
  Pencil,
  Trash2,
  LogOut,
  Search,
  Archive,
  Loader2,
  BookOpen,
  Cloud,
  CheckCircle2,
  FileText,
  PenTool,
  Settings,
} from 'lucide-react';
import { auth, subscribeToBaptismRecords, deleteBaptismRecord, signOut } from '../firebase';
import RecordFormModal from './RecordFormModal';
import CertificateDesignModal from './CertificateDesignModal';
import { exportCertificateAsPdf } from '../utils/pdfExport';

function formatDate(value) {
  if (!value) return '\u2014';
  const date = value?.toDate ? value.toDate() : new Date(value);
  if (Number.isNaN(date.getTime())) return '\u2014';
  return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

export default function AdminDashboard() {
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [provider, setProvider] = useState('cloud');
  const [query, setQuery] = useState('');
  const [showArchived, setShowArchived] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [designModalOpen, setDesignModalOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState(null);
  const [deletingId, setDeletingId] = useState(null);
  const [exportingId, setExportingId] = useState(null);

  useEffect(() => {
    setLoading(true);

    const unsubscribe = subscribeToBaptismRecords(
      (updatedRecords, source) => {
        setRecords(updatedRecords || []);
        if (source) setProvider(source);
        setLoading(false);
      },
      (err) => {
        console.warn('Sync status note:', err?.message);
        setLoading(false);
      }
    );

    return () => {
      if (unsubscribe) unsubscribe();
    };
  }, []);

  const filtered = useMemo(() => {
    return records
      .filter((r) => (showArchived ? true : !r.isArchived))
      .filter((r) => {
        if (!query.trim()) return true;
        const q = query.trim().toLowerCase();
        return (
          r.fullName?.toLowerCase().includes(q) ||
          r.accessCode?.toLowerCase().includes(q) ||
          r.registryNumber?.toLowerCase().includes(q)
        );
      });
  }, [records, query, showArchived]);

  function openNewRecord() {
    setEditingRecord(null);
    setModalOpen(true);
  }

  function openEditRecord(record) {
    setEditingRecord(record);
    setModalOpen(true);
  }

  async function handleExportPdf(record) {
    setExportingId(record.id);
    try {
      await exportCertificateAsPdf(record);
    } catch (err) {
      console.error('Export error:', err);
      alert('Could not export PDF certificate. Please try again.');
    } finally {
      setExportingId(null);
    }
  }

  async function handleDeleteRecord(record) {
    const confirmDelete = window.confirm(
      `Are you sure you want to delete the baptism record for "${record.fullName}" (${record.accessCode})?`
    );
    if (!confirmDelete) return;

    setDeletingId(record.id);
    try {
      await deleteBaptismRecord(record.id);
    } catch (err) {
      alert('Failed to delete the record: ' + (err?.message || 'Please try again.'));
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="max-w-6xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-navy/10">
        <div>
          <div className="flex items-center gap-2">
            <p className="font-sans text-xs tracking-[0.14em] uppercase text-navy/50">Administration</p>
            <span className="inline-flex items-center gap-1 font-sans text-[10px] uppercase tracking-wider px-2 py-0.5 bg-emerald-50 text-emerald-700 border border-emerald-200">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              {provider === 'firestore' ? 'Firebase Firestore' : provider === 'rtdb' ? 'Firebase Realtime DB' : 'Firebase Live Sync'}
            </span>
          </div>
          <h1 className="font-display font-semibold text-3xl text-navy mt-1">Baptism Records</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={() => setDesignModalOpen(true)}
            className="font-sans font-medium text-sm bg-parchment-50 hover:bg-parchment-100 text-navy border border-navy/25 px-3.5 py-2.5 flex items-center gap-2 transition-colors shadow-2xs cursor-pointer"
            title="Configure Officiant Signature Image and Certificate PDF Layout"
          >
            <Settings size={16} className="text-gold-dark" />
            <span>Admin Settings (Signature &amp; PDF)</span>
          </button>
          <button
            onClick={openNewRecord}
            className="font-sans font-medium text-sm bg-navy text-parchment-50 px-4 py-2.5 flex items-center gap-2 hover:bg-navy-dark transition-colors cursor-pointer"
          >
            <Plus size={16} strokeWidth={2} />
            New record
          </button>
          <button
            onClick={() => signOut(auth)}
            className="font-sans text-sm text-navy/60 hover:text-navy flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <LogOut size={15} strokeWidth={2} />
            Sign out
          </button>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 mt-6">
        <div className="relative flex-1">
          <Search size={16} strokeWidth={2} className="absolute left-3 top-1/2 -translate-y-1/2 text-navy/40" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by name, code, or registry number"
            className="w-full font-body bg-parchment-50 border border-navy/20 focus:border-gold pl-9 pr-3.5 py-2.5 outline-none transition-colors"
          />
        </div>
        <label className="flex items-center gap-2 font-sans text-sm text-ink/70 whitespace-nowrap px-1 cursor-pointer">
          <input
            type="checkbox"
            checked={showArchived}
            onChange={(e) => setShowArchived(e.target.checked)}
            className="accent-navy"
          />
          <Archive size={15} strokeWidth={2} />
          Include archived
        </label>
      </div>

      <div className="mt-6 border border-navy/10 bg-parchment-50 overflow-x-auto">
        {loading ? (
          <div className="flex items-center justify-center gap-2 py-16 text-navy/60 font-sans text-sm">
            <Loader2 size={18} strokeWidth={2} className="animate-spin" />
            Connecting to registry database&hellip;
          </div>
        ) : records.length === 0 ? (
          <div className="py-16 px-4 text-center max-w-md mx-auto">
            <div className="w-12 h-12 rounded-full bg-navy/5 flex items-center justify-center mx-auto text-navy/60 mb-3">
              <BookOpen size={20} strokeWidth={1.5} />
            </div>
            <h3 className="font-display font-semibold text-xl text-navy">No records in database</h3>
            <p className="font-body text-ink/60 text-sm mt-1 leading-relaxed">
              No baptism records have been added yet. Click &ldquo;New record&rdquo; to add the first parish baptism.
            </p>
            <button
              onClick={openNewRecord}
              className="mt-4 inline-flex items-center gap-2 font-sans font-medium text-sm bg-navy text-parchment-50 px-4 py-2 hover:bg-navy-dark transition-colors cursor-pointer"
            >
              <Plus size={15} />
              Add first record
            </button>
          </div>
        ) : filtered.length === 0 ? (
          <div className="py-16 text-center text-ink/50 font-body">
            No records match &ldquo;{query}&rdquo;. Try another search.
          </div>
        ) : (
          <table className="w-full text-left">
            <thead>
              <tr className="font-sans text-[11px] tracking-[0.1em] uppercase text-navy/50 border-b border-navy/10">
                <th className="py-3 px-4">Name</th>
                <th className="py-3 px-4">Code</th>
                <th className="py-3 px-4">Baptized</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((record) => (
                <tr key={record.id} className="border-b border-navy/5 last:border-0 hover:bg-navy/[0.02]">
                  <td className="py-3 px-4 font-display text-lg text-ink">{record.fullName}</td>
                  <td className="py-3 px-4 font-sans text-sm text-navy font-medium">{record.accessCode}</td>
                  <td className="py-3 px-4 font-body text-sm text-ink/70">{formatDate(record.dateOfBaptism)}</td>
                  <td className="py-3 px-4">
                    <span
                      className={`font-sans text-[11px] tracking-wide uppercase px-2 py-0.5 border ${
                        record.isArchived
                          ? 'border-ink/20 text-ink/50'
                          : 'border-gold/50 text-gold-dark'
                      }`}
                    >
                      {record.isArchived ? 'Archived' : 'Active'}
                    </span>
                  </td>
                  <td className="py-3 px-4">
                    <div className="flex items-center justify-end gap-2">
                      <button
                        onClick={() => handleExportPdf(record)}
                        disabled={exportingId === record.id}
                        title="Export Record as PDF (Cormorant Garamond)"
                        className="inline-flex items-center gap-1 font-sans text-xs text-navy/80 hover:text-navy bg-navy/5 hover:bg-navy/10 border border-navy/15 px-2.5 py-1 transition-colors cursor-pointer disabled:opacity-50"
                      >
                        {exportingId === record.id ? (
                          <Loader2 size={13} strokeWidth={2} className="animate-spin" />
                        ) : (
                          <Download size={13} strokeWidth={2} />
                        )}
                        <span className="hidden sm:inline">Export PDF</span>
                      </button>
                      <button
                        onClick={() => openEditRecord(record)}
                        title="Edit record"
                        className="text-navy/60 hover:text-navy transition-colors p-1.5 hover:bg-navy/5 cursor-pointer"
                      >
                        <Pencil size={15} strokeWidth={2} />
                      </button>
                      <button
                        onClick={() => handleDeleteRecord(record)}
                        disabled={deletingId === record.id}
                        title="Delete record"
                        className="text-wine/60 hover:text-wine transition-colors p-1.5 hover:bg-wine/5 disabled:opacity-30 cursor-pointer"
                      >
                        {deletingId === record.id ? (
                          <Loader2 size={15} strokeWidth={2} className="animate-spin" />
                        ) : (
                          <Trash2 size={15} strokeWidth={2} />
                        )}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {modalOpen && (
        <RecordFormModal
          record={editingRecord}
          onClose={() => setModalOpen(false)}
          onSaved={() => setModalOpen(false)}
        />
      )}

      {designModalOpen && (
        <CertificateDesignModal onClose={() => setDesignModalOpen(false)} />
      )}
    </div>
  );
}
