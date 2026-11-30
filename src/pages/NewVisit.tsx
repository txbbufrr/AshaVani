import { useState, useRef, useEffect, useCallback } from 'react';
import { Mic, MicOff, Square, Check, Pencil, RefreshCw, Save, ArrowLeft, Volume2, Loader2, AlertCircle, Keyboard } from 'lucide-react';
import { useLang, useOnlineStatus } from '../context/LanguageContext';
import { VoiceRecorder, speak, stopSpeaking, playBeep } from '../lib/voice';
import { isSpeechRecognitionSupported, isSpeechSynthesisSupported } from '../lib/speechTypes';
import { extractPatientInfo, buildSummary } from '../lib/extract';
import { evaluateAlerts, DEFAULT_THRESHOLDS } from '../lib/alerts';
import { createPatient, addPendingRecord, isOnline } from '../lib/data';
import type { HealthAlert, RiskLevel, Patient } from '../lib/supabase';
import { SR_LANG_MAP, type LangCode } from '../lib/i18n';
import { AlertBanner, InlineNotice } from '../components/AlertBanner';

type Step = 'prompt' | 'recording' | 'review' | 'alert' | 'saved';

interface FormFields {
  name: string;
  age: string;
  pregnancy_status: 'pregnant' | 'not_pregnant' | 'postpartum' | 'unknown';
  pregnancy_duration_weeks: string;
  bp_systolic: string;
  bp_diastolic: string;
  symptoms: string;
}

const emptyForm: FormFields = {
  name: '',
  age: '',
  pregnancy_status: 'unknown',
  pregnancy_duration_weeks: '',
  bp_systolic: '',
  bp_diastolic: '',
  symptoms: '',
};

interface NewVisitProps {
  onSaved: () => void;
  onNavigate: (page: 'dashboard' | 'records') => void;
}

