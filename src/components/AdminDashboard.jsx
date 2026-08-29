import { useEffect, useState, useMemo } from 'react';
import { httpsCallable } from 'firebase/functions';
import { signOut } from 'firebase/auth';
import {
  Plus,
  Download,
  Pencil,
  LogOut,
  Search,
  Archive,
  Loader2,
  FileWarning,
} from 'lucide-react';
import { auth, functions } from '../firebase';
import RecordFormModal from './RecordFormModal';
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
  const [loadError, setLoadError] = useState('');
  const [query, setQuery] = useState('');
  const [showArchived, setShowArchived] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState(null);

  async function loadRecords() {
    setLoading(true);
    setLoadError('');
    try {
      const getAll = httpsCallable(functions, 'getAllBaptismRecords');
      const result = await getAll({ includeArchived: true });
      setRecords(result.data);
    } catch {
      setLoadError('Could not load records. Please refresh.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadRecords();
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

  function handleSaved() {
    setModalOpen(false);
    loadRecords();
  }

  return (
    <div className="max-w-6xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-navy/10">
        <div>
          <p className="font-sans text-xs tracking-[0.14em] uppercase text-navy/50">Administration</p>
          <h1 className="font-display font-semibold text-3xl text-navy mt-1">Baptism Records</h1>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={openNewRecord}
            className="font-sans font-medium text-sm bg-navy text-parchment-50 px-4 py-2.5 flex items-center gap-2 hover:bg-navy-dark transition-colors"
          >
            <Plus size={16} strokeWidth={2} />
            New record
          </button>
          <button
            onClick={() => signOut(auth)}
            className="font-sans text-sm text-navy/60 hover:text-navy flex items-center gap-1.5 transition-colors"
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
        <label className="flex items-center gap-2 font-sans text-sm text-ink/70 whitespace-nowrap px-1">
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
            Loading records&hellip;
          </div>
        ) : loadError ? (
          <div className="flex flex-col items-center justify-center gap-2 py-16 text-wine font-sans text-sm">
            <FileWarning size={22} strokeWidth={1.5} />
            {loadError}
          </div>
        ) : filtered.length === 0 ? (
          <div className="py-16 text-center text-ink/50 font-body">
            No records match. Try a different search, or create the first one.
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
                  <td className="py-3 px-4 font-sans text-sm text-navy">{record.accessCode}</td>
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
                    <div className="flex items-center justify-end gap-3">
                      <button
                        onClick={() => exportCertificateAsPdf(record)}
                        title="Download PDF"
                        className="text-navy/60 hover:text-navy transition-colors"
                      >
                        <Download size={16} strokeWidth={2} />
                      </button>
                      <button
                        onClick={() => openEditRecord(record)}
                        title="Edit record"
                        className="text-navy/60 hover:text-navy transition-colors"
                      >
                        <Pencil size={16} strokeWidth={2} />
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
        <RecordFormModal record={editingRecord} onClose={() => setModalOpen(false)} onSaved={handleSaved} />
      )}
    </div>
  );
}
