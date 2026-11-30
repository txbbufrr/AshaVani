import { useEffect, useState, useMemo } from 'react';
import { AlertTriangle, ShieldCheck, ChevronRight, Phone, Loader2, Clock } from 'lucide-react';
import { useLang } from '../context/LanguageContext';
import type { Patient, HealthAlert } from '../lib/supabase';
import { fetchPatients, getCachedRecords } from '../lib/data';
import { RiskBadge } from '../components/Badges';

interface AlertItem {
  patient: Patient;
  alert: HealthAlert;
}

interface AlertsProps {
  onNavigate: (page: 'new-visit' | 'records') => void;
}

export function Alerts({ onNavigate }: AlertsProps) {
  const { t } = useLang();
  const [patients, setPatients] = useState<Patient[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      const { data } = await fetchPatients();
      setPatients(data ?? getCachedRecords());
      setLoading(false);
    };
    load();
  }, []);

  const alertItems: AlertItem[] = useMemo(() => {
    const items: AlertItem[] = [];
    for (const p of patients) {
      for (const alert of p.alerts) {
        items.push({ patient: p, alert });
      }
    }
    // Sort: high severity first, then by date descending
    items.sort((a, b) => {
      if (a.alert.severity !== b.alert.severity) {
        return a.alert.severity === 'high' ? -1 : 1;
      }
      return new Date(b.patient.visit_date).getTime() - new Date(a.patient.visit_date).getTime();
    });
    return items;
  }, [patients]);

  const highCount = alertItems.filter((a) => a.alert.severity === 'high').length;
  const moderateCount = alertItems.filter((a) => a.alert.severity === 'moderate').length;

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="h-8 w-8 animate-spin text-primary-500" />
      </div>
    );
  }

  return (
    <div className="px-4 sm:px-6 py-6 animate-fade-in">
      <h1 className="text-xl font-bold text-slate-800 mb-1">{t('active_alerts')}</h1>
      <p className="text-sm text-slate-500 mb-5">{t('disclaimer')}</p>

      {/* Summary cards */}
      <div className="grid grid-cols-2 gap-3 mb-5">
        <div className="card p-4 border-danger-400/20">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-danger-100 text-danger-600">
              <AlertTriangle className="h-5 w-5" />
            </div>
            <div>
              <p className="text-2xl font-bold text-slate-800 leading-none">{highCount}</p>
              <p className="text-xs text-slate-500 mt-1">{t('high_risk')}</p>
            </div>
          </div>
        </div>
        <div className="card p-4 border-warning-400/20">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-warning-100 text-warning-600">
              <Clock className="h-5 w-5" />
            </div>
            <div>
              <p className="text-2xl font-bold text-slate-800 leading-none">{moderateCount}</p>
              <p className="text-xs text-slate-500 mt-1">{t('moderate_risk')}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Alert list */}
      {alertItems.length === 0 ? (
        <div className="flex flex-col items-center text-center py-16">
          <div className="flex h-20 w-20 items-center justify-center rounded-3xl bg-primary-100 mb-4">
            <ShieldCheck className="h-9 w-9 text-primary-600" />
          </div>
          <p className="text-slate-600 font-semibold mb-1">{t('no_alerts')}</p>
          <p className="text-sm text-slate-400 mb-6">All patients are currently stable.</p>
          <button onClick={() => onNavigate('new-visit')} className="btn-primary px-6 py-3">
            {t('start_visit')}
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {alertItems.map((item, i) => (
            <AlertCard key={`${item.patient.id}-${i}`} item={item} t={t} onNavigate={onNavigate} />
          ))}
        </div>
      )}
    </div>
  );
}

function AlertCard({ item, t, onNavigate }: { item: AlertItem; t: (k: string) => string; onNavigate: (page: 'records') => void }) {
  const { patient, alert } = item;
  const isHigh = alert.severity === 'high';

  return (
    <div className={`rounded-3xl border p-5 animate-slide-up ${
      isHigh
        ? 'border-danger-400/30 bg-gradient-to-br from-danger-50 to-white'
        : 'border-warning-400/30 bg-gradient-to-br from-warning-50 to-white'
    }`}>
      <div className="flex items-start gap-3 mb-3">
        <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl shadow-sm ${
          isHigh ? 'bg-danger-500 text-white shadow-danger-500/20' : 'bg-warning-500 text-white shadow-warning-500/20'
        }`}>
          <AlertTriangle className="h-5 w-5" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1">
            <p className="font-bold text-slate-800 truncate">{patient.name}</p>
            <RiskBadge risk={patient.risk_level} t={t} />
          </div>
          <p className="text-sm text-slate-700 leading-relaxed">{alert.message}</p>
        </div>
      </div>

      <div className="flex items-center justify-between pl-14">
        <p className="text-xs text-slate-400">
          {new Date(patient.visit_date).toLocaleDateString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
        </p>
        <button
          onClick={() => onNavigate('records')}
          className="flex items-center gap-1 text-sm font-semibold text-primary-600 active:scale-95 transition"
        >
          {t('view')}
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}

void Phone;
