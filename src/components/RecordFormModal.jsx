import { useState, useEffect } from 'react';
import { X, RefreshCw, Loader2 } from 'lucide-react';
import { createBaptismRecord, updateBaptismRecord, generateBaptismCode } from '../firebase';

const emptyForm = {
  fullName: '',
  dateOfBirth: '',
  placeOfBirth: '',
  dateOfBaptism: '',
  placeOfBaptism: '',
  fatherName: '',
  motherName: '',
  officiant: '',
  registryNumber: '',
  isArchived: false,
};

function toDateInput(value) {
  if (!value) return '';
  const date = value?.toDate ? value.toDate() : new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toISOString().slice(0, 10);
}

export default function RecordFormModal({ record, onClose, onSaved }) {
  const isEditing = Boolean(record);
  const [form, setForm] = useState(
    record
      ? {
          ...emptyForm,
          ...record,
          dateOfBirth: toDateInput(record.dateOfBirth),
          dateOfBaptism: toDateInput(record.dateOfBaptism),
        }
      : emptyForm
  );
  const [accessCode, setAccessCode] = useState(record?.accessCode || '');
  const [generatingCode, setGeneratingCode] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  // Automatically generate next code for new records on modal open
  useEffect(() => {
    if (!isEditing && !accessCode) {
      handleGenerateCode();
    }
  }, [isEditing]);

  function updateField(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  async function handleGenerateCode() {
    setGeneratingCode(true);
    setError('');
    try {
      const result = await generateBaptismCode();
      setAccessCode(result.code);
    } catch {
      setError('Could not auto-generate a code. You may enter one manually.');
    } finally {
      setGeneratingCode(false);
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!accessCode) {
      setError('A record code is required.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      if (isEditing) {
        await updateBaptismRecord(record.id, {
          ...form,
          accessCode: accessCode.trim().toUpperCase(),
        });
      } else {
        await createBaptismRecord({
          ...form,
          accessCode: accessCode.trim().toUpperCase(),
        });
      }
      onSaved();
    } catch (err) {
      setError(err?.message || 'Could not save the record to Firestore. Check the fields and try again.');
    } finally {
      setSaving(false);
    }
  }

  const fields = [
    { key: 'fullName', label: 'Full name', type: 'text', required: true },
    { key: 'dateOfBirth', label: 'Date of birth', type: 'date' },
    { key: 'placeOfBirth', label: 'Place of birth', type: 'text' },
    { key: 'dateOfBaptism', label: 'Date of baptism', type: 'date', required: true },
    { key: 'placeOfBaptism', label: 'Place of baptism', type: 'text' },
    { key: 'fatherName', label: "Father's name", type: 'text' },
    { key: 'motherName', label: "Mother's name", type: 'text' },
    { key: 'officiant', label: 'Officiant', type: 'text' },
    { key: 'registryNumber', label: 'Registry book/page no.', type: 'text' },
  ];

  return (
    <div className="fixed inset-0 bg-ink/50 flex items-start sm:items-center justify-center p-4 z-50 overflow-y-auto">
      <div className="bg-parchment-50 border border-gold/40 w-full max-w-2xl my-8 relative">
        <div className="flex items-center justify-between px-6 sm:px-8 py-5 border-b border-navy/10">
          <h2 className="font-display font-semibold text-2xl text-navy">
            {isEditing ? 'Edit Baptism Record' : 'New Baptism Record'}
          </h2>
          <button
            onClick={onClose}
            className="text-navy/50 hover:text-navy transition-colors cursor-pointer"
            aria-label="Close"
          >
            <X size={20} strokeWidth={2} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="px-6 sm:px-8 py-6">
          <div className="flex items-center justify-between bg-navy/5 border border-navy/10 px-4 py-3 mb-6">
            <div>
              <p className="font-sans text-[11px] tracking-[0.12em] uppercase text-navy/60">Record code</p>
              <div className="flex items-center gap-2 mt-0.5">
                {isEditing ? (
                  <p className="font-display text-xl text-navy font-semibold">{accessCode}</p>
                ) : (
                  <input
                    type="text"
                    value={accessCode}
                    onChange={(e) => setAccessCode(e.target.value.toUpperCase())}
                    placeholder="EAR-0001"
                    className="font-display text-xl text-navy font-semibold bg-white border border-navy/20 px-2 py-0.5 max-w-[150px] outline-none focus:border-gold"
                  />
                )}
              </div>
            </div>
            {!isEditing && (
              <button
                type="button"
                onClick={handleGenerateCode}
                disabled={generatingCode}
                title="Generate next available code"
                className="font-sans text-sm flex items-center gap-1.5 text-navy border border-navy/30 px-3 py-1.5 hover:bg-navy hover:text-parchment-50 disabled:opacity-40 transition-colors cursor-pointer"
              >
                {generatingCode ? (
                  <Loader2 size={14} strokeWidth={2} className="animate-spin" />
                ) : (
                  <RefreshCw size={14} strokeWidth={2} />
                )}
                Auto-generate
              </button>
            )}
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            {fields.map((field) => (
              <div key={field.key} className={field.key === 'fullName' ? 'sm:col-span-2' : ''}>
                <label className="font-sans text-xs tracking-[0.1em] uppercase text-navy/60">
                  {field.label} {field.required && <span className="text-wine">*</span>}
                </label>
                <input
                  type={field.type}
                  required={field.required}
                  value={form[field.key]}
                  onChange={(e) => updateField(field.key, e.target.value)}
                  className="w-full font-body bg-white border border-navy/20 focus:border-gold px-3.5 py-2.5 mt-1 outline-none transition-colors"
                />
              </div>
            ))}
          </div>

          <label className="flex items-center gap-2 mt-5 font-sans text-sm text-ink/80 cursor-pointer">
            <input
              type="checkbox"
              checked={form.isArchived}
              onChange={(e) => updateField('isArchived', e.target.checked)}
              className="accent-navy"
            />
            Mark as archived (historical record)
          </label>

          {error && <p className="font-sans text-sm text-wine mt-4">{error}</p>}

          <div className="flex justify-end gap-3 mt-7 pt-5 border-t border-navy/10">
            <button
              type="button"
              onClick={onClose}
              className="font-sans text-sm px-5 py-2.5 text-navy/70 hover:text-navy transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="font-sans font-medium text-sm bg-navy text-parchment-50 px-6 py-2.5 flex items-center gap-2 hover:bg-navy-dark disabled:opacity-50 transition-colors cursor-pointer"
            >
              {saving && <Loader2 size={15} strokeWidth={2} className="animate-spin" />}
              {isEditing ? 'Save changes' : 'Create in Firestore'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
