import { useState } from 'react';
import { HeartPulse, Check, Volume2 } from 'lucide-react';
import { LANGUAGES, type LangCode, t as translate } from '../lib/i18n';
import { speak } from '../lib/voice';

interface LanguageSelectProps {
  onSelect: (lang: LangCode) => void;
}

export function LanguageSelect({ onSelect }: LanguageSelectProps) {
  const [selected, setSelected] = useState<LangCode | null>(null);

  const handleSelect = (lang: LangCode) => {
    setSelected(lang);
    speak(translate(lang, 'welcome'), lang);
  };

  const handleContinue = () => {
    if (selected) onSelect(selected);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-primary-50 via-white to-sky-50 flex flex-col">
      {/* Decorative top wave */}
      <div className="h-40 bg-gradient-to-br from-primary-500 to-primary-700 relative overflow-hidden rounded-b-[2.5rem]">
        <div className="absolute inset-0 opacity-20">
          <svg viewBox="0 0 400 200" className="w-full h-full" preserveAspectRatio="none">
            <path d="M0,100 Q100,50 200,100 T400,100 V200 H0 Z" fill="white" />
          </svg>
        </div>
        <div className="relative flex h-full flex-col items-center justify-center text-white">
          <div className="flex h-16 w-16 items-center justify-center rounded-3xl bg-white/20 backdrop-blur-sm mb-3">
            <HeartPulse className="h-9 w-9 text-white" />
          </div>
          <h1 className="text-2xl font-bold">AshaVani</h1>
          <p className="text-sm text-white/80 mt-1">Less paperwork, more patient care.</p>
        </div>
      </div>

      <div className="flex-1 flex flex-col items-center justify-center px-6 -mt-8">
        <div className="w-full max-w-md animate-slide-up">
          <div className="card p-6 sm:p-8">
            <div className="text-center mb-6">
              <h2 className="text-xl font-bold text-slate-800 mb-2">
                Welcome to AshaVani
              </h2>
              <p className="text-slate-600">
                Select your preferred language to begin.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3">
              {LANGUAGES.map((l) => (
                <button
                  key={l.code}
                  onClick={() => handleSelect(l.code)}
                  className={`relative flex flex-col items-center gap-2 rounded-2xl border-2 p-5 transition-all active:scale-95 ${
                    selected === l.code
                      ? 'border-primary-500 bg-primary-50 shadow-lg shadow-primary-500/15'
                      : 'border-slate-200 bg-white hover:border-slate-300'
                  }`}
                >
                  {selected === l.code && (
                    <div className="absolute top-2 right-2 flex h-5 w-5 items-center justify-center rounded-full bg-primary-500">
                      <Check className="h-3 w-3 text-white" />
                    </div>
                  )}
                  <Volume2 className="h-4 w-4 text-slate-300 absolute top-2 left-2" />
                  <span className="text-2xl font-bold text-slate-800">{l.nativeLabel}</span>
                  <span className="text-sm text-slate-500">{l.label}</span>
                </button>
              ))}
            </div>

            <button
              onClick={handleContinue}
              disabled={!selected}
              className="btn-primary w-full mt-6 py-4 text-base"
            >
              Continue
            </button>
          </div>

          <p className="text-center text-xs text-slate-400 mt-4 px-4">
            AshaVani is a decision-support prototype. It does not diagnose diseases. Healthcare professionals must verify all alerts.
          </p>
        </div>
      </div>
    </div>
  );
}
