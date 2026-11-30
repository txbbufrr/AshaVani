import type { RiskLevel } from '../lib/supabase';

export function RiskBadge({ risk, t }: { risk: RiskLevel; t: (k: string) => string }) {
  const styles: Record<RiskLevel, string> = {
    high: 'bg-danger-100 text-danger-700 border-danger-400/30',
    moderate: 'bg-warning-100 text-warning-700 border-warning-400/30',
    low: 'bg-primary-100 text-primary-700 border-primary-400/30',
  };
  const labels: Record<RiskLevel, string> = {
    high: t('high_risk'),
    moderate: t('moderate_risk'),
    low: t('low_risk'),
  };
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${styles[risk]}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${risk === 'high' ? 'bg-danger-500' : risk === 'moderate' ? 'bg-warning-500' : 'bg-primary-500'}`} />
      {labels[risk]}
    </span>
  );
}

export function StatusBadge({ status, t }: { status: 'confirmed' | 'pending'; t: (k: string) => string }) {
  if (status === 'confirmed') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-sky-100 px-2.5 py-0.5 text-xs font-semibold text-sky-700">
        {t('confirmed')}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-slate-200 px-2.5 py-0.5 text-xs font-semibold text-slate-600">
      {t('pending')}
    </span>
  );
}
