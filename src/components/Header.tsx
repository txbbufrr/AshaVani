import { HeartPulse, Wifi, WifiOff, Globe } from 'lucide-react';
import { useLang, useOnlineStatus } from '../context/LanguageContext';
import { LANGUAGES, type LangCode } from '../lib/i18n';
import { useState, useRef, useEffect } from 'react';

interface HeaderProps {
  onNavigate: (page: string) => void;
}

export function Header({ onNavigate }: HeaderProps) {
  const { lang, setLang, t } = useLang();
  const online = useOnlineStatus();
  const [langOpen, setLangOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setLangOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  return (
    <header className="sticky top-0 z-40 bg-white/90 backdrop-blur-md border-b border-slate-200/70">
      <div className="mx-auto max-w-5xl px-4 sm:px-6">
        <div className="flex h-16 items-center justify-between gap-3">
          <button
            onClick={() => onNavigate('dashboard')}
            className="flex items-center gap-2.5 active:scale-95 transition-transform"
          >
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-primary-500 to-primary-700 shadow-lg shadow-primary-600/25">
              <HeartPulse className="h-6 w-6 text-white" />
            </div>
            <div className="text-left">
              <p className="text-lg font-bold leading-none text-slate-800">{t('app_name')}</p>
              <p className="hidden sm:block text-[11px] text-slate-500 leading-none mt-0.5">{t('tagline')}</p>
            </div>
          </button>

          <div className="flex items-center gap-2">
            {/* Online/offline indicator */}
            <div className={`hidden sm:flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium ${online ? 'bg-primary-50 text-primary-700' : 'bg-warning-50 text-warning-700'}`}>
              {online ? <Wifi className="h-3.5 w-3.5" /> : <WifiOff className="h-3.5 w-3.5" />}
              {online ? 'Online' : 'Offline'}
            </div>

            {/* Language selector */}
            <div className="relative" ref={ref}>
              <button
                onClick={() => setLangOpen((v) => !v)}
                className="flex items-center gap-1.5 rounded-2xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 active:scale-95 transition"
              >
                <Globe className="h-4 w-4 text-primary-600" />
                <span>{LANGUAGES.find((l) => l.code === lang)?.nativeLabel}</span>
              </button>
              {langOpen && (
                <div className="absolute right-0 mt-2 w-44 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-xl animate-fade-in">
                  {LANGUAGES.map((l) => (
                    <button
                      key={l.code}
                      onClick={() => {
                        setLang(l.code as LangCode);
                        setLangOpen(false);
                      }}
                      className={`flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                        lang === l.code ? 'bg-primary-50 text-primary-700' : 'text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <span>{l.nativeLabel}</span>
                      <span className="text-xs text-slate-400">{l.label}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}
