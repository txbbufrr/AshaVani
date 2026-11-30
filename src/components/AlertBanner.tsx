import { AlertTriangle, X } from 'lucide-react';
import type { HealthAlert } from '../lib/supabase';

export function AlertBanner({ alerts }: { alerts: HealthAlert[] }) {
  if (alerts.length === 0) return null;

  const hasHigh = alerts.some((a) => a.severity === 'high');
  const highAlerts = alerts.filter((a) => a.severity === 'high');
  const moderateAlerts = alerts.filter((a) => a.severity === 'moderate');

  return (
    <div className="space-y-3">
      {highAlerts.map((alert, i) => (
        <div
          key={`high-${i}`}
          className="rounded-2xl border-2 border-danger-400/40 bg-gradient-to-br from-danger-50 to-danger-100/60 p-4 animate-slide-up"
        >
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-danger-500 text-white shadow-lg shadow-danger-500/30">
              <AlertTriangle className="h-5 w-5" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-bold text-danger-700 uppercase tracking-wide">Health Alert</p>
              <p className="text-sm text-danger-800 mt-1 leading-relaxed">{alert.message}</p>
            </div>
          </div>
        </div>
      ))}

      {moderateAlerts.map((alert, i) => (
        <div
          key={`mod-${i}`}
          className="rounded-2xl border border-warning-400/40 bg-warning-50 p-4"
        >
          <div className="flex items-start gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-warning-500 text-white">
              <AlertTriangle className="h-4.5 w-4.5" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-bold text-warning-700">{alert.message}</p>
            </div>
          </div>
        </div>
      ))}

      {hasHigh && (
        <p className="text-xs text-slate-500 px-1">
          This is a decision-support alert, not a diagnosis. A healthcare professional must verify before acting.
        </p>
      )}
    </div>
  );
}

export function InlineNotice({ type, message, onClose }: { type: 'error' | 'warning' | 'info'; message: string; onClose?: () => void }) {
  const styles = {
    error: 'bg-danger-50 border-danger-400/30 text-danger-700',
    warning: 'bg-warning-50 border-warning-400/30 text-warning-700',
    info: 'bg-sky-50 border-sky-400/30 text-sky-700',
  };
  return (
    <div className={`rounded-2xl border p-4 flex items-start gap-3 animate-fade-in ${styles[type]}`}>
      <AlertTriangle className="h-5 w-5 shrink-0 mt-0.5" />
      <p className="text-sm flex-1 leading-relaxed">{message}</p>
      {onClose && (
        <button onClick={onClose} className="shrink-0 opacity-60 hover:opacity-100 transition">
          <X className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}
