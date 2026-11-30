import {
  getSpeechRecognition,
  isSpeechSynthesisSupported,
  type SpeechRecognition,
  type SpeechRecognitionEvent,
  type SpeechRecognitionErrorEvent,
} from './speechTypes';

export interface RecognitionHandlers {
  onInterim?: (text: string) => void;
  onFinal?: (text: string) => void;
  onError?: (error: string) => void;
  onEnd?: () => void;
  onStart?: () => void;
}

export class VoiceRecorder {
  private recognition: SpeechRecognition | null = null;
  private handlers: RecognitionHandlers = {};

  constructor(lang: string) {
    const SR = getSpeechRecognition();
    if (!SR) return;
    this.recognition = new SR();
    this.recognition.lang = lang;
    this.recognition.continuous = true;
    this.recognition.interimResults = true;
    this.recognition.maxAlternatives = 1;
  }

  isSupported(): boolean {
    return this.recognition !== null;
  }

  start(handlers: RecognitionHandlers) {
    if (!this.recognition) {
      handlers.onError?.('unsupported');
      return;
    }
    this.handlers = handlers;
    this.recognition.onstart = () => this.handlers.onStart?.();
    this.recognition.onresult = (event: SpeechRecognitionEvent) => {
      let interim = '';
      let final = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        const transcript = result[0].transcript;
        if (result.isFinal) final += transcript;
        else interim += transcript;
      }
      if (interim) this.handlers.onInterim?.(interim);
      if (final) this.handlers.onFinal?.(final);
    };
    this.recognition.onerror = (event: SpeechRecognitionErrorEvent) => {
      this.handlers.onError?.(event.error);
    };
    this.recognition.onend = () => this.handlers.onEnd?.();
    try {
      this.recognition.start();
    } catch {
      // start() throws if already started — ignore
    }
  }

  stop() {
    try {
      this.recognition?.stop();
    } catch {
      // ignore
    }
  }

  abort() {
    try {
      this.recognition?.abort();
    } catch {
      // ignore
    }
  }
}

export function speak(text: string, lang: string): Promise<void> {
  return new Promise((resolve) => {
    if (!isSpeechSynthesisSupported() || !text) {
      resolve();
      return;
    }
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      // Map our lang codes to BCP-47 for TTS
      const langMap: Record<string, string> = {
        en: 'en-IN',
        te: 'te-IN',
        hi: 'hi-IN',
        mr: 'mr-IN',
      };
      utter.lang = langMap[lang] ?? 'en-IN';
      utter.rate = 0.9;
      utter.onend = () => resolve();
      utter.onerror = () => resolve();
      window.speechSynthesis.speak(utter);
    } catch {
      resolve();
    }
  });
}

export function stopSpeaking() {
  if (isSpeechSynthesisSupported()) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore
    }
  }
}

let cachedAudioContext: AudioContext | null = null;

export function playBeep(frequency = 880, durationMs = 350): Promise<void> {
  return new Promise((resolve) => {
    try {
      if (!cachedAudioContext) {
        const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        cachedAudioContext = new Ctx();
      }
      const ctx = cachedAudioContext;
      if (ctx.state === 'suspended') ctx.resume();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.frequency.value = frequency;
      osc.type = 'sine';
      gain.gain.setValueAtTime(0.0001, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.3, ctx.currentTime + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + durationMs / 1000);
      osc.start();
      osc.stop(ctx.currentTime + durationMs / 1000);
      osc.onended = () => resolve();
    } catch {
      resolve();
    }
  });
}