export function NewVisit({ onSaved, onNavigate }: NewVisitProps) {
  const { lang, t } = useLang();
  const online = useOnlineStatus();
  const srSupported = isSpeechRecognitionSupported();
  const ttsSupported = isSpeechSynthesisSupported();

  const [step, setStep] = useState<Step>('prompt');
  const [interim, setInterim] = useState('');
  const [transcript, setTranscript] = useState('');
  const [form, setForm] = useState<FormFields>(emptyForm);
  const [alerts, setAlerts] = useState<HealthAlert[]>([]);
  const [risk, setRisk] = useState<RiskLevel>('low');
  const [error, setError] = useState<string | null>(null);
  const [bpUnclear, setBpUnclear] = useState(false);
  const [missingFields, setMissingFields] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [reading, setReading] = useState(false);

  const recorderRef = useRef<VoiceRecorder | null>(null);
  const transcriptRef = useRef('');

  useEffect(() => {
    recorderRef.current = new VoiceRecorder(SR_LANG_MAP[lang as LangCode] ?? 'en-IN');
    return () => {
      recorderRef.current?.abort();
      stopSpeaking();
    };
  }, [lang]);

  const startRecording = useCallback(async () => {
    setError(null);
    setInterim('');
    setTranscript('');
    transcriptRef.current = '';
    setStep('recording');

    if (!srSupported) {
      setError(t('mic_unsupported'));
      setStep('review');
      return;
    }

    // Play beep then start
    await playBeep(880, 300);

    const recorder = recorderRef.current!;
    recorder.start({
      onInterim: (text) => setInterim(text),
      onFinal: (text) => {
        transcriptRef.current = (transcriptRef.current + ' ' + text).trim();
        setTranscript(transcriptRef.current);
        setInterim('');
      },
      onError: (err) => {
        if (err === 'not-allowed' || err === 'service-not-allowed') {
          setError(t('mic_denied'));
        } else if (err === 'no-speech' || err === 'audio-capture') {
          setError(t('noise_warning'));
        } else if (err === 'network') {
          setError(t('no_internet'));
        } else {
          setError(t('noise_warning'));
        }
        setStep('prompt');
      },
      onEnd: () => {
        // When recognition ends naturally, process the transcript
        const final = transcriptRef.current.trim();
        if (final) {
          processTranscript(final);
        } else if (step === 'recording') {
          setStep('prompt');
        }
      },
    });
  }, [srSupported, t, step]);

  const stopRecording = useCallback(() => {
    recorderRef.current?.stop();
  }, []);

  const processTranscript = useCallback(
    (text: string) => {
      const extracted = extractPatientInfo(text);
      setBpUnclear(extracted.bpUnclear);
      setForm({
        name: extracted.name,
        age: extracted.age?.toString() ?? '',
        pregnancy_status: extracted.pregnancy_status,
        pregnancy_duration_weeks: extracted.pregnancy_duration_weeks?.toString() ?? '',
        bp_systolic: extracted.bp_systolic?.toString() ?? '',
        bp_diastolic: extracted.bp_diastolic?.toString() ?? '',
        symptoms: extracted.symptoms,
      });
      const result = evaluateAlerts(
        {
          age: extracted.age,
          pregnancy_status: extracted.pregnancy_status,
          pregnancy_duration_weeks: extracted.pregnancy_duration_weeks,
          bp_systolic: extracted.bp_systolic,
          bp_diastolic: extracted.bp_diastolic,
          symptoms: extracted.symptoms,
        },
        DEFAULT_THRESHOLDS,
      );
      setAlerts(result.alerts);
      setRisk(result.risk);
      setStep('review');

      // Read back the extracted info if TTS is supported
      if (ttsSupported) {
        const summary = buildSummary(extracted, lang);
        setReading(true);
        speak(summary + ' ' + t('is_correct'), lang).then(() => setReading(false));
      }
    },
    [lang, t, ttsSupported],
  );

  const handleConfirm = () => {
    // Validate required fields
    const missing: string[] = [];
    if (!form.name.trim()) missing.push(t('patient_name'));
    if (!form.age.trim()) missing.push(t('age'));
    if (missing.length > 0) {
      setMissingFields(missing);
      return;
    }
    setMissingFields([]);

    // Re-evaluate alerts with possibly edited data
    const data = formToData(form);
    const result = evaluateAlerts(data, DEFAULT_THRESHOLDS);
    setAlerts(result.alerts);
    setRisk(result.risk);
    setStep('alert');
  };

  const handleRecordAgain = () => {
    stopSpeaking();
    setReading(false);
    setForm(emptyForm);
    setAlerts([]);
    setRisk('low');
    setBpUnclear(false);
    setMissingFields([]);
    startRecording();
  };

  const handleSave = async () => {
    setSaving(true);
    const data = formToData(form);
    const result = evaluateAlerts(data, DEFAULT_THRESHOLDS);

    const input = {
      name: form.name.trim(),
      age: form.age ? parseInt(form.age, 10) : null,
      pregnancy_status: form.pregnancy_status,
      pregnancy_duration_weeks: form.pregnancy_duration_weeks ? parseInt(form.pregnancy_duration_weeks, 10) : null,
      bp_systolic: form.bp_systolic ? parseInt(form.bp_systolic, 10) : null,
      bp_diastolic: form.bp_diastolic ? parseInt(form.bp_diastolic, 10) : null,
      symptoms: form.symptoms || null,
      risk_level: result.risk,
      alerts: result.alerts,
      language: lang,
      raw_transcript: transcript || null,
      status: 'confirmed' as const,
    };

    if (!isOnline()) {
      addPendingRecord({ ...input, status: 'pending' });
      setSaving(false);
      setStep('saved');
      return;
    }

    const { error: saveError } = await createPatient(input);
    if (saveError) {
      // Fallback to offline save
      addPendingRecord({ ...input, status: 'pending' });
    }
    setSaving(false);
    setStep('saved');
  };

  const readAloud = () => {
    if (reading) {
      stopSpeaking();
      setReading(false);
      return;
    }
    const summary = buildSummary(
      {
        name: form.name,
        age: form.age ? parseInt(form.age, 10) : null,
        pregnancy_status: form.pregnancy_status,
        pregnancy_duration_weeks: form.pregnancy_duration_weeks ? parseInt(form.pregnancy_duration_weeks, 10) : null,
        bp_systolic: form.bp_systolic ? parseInt(form.bp_systolic, 10) : null,
        bp_diastolic: form.bp_diastolic ? parseInt(form.bp_diastolic, 10) : null,
        symptoms: form.symptoms,
        bpUnclear: false,
      },
      lang,
    );
    setReading(true);
    speak(summary + ' ' + t('is_correct'), lang).then(() => setReading(false));
  };

  const update = (field: keyof FormFields, value: string) => {
    setForm((f) => ({ ...f, [field]: value }));
    setMissingFields([]);
  };

  return (
    <div className="px-4 sm:px-6 py-6 animate-fade-in">
      {/* Back button */}
      <button
        onClick={() => onNavigate('dashboard')}
        className="flex items-center gap-1.5 text-sm font-semibold text-slate-500 hover:text-slate-700 mb-4 active:scale-95 transition"
      >
        <ArrowLeft className="h-4 w-4" />
        {t('back')}
      </button>

      {/* Step indicator */}
      <StepIndicator step={step} t={t} />

      {/* Error */}
      {error && (
        <div className="mb-4">
          <InlineNotice type="warning" message={error} onClose={() => setError(null)} />
        </div>
      )}

      {/* STEP: Prompt */}
      {step === 'prompt' && (
        <div className="flex flex-col items-center text-center py-8 animate-slide-up">
          <div className="relative mb-8">
            <div className="absolute inset-0 rounded-full bg-primary-400/30 animate-pulse-ring" />
            <div className="relative flex h-32 w-32 items-center justify-center rounded-full bg-gradient-to-br from-primary-500 to-primary-700 shadow-2xl shadow-primary-600/30">
              <Mic className="h-12 w-12 text-white" />
            </div>
          </div>
          <h2 className="text-xl font-bold text-slate-800 mb-2">{t('speak_after_beep')}</h2>
          <p className="text-slate-500 text-sm max-w-sm mb-8">
            e.g. "Sunita, age 26, seven months pregnant, BP 145 over 95, severe headache and swelling."
          </p>

          {!srSupported && (
            <div className="mb-6 w-full max-w-sm">
              <InlineNotice type="info" message={t('mic_unsupported')} />
            </div>
          )}

          <button
            onClick={startRecording}
            disabled={!srSupported && !online}
            className="btn-primary px-10 py-5 text-lg shadow-xl shadow-primary-600/30"
          >
            <Mic className="h-6 w-6" />
            {t('start_visit')}
          </button>

          {!srSupported && (
            <button
              onClick={() => {
                setForm(emptyForm);
                setStep('review');
              }}
              className="btn-secondary mt-4 px-6 py-3"
            >
              <Keyboard className="h-5 w-5" />
              {t('manual_entry')}
            </button>
          )}
        </div>
      )}

      {/* STEP: Recording */}
      {step === 'recording' && (
        <div className="flex flex-col items-center text-center py-8 animate-slide-up">
          <div className="relative mb-6">
            <div className="absolute inset-0 rounded-full bg-danger-400/30 animate-pulse-ring" />
            <div className="relative flex h-32 w-32 items-center justify-center rounded-full bg-gradient-to-br from-danger-500 to-danger-600 shadow-2xl shadow-danger-600/30">
              {/* Waveform animation */}
              <div className="flex items-end gap-1 h-12">
                {[0.5, 0.8, 0.3, 1, 0.6, 0.9, 0.4, 0.7].map((_, i) => (
                  <div
                    key={i}
                    className="w-1.5 bg-white rounded-full animate-wave"
                    style={{ height: '100%', animationDelay: `${i * 0.1}s` }}
                  />
                ))}
              </div>
            </div>
          </div>
          <h2 className="text-xl font-bold text-danger-600 mb-3">{t('listening')}</h2>

          {/* Live transcript */}
          <div className="w-full max-w-lg min-h-[80px] rounded-2xl bg-white border border-slate-200 p-4 mb-6">
            {transcript || interim ? (
              <p className="text-slate-700 text-left leading-relaxed">
                {transcript} <span className="text-slate-400">{interim}</span>
              </p>
            ) : (
              <p className="text-slate-400 text-sm">Listening… speak the patient's details.</p>
            )}
          </div>

          <button
            onClick={stopRecording}
            className="btn-danger px-10 py-5 text-lg shadow-xl shadow-danger-600/30"
          >
            <Square className="h-6 w-6" />
            {t('done')}
          </button>
          <button
            onClick={() => {
              recorderRef.current?.abort();
              setStep('prompt');
            }}
            className="btn-secondary mt-3 px-6 py-3"
          >
            {t('cancel')}
          </button>
        </div>
      )}

      {/* STEP: Review */}
      {(step === 'review' || step === 'alert') && (
        <div className="space-y-5 animate-slide-up">
          <div className="card p-5 sm:p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold text-slate-800">{t('review_info')}</h2>
              {ttsSupported && (
                <button
                  onClick={readAloud}
                  className="flex items-center gap-1.5 rounded-xl bg-sky-50 px-3 py-2 text-sm font-semibold text-sky-700 active:scale-95 transition"
                >
                  {reading ? <Square className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
                  {reading ? t('stop_reading') : t('read_aloud')}
                </button>
              )}
            </div>

            {transcript && (
              <div className="mb-4 rounded-xl bg-slate-50 p-3 border border-slate-100">
                <p className="text-xs font-semibold text-slate-400 uppercase mb-1">{t('transcript')}</p>
                <p className="text-sm text-slate-600 italic">{transcript}</p>
              </div>
            )}

            <div className="space-y-4">
              <Field label={t('patient_name')} required={missingFields.includes(t('patient_name'))}>
                <input
                  className="input"
                  value={form.name}
                  onChange={(e) => update('name', e.target.value)}
                  placeholder={t('enter_name')}
                />
              </Field>

              <div className="grid grid-cols-2 gap-3">
                <Field label={t('age')} required={missingFields.includes(t('age'))}>
                  <input
                    className="input"
                    type="number"
                    inputMode="numeric"
                    value={form.age}
                    onChange={(e) => update('age', e.target.value)}
                    placeholder="e.g. 26"
                  />
                </Field>
                <Field label={t('pregnancy_status')}>
                  <select
                    className="input"
                    value={form.pregnancy_status}
                    onChange={(e) => update('pregnancy_status', e.target.value as FormFields['pregnancy_status'])}
                  >
                    <option value="unknown">{t('unknown')}</option>
                    <option value="pregnant">{t('pregnant')}</option>
                    <option value="not_pregnant">{t('not_pregnant')}</option>
                    <option value="postpartum">{t('postpartum')}</option>
                  </select>
                </Field>
              </div>

              {form.pregnancy_status === 'pregnant' && (
                <Field label={`${t('pregnancy_duration')} (${t('weeks')})`}>
                  <input
                    className="input"
                    type="number"
                    inputMode="numeric"
                    value={form.pregnancy_duration_weeks}
                    onChange={(e) => update('pregnancy_duration_weeks', e.target.value)}
                    placeholder="e.g. 28"
                  />
                </Field>
              )}

              <div className="grid grid-cols-2 gap-3">
                <Field label={`${t('blood_pressure')} (Systolic)`} highlight={bpUnclear}>
                  <input
                    className="input"
                    type="number"
                    inputMode="numeric"
                    value={form.bp_systolic}
                    onChange={(e) => update('bp_systolic', e.target.value)}
                    placeholder="e.g. 120"
                  />
                </Field>
                <Field label={`${t('blood_pressure')} (Diastolic)`} highlight={bpUnclear}>
                  <input
                    className="input"
                    type="number"
                    inputMode="numeric"
                    value={form.bp_diastolic}
                    onChange={(e) => update('bp_diastolic', e.target.value)}
                    placeholder="e.g. 80"
                  />
                </Field>
              </div>
              {bpUnclear && (
                <div className="flex items-center gap-2 rounded-xl bg-warning-50 px-3 py-2 text-sm text-warning-700">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  {t('repeat_bp')}
                </div>
              )}

              <Field label={t('symptoms')}>
                <textarea
                  className="input min-h-[80px] resize-y"
                  value={form.symptoms}
                  onChange={(e) => update('symptoms', e.target.value)}
                  placeholder={t('no_symptoms')}
                />
              </Field>
            </div>

            {missingFields.length > 0 && (
              <div className="mt-4">
                <InlineNotice type="warning" message={`${t('missing_fields')} ${missingFields.join(', ')}`} />
              </div>
            )}
          </div>

          {/* Alert banner */}
          {step === 'alert' && alerts.length > 0 && (
            <AlertBanner alerts={alerts} />
          )}

          {/* Confirmation question */}
          {step === 'review' && (
            <>
              <div className="text-center py-2">
                <p className="text-lg font-bold text-slate-800">{t('is_correct')}</p>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <button
                  onClick={handleConfirm}
                  className="btn-primary py-4 flex-col gap-1"
                >
                  <Check className="h-5 w-5" />
                  {t('confirm')}
                </button>
                <button
                  onClick={() => {/* stay in review to edit */}}
                  className="btn-secondary py-4 flex-col gap-1"
                >
                  <Pencil className="h-5 w-5" />
                  {t('edit')}
                </button>
                <button
                  onClick={handleRecordAgain}
                  className="btn-secondary py-4 flex-col gap-1"
                >
                  <RefreshCw className="h-5 w-5" />
                  {t('record_again')}
                </button>
              </div>
            </>
          )}

          {/* Save step */}
          {step === 'alert' && (
            <div className="space-y-3">
              <button
                onClick={handleSave}
                disabled={saving}
                className="btn-primary w-full py-4 text-base"
              >
                {saving ? <Loader2 className="h-5 w-5 animate-spin" /> : <Save className="h-5 w-5" />}
                {saving ? '…' : t('save_record')}
              </button>
              <button
                onClick={() => setStep('review')}
                className="btn-secondary w-full py-3"
              >
                <ArrowLeft className="h-4 w-4" />
                {t('edit')}
              </button>
              <button
                onClick={handleRecordAgain}
                className="btn-secondary w-full py-3"
              >
                <RefreshCw className="h-4 w-4" />
                {t('record_again')}
              </button>
            </div>
          )}
        </div>
      )}

      {/* STEP: Saved */}
      {step === 'saved' && (
        <div className="flex flex-col items-center text-center py-12 animate-slide-up">
          <div className="flex h-24 w-24 items-center justify-center rounded-full bg-primary-100 mb-6">
            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-primary-500 shadow-lg shadow-primary-500/30">
              <Check className="h-8 w-8 text-white" />
            </div>
          </div>
          <h2 className="text-xl font-bold text-slate-800 mb-2">{t('saved_success')}</h2>
          <p className="text-slate-500 text-sm mb-8 max-w-xs">
            {online ? t('all_synced') : t('offline_saved')}
          </p>
          <div className="flex flex-col w-full max-w-xs gap-3">
            <button onClick={handleRecordAgain} className="btn-primary py-4">
              <Mic className="h-5 w-5" />
              {t('record_again')}
            </button>
            <button onClick={() => onNavigate('records')} className="btn-secondary py-3">
              <FolderOpenIcon />
              {t('records')}
            </button>
            <button onClick={onSaved} className="btn-secondary py-3">
              {t('dashboard')}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function FolderOpenIcon() {
  return (
    <svg className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 9.776c.626-.281 1.256-.526 1.886-.776m0 0c2.553-1.06 4.85-1.96 6.614-2.676m-8.5 3.452L12 13.5m0 0l4.136-1.724M12 13.5l-4.136 1.724M19.5 9.776c-.626-.281-1.256-.526-1.886-.776m1.886.776L12 13.5m7.5-3.724L12 5.1m7.5 4.676v9.05a.75.75 0 01-.294.591l-7.5 5.25a.75.75 0 01-.882 0l-7.5-5.25a.75.75 0 01-.294-.591v-9.05" />
    </svg>
  );
}

function formToData(form: FormFields) {
  return {
    age: form.age ? parseInt(form.age, 10) : null,
    pregnancy_status: form.pregnancy_status,
    pregnancy_duration_weeks: form.pregnancy_duration_weeks ? parseInt(form.pregnancy_duration_weeks, 10) : null,
    bp_systolic: form.bp_systolic ? parseInt(form.bp_systolic, 10) : null,
    bp_diastolic: form.bp_diastolic ? parseInt(form.bp_diastolic, 10) : null,
    symptoms: form.symptoms || null,
  };
}

function StepIndicator({ step, t }: { step: Step; t: (k: string) => string }) {
  const steps: { key: Step; label: string }[] = [
    { key: 'prompt', label: t('start_visit') },
    { key: 'recording', label: t('recording') },
    { key: 'review', label: t('review_info') },
    { key: 'alert', label: t('save_record') },
    { key: 'saved', label: t('saved_success') },
  ];
  const currentIndex = steps.findIndex((s) => s.key === step);

  return (
    <div className="flex items-center gap-1 mb-6 overflow-x-auto pb-1">
      {steps.map((s, i) => (
        <div key={s.key} className="flex items-center gap-1 shrink-0">
          <div className={`flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold transition ${
            i === currentIndex ? 'bg-primary-100 text-primary-700' :
            i < currentIndex ? 'bg-primary-50 text-primary-600' :
            'bg-slate-100 text-slate-400'
          }`}>
            <span className={`flex h-4 w-4 items-center justify-center rounded-full text-[10px] ${
              i === currentIndex ? 'bg-primary-500 text-white' :
              i < currentIndex ? 'bg-primary-400 text-white' :
              'bg-slate-300 text-white'
            }`}>{i + 1}</span>
            <span className="hidden sm:inline">{s.label}</span>
          </div>
          {i < steps.length - 1 && <div className="h-px w-3 bg-slate-200" />}
        </div>
      ))}
    </div>
  );
}

function Field({
  label,
  children,
  required,
  highlight,
}: {
  label: string;
  children: React.ReactNode;
  required?: boolean;
  highlight?: boolean;
}) {
  return (
    <div>
      <label className={`label ${required ? 'text-danger-600' : ''} ${highlight ? 'text-warning-600' : ''}`}>
        {label}
        {required && <span className="text-danger-500"> *</span>}
      </label>
      {children}
    </div>
  );
}
