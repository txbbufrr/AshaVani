import { useEffect, useState, useMemo, useCallback } from 'react';
import { Search, Trash2, Pencil, ArrowLeft, X, Save, Loader2, FolderOpen, Users, Volume2, Square, AlertTriangle } from 'lucide-react';
import { useLang } from '../context/LanguageContext';
import type { Patient } from '../lib/supabase';
import { fetchPatients, getCachedRecords, deletePatient, updatePatient, getPendingCount, syncPendingRecords } from '../lib/data';
import { evaluateAlerts, DEFAULT_THRESHOLDS } from '../lib/alerts';
import { speak, stopSpeaking } from '../lib/voice';
import { isSpeechSynthesisSupported } from '../lib/speechTypes';
import { RiskBadge, StatusBadge } from '../components/Badges';
import { InlineNotice, AlertBanner } from '../components/AlertBanner';

interface RecordsProps {
  onNavigate: (page: 'new-visit') => void;
}

export function Records({ onNavigate }: RecordsProps) {
  const { t, lang } = useLang();
  const [patients, setPatients] = useState<Patient[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<Patient | null>(null);
  const [editing, setEditing] = useState(false);
  const [editForm, setEditForm] = useState<Patient | null>(null);
  const [saving, setSaving] = useState(false);
  const [pendingCount, setPendingCount] = useState(0);
  const [syncing, setSyncing] = useState(false);
  const [syncMsg, setSyncMsg] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<Patient | null>(null);
  const [reading, setReading] = useState(false);

  const ttsSupported = isSpeechSynthesisSupported();

  const load = useCallback(async () => {
    const { data } = await fetchPatients();
    setPatients(data ?? getCachedRecords());
    setPendingCount(getPendingCount());
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const filtered = useMemo(() => {
    if (!query.trim()) return patients;
    const q = query.toLowerCase();
    return patients.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        (p.symptoms?.toLowerCase().includes(q) ?? false),
    );
  }, [patients, query]);

  const handleDelete = async (p: Patient) => {
    const { error } = await deletePatient(p.id);
    if (!error) {
      setPatients((prev) => prev.filter((x) => x.id !== p.id));
    }
    setConfirmDelete(null);
    setSelected(null);
  };

  const handleSaveEdit = async () => {
    if (!editForm) return;
    setSaving(true);
    const data = {
      age: editForm.age,
      pregnancy_status: editForm.pregnancy_status,
      pregnancy_duration_weeks: editForm.pregnancy_duration_weeks,
      bp_systolic: editForm.bp_systolic,
      bp_diastolic: editForm.bp_diastolic,
      symptoms: editForm.symptoms,
    };
    const result = evaluateAlerts(
      { ...data, name: editForm.name },
      DEFAULT_THRESHOLDS,
    );
    const { error } = await updatePatient(editForm.id, {
      ...data,
      risk_level: result.risk,
      alerts: result.alerts,
    });
    if (!error) {
      setPatients((prev) =>
        prev.map((p) =>
          p.id === editForm.id ? { ...p, ...data, risk_level: result.risk, alerts: result.alerts } : p,
        ),
      );
      setSelected({ ...editForm, ...data, risk_level: result.risk, alerts: result.alerts });
      setEditing(false);
    }
    setSaving(false);
  };

  const handleSync = async () => {
    setSyncing(true);
    const { synced, remaining } = await syncPendingRecords();
    setPendingCount(remaining);
    setSyncMsg(`${synced} records synced.${remaining > 0 ? ` ${remaining} still pending.` : ''}`);
    setSyncing(false);
    setTimeout(() => setSyncMsg(null), 4000);
    if (synced > 0) load();
  };

  const readRecord = (p: Patient) => {
    if (reading) {
      stopSpeaking();
      setReading(false);
      return;
    }
    const parts = [
      `Patient: ${p.name}.`,
      p.age ? `Age: ${p.age} years.` : '',
      p.pregnancy_status === 'pregnant' ? 'Pregnant.' : '',
      p.pregnancy_status === 'postpartum' ? 'Postpartum.' : '',
      p.pregnancy_duration_weeks ? `${p.pregnancy_duration_weeks} weeks.` : '',
      p.bp_systolic && p.bp_diastolic ? `Blood pressure: ${p.bp_systolic} over ${p.bp_diastolic}.` : '',
      p.symptoms ? `Symptoms: ${p.symptoms}.` : '',
    ].filter(Boolean);
    setReading(true);
    speak(parts.join(' '), lang).then(() => setReading(false));
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="h-8 w-8 animate-spin text-primary-500" />
      </div>
    );
  }

  return (
    <div className="px-4 sm:px-6 py-6 animate-fade-in">
      {/* Pending sync banner */}
      {pendingCount > 0 && (
        <div className="mb-4">
          <InlineNotice
            type="warning"
            message={`${pendingCount} ${t('pending_records')}. ${t('offline_saved')}`}
          />
          <button onClick={handleSync} disabled={syncing} className="btn-primary mt-2 w-full py-3">
            {syncing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            {syncing ? t('syncing') : t('sync_now')}
          </button>
          {syncMsg && <p className="text-sm text-primary-600 mt-2 text-center">{syncMsg}</p>}
        </div>
      )}

      {/* Search */}
      <div className="relative mb-5">
        <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-400" />
        <input
          className="input pl-12"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t('search_records')}
        />
        {query && (
          <button onClick={() => setQuery('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600">
            <X className="h-5 w-5" />
          </button>
        )}
      </div>

      {/* Records count */}
      <p className="text-sm text-slate-500 mb-3 px-1">
        {filtered.length} {filtered.length === 1 ? t('record') : t('records_lower')}
      </p>

      {/* List */}
      {filtered.length === 0 ? (
        <div className="flex flex-col items-center text-center py-16">
          <div className="flex h-20 w-20 items-center justify-center rounded-3xl bg-slate-100 mb-4">
            {patients.length === 0 ? <FolderOpen className="h-9 w-9 text-slate-300" /> : <Search className="h-9 w-9 text-slate-300" />}
          </div>
          <p className="text-slate-500 font-medium mb-4">{patients.length === 0 ? t('no_records') : 'No matches found.'}</p>
          {patients.length === 0 && (
            <button onClick={() => onNavigate('new-visit')} className="btn-primary px-6 py-3">
              {t('start_visit')}
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-2.5">
          {filtered.map((p) => (
            <button
              key={p.id}
              onClick={() => setSelected(p)}
              className="card w-full p-4 text-left active:scale-[0.98] transition-transform"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl font-bold ${
                    p.risk_level === 'high' ? 'bg-danger-100 text-danger-700' :
                    p.risk_level === 'moderate' ? 'bg-warning-100 text-warning-700' :
                    'bg-primary-100 text-primary-700'
                  }`}>
                    {p.name.charAt(0).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="font-semibold text-slate-800 truncate">{p.name}</p>
                      {p.status === 'pending' && <StatusBadge status={p.status} t={t} />}
                    </div>
                    <p className="text-xs text-slate-500 truncate mt-0.5">
                      {p.age ? `${p.age} yrs` : ''}
                      {p.pregnancy_status === 'pregnant' ? ` · ${p.pregnancy_duration_weeks ?? '?'} ${t('weeks')}` : ''}
                      {p.pregnancy_status === 'postpartum' ? ' · Postpartum' : ''}
                      {p.bp_systolic && p.bp_diastolic ? ` · BP ${p.bp_systolic}/${p.bp_diastolic}` : ''}
                    </p>
                  </div>
                </div>
                <RiskBadge risk={p.risk_level} t={t} />
              </div>
            </button>
          ))}
        </div>
      )}

      {/* Detail modal */}
      {selected && (
        <DetailModal
          patient={selected}
          editing={editing}
          editForm={editForm}
          reading={reading}
          ttsSupported={ttsSupported}
          t={t}
          onClose={() => { setSelected(null); setEditing(false); stopSpeaking(); setReading(false); }}
          onEdit={() => { setEditForm(selected); setEditing(true); }}
          onDelete={() => setConfirmDelete(selected)}
          onRead={() => readRecord(selected)}
          onSave={handleSaveEdit}
          onUpdate={(field, value) => setEditForm((f) => f ? { ...f, [field]: value } : f)}
          saving={saving}
        />
      )}

      {/* Delete confirmation */}
      {confirmDelete && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40 backdrop-blur-sm p-4 animate-fade-in" onClick={() => setConfirmDelete(null)}>
          <div className="card w-full max-w-sm p-6 animate-slide-up" onClick={(e) => e.stopPropagation()}>
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-danger-100 mb-4">
              <AlertTriangle className="h-6 w-6 text-danger-600" />
            </div>
            <h3 className="text-lg font-bold text-slate-800 mb-2">{t('confirm_delete')}</h3>
            <p className="text-sm text-slate-500 mb-6">{confirmDelete.name}</p>
            <div className="grid grid-cols-2 gap-3">
              <button onClick={() => setConfirmDelete(null)} className="btn-secondary py-3">{t('no')}</button>
              <button onClick={() => handleDelete(confirmDelete)} className="btn-danger py-3">
                <Trash2 className="h-4 w-4" />
                {t('yes')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function DetailModal({
  patient,
  editing,
  editForm,
  reading,
  ttsSupported,
  t,
  onClose,
  onEdit,
  onDelete,
  onRead,
  onSave,
  onUpdate,
  saving,
}: {
  patient: Patient;
  editing: boolean;
  editForm: Patient | null;
  reading: boolean;
  ttsSupported: boolean;
  t: (k: string) => string;
  onClose: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onRead: () => void;
  onSave: () => void;
  onUpdate: (field: string, value: unknown) => void;
  saving: boolean;
}) {
  const p = editing ? editForm ?? patient : patient;

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40 backdrop-blur-sm animate-fade-in" onClick={onClose}>
      <div className="card w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-b-none sm:rounded-3xl p-5 sm:p-6 animate-slide-up" onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className="flex items-start justify-between mb-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl font-bold text-lg ${
              p.risk_level === 'high' ? 'bg-danger-100 text-danger-700' :
              p.risk_level === 'moderate' ? 'bg-warning-100 text-warning-700' :
              'bg-primary-100 text-primary-700'
            }`}>
              {p.name.charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0">
              <h2 className="text-lg font-bold text-slate-800 truncate">{patient.name}</h2>
              <div className="flex items-center gap-2 mt-1">
                <RiskBadge risk={p.risk_level} t={t} />
                {p.status === 'pending' && <StatusBadge status={p.status} t={t} />}
              </div>
            </div>
          </div>
          <button onClick={onClose} className="shrink-0 text-slate-400 hover:text-slate-600 p-1">
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Alerts */}
        {!editing && patient.alerts.length > 0 && (
          <div className="mb-4">
            <AlertBanner alerts={patient.alerts} />
          </div>
        )}

        {/* Fields */}
        <div className="space-y-3">
          <DetailRow label={t('patient_name')} editing={editing}>
            {editing ? (
              <input className="input" value={p.name} onChange={(e) => onUpdate('name', e.target.value)} />
            ) : <span className="font-medium text-slate-800">{patient.name}</span>}
          </DetailRow>

          <div className="grid grid-cols-2 gap-3">
            <DetailRow label={t('age')} editing={editing}>
              {editing ? (
                <input className="input" type="number" value={p.age ?? ''} onChange={(e) => onUpdate('age', e.target.value ? parseInt(e.target.value, 10) : null)} />
              ) : <span className="font-medium text-slate-800">{patient.age ?? t('no_data')}</span>}
            </DetailRow>
            <DetailRow label={t('pregnancy_status')} editing={editing}>
              {editing ? (
                <select className="input" value={p.pregnancy_status} onChange={(e) => onUpdate('pregnancy_status', e.target.value)}>
                  <option value="unknown">{t('unknown')}</option>
                  <option value="pregnant">{t('pregnant')}</option>
                  <option value="not_pregnant">{t('not_pregnant')}</option>
                  <option value="postpartum">{t('postpartum')}</option>
                </select>
              ) : <span className="font-medium text-slate-800">{t(patient.pregnancy_status)}</span>}
            </DetailRow>
          </div>

          {p.pregnancy_status === 'pregnant' && (
            <DetailRow label={`${t('pregnancy_duration')} (${t('weeks')})`} editing={editing}>
              {editing ? (
                <input className="input" type="number" value={p.pregnancy_duration_weeks ?? ''} onChange={(e) => onUpdate('pregnancy_duration_weeks', e.target.value ? parseInt(e.target.value, 10) : null)} />
              ) : <span className="font-medium text-slate-800">{patient.pregnancy_duration_weeks ? `${patient.pregnancy_duration_weeks} ${t('weeks')}` : t('no_data')}</span>}
            </DetailRow>
          )}

          <div className="grid grid-cols-2 gap-3">
            <DetailRow label="BP (Systolic)" editing={editing}>
              {editing ? (
                <input className="input" type="number" value={p.bp_systolic ?? ''} onChange={(e) => onUpdate('bp_systolic', e.target.value ? parseInt(e.target.value, 10) : null)} />
              ) : <span className="font-medium text-slate-800">{patient.bp_systolic ?? t('no_data')}</span>}
            </DetailRow>
            <DetailRow label="BP (Diastolic)" editing={editing}>
              {editing ? (
                <input className="input" type="number" value={p.bp_diastolic ?? ''} onChange={(e) => onUpdate('bp_diastolic', e.target.value ? parseInt(e.target.value, 10) : null)} />
              ) : <span className="font-medium text-slate-800">{patient.bp_diastolic ?? t('no_data')}</span>}
            </DetailRow>
          </div>

          <DetailRow label={t('symptoms')} editing={editing}>
            {editing ? (
              <textarea className="input min-h-[70px]" value={p.symptoms ?? ''} onChange={(e) => onUpdate('symptoms', e.target.value)} />
            ) : <span className="font-medium text-slate-800">{patient.symptoms || t('no_symptoms')}</span>}
          </DetailRow>

          {!editing && (
            <>
              <DetailRow label={t('visit_date')}>
                <span className="font-medium text-slate-800">{new Date(patient.visit_date).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}</span>
              </DetailRow>
              {patient.raw_transcript && (
                <DetailRow label={t('transcript')}>
                  <span className="text-sm text-slate-600 italic">{patient.raw_transcript}</span>
                </DetailRow>
              )}
            </>
          )}
        </div>

        {/* Actions */}
        <div className="mt-6 space-y-2.5">
          {editing ? (
            <button onClick={onSave} disabled={saving} className="btn-primary w-full py-3.5">
              {saving ? <Loader2 className="h-5 w-5 animate-spin" /> : <Save className="h-5 w-5" />}
              {t('save_changes')}
            </button>
          ) : (
            <>
              {ttsSupported && (
                <button onClick={onRead} className="btn-secondary w-full py-3">
                  {reading ? <Square className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
                  {reading ? t('stop_reading') : t('read_aloud')}
                </button>
              )}
              <div className="grid grid-cols-2 gap-3">
                <button onClick={onEdit} className="btn-secondary py-3">
                  <Pencil className="h-4 w-4" />
                  {t('edit')}
                </button>
                <button onClick={onDelete} className="btn-danger py-3">
                  <Trash2 className="h-4 w-4" />
                  {t('delete')}
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function DetailRow({ label, children, editing }: { label: string; children: React.ReactNode; editing?: boolean }) {
  return (
    <div className={`rounded-2xl ${editing ? '' : 'bg-slate-50'} p-3.5`}>
      <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide mb-1.5">{label}</p>
      {children}
    </div>
  );
}

// Suppress unused import warning
void Users;
void ArrowLeft;
