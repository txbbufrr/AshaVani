import { useState, useEffect } from 'react';
import { LanguageProvider, useLang } from './context/LanguageContext';
import { LanguageSelect } from './components/LanguageSelect';
import { Header } from './components/Header';
import { BottomNav } from './components/BottomNav';
import { Dashboard } from './pages/Dashboard';
import { NewVisit } from './pages/NewVisit';
import { Records } from './pages/Records';
import { Alerts } from './pages/Alerts';
import type { LangCode } from './lib/i18n';

type Page = 'dashboard' | 'new-visit' | 'records' | 'alerts';

function AshaVaniApp() {
  const { t } = useLang();
  const [page, setPage] = useState<Page>('dashboard');
  const [langSet, setLangSet] = useState<boolean>(() => {
    try {
      return !!localStorage.getItem('ashavani_lang');
    } catch {
      return false;
    }
  });

  // Scroll to top on page change
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [page]);

  if (!langSet) {
    return (
      <LanguageSelect
        onSelect={(_lang: LangCode) => {
          setLangSet(true);
          setPage('dashboard');
        }}
      />
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <Header onNavigate={(p) => setPage(p as Page)} />

      <main className="flex-1 mx-auto w-full max-w-5xl pb-24">
        {page === 'dashboard' && <Dashboard onNavigate={(p) => setPage(p as Page)} />}
        {page === 'new-visit' && (
          <NewVisit
            onSaved={() => setPage('dashboard')}
            onNavigate={(p) => setPage(p as Page)}
          />
        )}
        {page === 'records' && <Records onNavigate={(p) => setPage(p as Page)} />}
        {page === 'alerts' && <Alerts onNavigate={(p) => setPage(p as Page)} />}
      </main>

      <BottomNav current={page} onNavigate={(p) => setPage(p)} />

      {/* Footer disclaimer on non-visit pages */}
      {page !== 'new-visit' && (
        <div className="fixed bottom-0 left-0 right-0 z-30 pointer-events-none">
          <p className="sr-only">{t('disclaimer')}</p>
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <LanguageProvider>
      <AshaVaniApp />
    </LanguageProvider>
  );
}
