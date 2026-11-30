import { useEffect, useState } from 'react';
import { Users, CalendarCheck, Clock, AlertTriangle, Mic, FolderOpen, ChevronRight, TrendingUp } from 'lucide-react';
import { useLang } from '../context/LanguageContext';
import type { Patient } from '../lib/supabase';
import { fetchPatients, getCachedRecords, getPendingCount } from '../lib/data';
import { RiskBadge } from '../components/Badges';

interface DashboardProps {
  onNavigate: (page: 'new-visit' | 'records' | 'alerts') => void;
}

export function Dashboard({ onNavigate }: DashboardProps) {
  const { t } = useLang();
  const [patients, setPatients] = useState<Patient[]>([]);
  const [pendingCount, setPendingCount] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      const { data } = await fetchPatients();
      if (data) {
        setPatients(data);
      } else {
        setPatients(getCachedRecords());
      }
      setPendingCount(getPendingCount());
      setLoading(false);
    };
    load();
  }, []);

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const todaysVisits = patients.filter((p) => new Date(p.visit_date) >= today).length;
  const highRisk = patients.filter((p) => p.risk_level === 'high').length;
  const moderateRisk = patients.filter((p) => p.risk_level === 'moderate').length;
  const lowRisk = patients.filter((p) => p.risk_level === 'low').length;
  const pendingRecords = patients.filter((p) => p.status === 'pending').length + pendingCount;

  const stats = [
    { label: t('total_patients'), value: patients.length, icon: Users, color: 'from-sky-500 to-sky-600', bg: 'bg-sky-50', text: 'text-sky-600' },
    { label: t('todays_visits'), value: todaysVisits, icon: CalendarCheck, color: 'from-primary-500 to-primary-600', bg: 'bg-primary-50', text: 'text-primary-600' },
    { label: t('pending_records'), value: pendingRecords, icon: Clock, color: 'from-warning-500 to-warning-600', bg: 'bg-warning-50', text: 'text-warning-600' },
    { label: t('high_risk_alerts'), value: highRisk, icon: AlertTriangle, color: 'from-danger-500 to-danger-600', bg: 'bg-danger-50', text: 'text-danger-600' },
  ];

  const recent = patients.slice(0, 4);
  const total = patients.length || 1;

  return (
    <div className="px-4 sm:px-6 py-6 space-y-6 animate-fade-in">
      {/* Welcome banner */}
      <div className="rounded-3xl bg-gradient-to-br from-primary-600 to-primary-700 p-6 text-white shadow-xl shadow-primary-600/20 overflow-hidden relative">
        <div className="absolute -right-6 -top-6 h-32 w-32 rounded-full bg-white/10" />
        <div className="absolute -right-10 top-10 h-24 w-24 rounded-full bg-white/5" />
        <div className="relative">
          <p className="text-white/80 text-sm font-medium">{t('app_name')}</p>
          <h1 className="text-2xl font-bold mt-1 leading-tight">{t('tagline')}</h1>
          <button
            onClick={() => onNavigate('new-visit')}
            className="mt-4 inline-flex items-center gap-2 rounded-2xl bg-white px-5 py-3 text-primary-700 font-semibold shadow-lg active:scale-95 transition-transform"
          >
            <Mic className="h-5 w-5" />
            {t('start_visit')}
          </button>
        </div>
      </div>

      {/* Stats grid */}
      <div className="grid grid-cols-2 gap-3">
        {stats.map((stat) => (
          <div key={stat.label} className="card p-4">
            <div className={`flex h-11 w-11 items-center justify-center rounded-2xl ${stat.bg} ${stat.text} mb-3`}>
              <stat.icon className="h-5.5 w-5.5" />
            </div>
            <p className="text-3xl font-bold text-slate-800 leading-none">{loading ? '–' : stat.value}</p>
            <p className="text-sm text-slate-500 mt-1.5 leading-tight">{stat.label}</p>
          </div>
        ))}
      </div>

      {/* Risk distribution */}
      {!loading && patients.length > 0 && (
        <div className="card p-5">
          <div className="flex items-center gap-2 mb-4">
            <TrendingUp className="h-5 w-5 text-primary-600" />
            <h3 className="font-bold text-slate-800">{t('risk_distribution')}</h3>
          </div>
          <div className="space-y-3">
            <RiskBar label={t('high_risk')} count={highRisk} total={total} color="bg-danger-500" />
            <RiskBar label={t('moderate_risk')} count={moderateRisk} total={total} color="bg-warning-500" />
            <RiskBar label={t('low_risk')} count={lowRisk} total={total} color="bg-primary-500" />
          </div>
        </div>
      )}

      {/* Quick actions */}
      <div>
        <h3 className="font-bold text-slate-800 mb-3 px-1">{t('quick_actions')}</h3>
        <div className="grid grid-cols-3 gap-3">
          <QuickAction icon={Mic} label={t('new_patient')} onClick={() => onNavigate('new-visit')} color="bg-primary-50 text-primary-600" />
          <QuickAction icon={FolderOpen} label={t('view_records')} onClick={() => onNavigate('records')} color="bg-sky-50 text-sky-600" />
          <QuickAction icon={AlertTriangle} label={t('check_alerts')} onClick={() => onNavigate('alerts')} color="bg-danger-50 text-danger-600" />
        </div>
      </div>

      {/* Recent records */}
      {!loading && recent.length > 0 && (
        <div>
          <div className="flex items-center justify-between mb-3 px-1">
            <h3 className="font-bold text-slate-800">{t('recent_records')}</h3>
            <button onClick={() => onNavigate('records')} className="flex items-center gap-0.5 text-sm font-semibold text-primary-600">
              {t('view_all')}
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
          <div className="space-y-2.5">
            {recent.map((p) => (
              <button
                key={p.id}
                onClick={() => onNavigate('records')}
                className="card w-full p-4 flex items-center justify-between text-left active:scale-[0.98] transition-transform"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl font-bold text-sm ${
                    p.risk_level === 'high' ? 'bg-danger-100 text-danger-700' :
                    p.risk_level === 'moderate' ? 'bg-warning-100 text-warning-700' :
                    'bg-primary-100 text-primary-700'
                  }`}>
                    {p.name.charAt(0).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-800 truncate">{p.name}</p>
                    <p className="text-xs text-slate-500 truncate">
                      {p.age ? `${p.age} yrs` : ''}{p.pregnancy_status === 'pregnant' ? ' · Pregnant' : ''}
                      {p.pregnancy_status === 'postpartum' ? ' · Postpartum' : ''}
                    </p>
                  </div>
                </div>
                <RiskBadge risk={p.risk_level} t={t} />
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Disclaimer */}
      <p className="text-xs text-slate-400 text-center px-4 leading-relaxed pt-2">
        {t('disclaimer')}
      </p>
    </div>
  );
}

function RiskBar({ label, count, total, color }: { label: string; count: number; total: number; color: string }) {
  const pct = Math.round((count / total) * 100);
  return (
    <div>
      <div className="flex items-center justify-between text-sm mb-1.5">
        <span className="font-medium text-slate-600">{label}</span>
        <span className="font-bold text-slate-800">{count}</span>
      </div>
      <div className="h-2.5 rounded-full bg-slate-100 overflow-hidden">
        <div className={`h-full rounded-full ${color} transition-all duration-700`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

function QuickAction({ icon: Icon, label, onClick, color }: { icon: typeof Mic; label: string; onClick: () => void; color: string }) {
  return (
    <button
      onClick={onClick}
      className="card flex flex-col items-center gap-2.5 p-4 active:scale-95 transition-transform"
    >
      <div className={`flex h-12 w-12 items-center justify-center rounded-2xl ${color}`}>
        <Icon className="h-6 w-6" />
      </div>
      <span className="text-xs font-semibold text-slate-700 text-center leading-tight">{label}</span>
    </button>
  );
}
