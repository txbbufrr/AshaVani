import { LayoutDashboard, Mic, FolderOpen, AlertTriangle } from 'lucide-react';
import { useLang } from '../context/LanguageContext';

type Page = 'dashboard' | 'new-visit' | 'records' | 'alerts';

interface BottomNavProps {
  current: Page;
  onNavigate: (page: Page) => void;
}

export function BottomNav({ current, onNavigate }: BottomNavProps) {
  const { t } = useLang();

  const items: { page: Page; icon: typeof Mic; label: string }[] = [
    { page: 'dashboard', icon: LayoutDashboard, label: t('dashboard') },
    { page: 'new-visit', icon: Mic, label: t('new_visit') },
    { page: 'records', icon: FolderOpen, label: t('records') },
    { page: 'alerts', icon: AlertTriangle, label: t('alerts') },
  ];

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-40 border-t border-slate-200/70 bg-white/95 backdrop-blur-md pb-[env(safe-area-inset-bottom)]">
      <div className="mx-auto max-w-5xl px-2">
        <div className="flex items-stretch justify-around">
          {items.map(({ page, icon: Icon, label }) => {
            const active = current === page;
            const isCenter = page === 'new-visit';
            if (isCenter) {
              return (
                <button
                  key={page}
                  onClick={() => onNavigate(page)}
                  className="flex flex-1 flex-col items-center gap-0.5 pt-1.5 active:scale-95 transition-transform"
                >
                  <div className={`flex h-12 w-12 items-center justify-center rounded-2xl shadow-lg transition-all ${
                    active
                      ? 'bg-gradient-to-br from-primary-500 to-primary-700 shadow-primary-600/30'
                      : 'bg-gradient-to-br from-primary-400 to-primary-600 shadow-primary-500/20'
                  } -mt-5`}>
                    <Icon className="h-6 w-6 text-white" />
                  </div>
                  <span className={`text-[11px] font-semibold leading-tight ${active ? 'text-primary-700' : 'text-slate-500'}`}>
                    {label}
                  </span>
                </button>
              );
            }
            return (
              <button
                key={page}
                onClick={() => onNavigate(page)}
                className="flex flex-1 flex-col items-center gap-1 pt-3 pb-2 active:scale-95 transition-transform"
              >
                <Icon className={`h-5 w-5 transition-colors ${active ? 'text-primary-600' : 'text-slate-400'}`} />
                <span className={`text-[11px] font-semibold leading-tight ${active ? 'text-primary-700' : 'text-slate-500'}`}>
                  {label}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </nav>
  );
}
