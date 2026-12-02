import {
  getMemory,
  handleTurn,
  type ConversationMemory,
  type TurnResult,
} from './agent';
import { getSettings, type AppSettings } from './store';
import {
  cancelSpeech,
  isSpeechRecognitionSupported,
  normalizeSpeechLang,
  pickMaleVoice,
} from './voice';

interface BrowserSpeechRecognitionAlternative {
  transcript: string;
  confidence: number;
}

interface BrowserSpeechRecognitionResult {
  isFinal: boolean;
  length: number;
  [index: number]: BrowserSpeechRecognitionAlternative;
}

interface BrowserSpeechRecognitionEvent {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: BrowserSpeechRecognitionResult;
  };
}

interface BrowserSpeechRecognitionErrorEvent {
  error: string;
}

interface BrowserSpeechRecognition {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: BrowserSpeechRecognitionEvent) => void) | null;
  onspeechstart: (() => void) | null;
  onerror: ((event: BrowserSpeechRecognitionErrorEvent) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionCtor = new () => BrowserSpeechRecognition;

interface SpeechRecognitionWindow extends Window {
  SpeechRecognition?: SpeechRecognitionCtor;
  webkitSpeechRecognition?: SpeechRecognitionCtor;
}

export type VoiceLoopStatus = 'idle' | 'listening' | 'thinking' | 'speaking';

export interface VoiceEngineSnapshot {
  status: VoiceLoopStatus;
  supported: boolean;
  interimText: string;
  lastHeard: string;
  holdingLine: string | null;
  error: string | null;
  memory: ConversationMemory;
}

export interface VoiceEngineCallbacks {
  onResult?: (transcript: string, result: TurnResult) => void;
  onInterim?: (interim: string) => void;
  onStatusChange?: (status: VoiceLoopStatus) => void;
  onError?: (message: string) => void;
  onHolding?: (line: string | null) => void;
}

const SILENCE_PAUSE_MS = 1200;

export class VoiceEngine {
  private recognition: BrowserSpeechRecognition | null = null;
  private active = false;
  private speaking = false;
  private processing = false;
  private status: VoiceLoopStatus = 'idle';
  private finalBuffer = '';
  private interimBuffer = '';
  private lastHeard = '';
  private holdingLine: string | null = null;
  private error: string | null = null;
  private silenceTimer: number | null = null;
  private speechResolve: (() => void) | null = null;
  private speechFallbackTimer: number | null = null;
  private callbacks: VoiceEngineCallbacks = {};
  private listeners = new Set<(snap: VoiceEngineSnapshot) => void>();

  constructor(callbacks: VoiceEngineCallbacks = {}) {
    this.callbacks = callbacks;
  }

  isSupported(): boolean {
    return isSpeechRecognitionSupported();
  }

  isListening(): boolean {
    return this.active;
  }

  isSpeaking(): boolean {
    return this.speaking;
  }

  getSnapshot(): VoiceEngineSnapshot {
    return {
      status: this.status,
      supported: this.isSupported(),
      interimText: this.interimBuffer,
      lastHeard: this.lastHeard,
      holdingLine: this.holdingLine,
      error: this.error,
      memory: getMemory(),
    };
  }

  subscribe(listener: (snap: VoiceEngineSnapshot) => void): () => void {
    this.listeners.add(listener);
    listener(this.getSnapshot());
    return () => {
      this.listeners.delete(listener);
    };
  }

  setCallbacks(callbacks: VoiceEngineCallbacks): void {
    this.callbacks = { ...this.callbacks, ...callbacks };
  }

  private emit(): void {
    const snap = this.getSnapshot();
    for (const listener of this.listeners) {
      listener(snap);
    }
  }

  private setStatus(next: VoiceLoopStatus): void {
    if (this.status !== next) {
      this.status = next;
      this.callbacks.onStatusChange?.(next);
    }
    this.emit();
  }

  private clearSilenceTimer(): void {
    if (this.silenceTimer !== null) {
      window.clearTimeout(this.silenceTimer);
      this.silenceTimer = null;
    }
  }

  private scheduleSilenceFinalize(): void {
    this.clearSilenceTimer();
    this.silenceTimer = window.setTimeout(() => {
      this.silenceTimer = null;
      void this.flushUtterance();
    }, SILENCE_PAUSE_MS);
  }

  private matchesWakeName(text: string, wakeName: string): boolean {
    const lower = text.toLowerCase().trim();
    const wake = (wakeName || 'Hello Shan').trim().toLowerCase();
    const parts = wake.split(/\s+/).filter(Boolean);
    const shortName = parts[parts.length - 1] ?? wake;
    return (
      lower === wake ||
      lower === shortName ||
      lower.startsWith(`${wake} `) ||
      lower.startsWith(`${shortName} `)
    );
  }

  private createRecognition(settings: AppSettings): BrowserSpeechRecognition | null {
    if (typeof window === 'undefined') return null;
    const w = window as SpeechRecognitionWindow;
    const Ctor = w.SpeechRecognition ?? w.webkitSpeechRecognition;
    if (!Ctor) return null;

    const rec = new Ctor();
    rec.continuous = true;
    rec.interimResults = true;
    rec.lang = normalizeSpeechLang(settings.language);

    rec.onspeechstart = () => {
      // Barge-in: if user starts talking while agent is speaking, cancel immediately
      if (this.speaking) {
        this.cancel();
      }
      if (this.active && !this.processing) {
        this.setStatus('listening');
      }
    };

    rec.onresult = (event) => {
      // Barge-in on speech result as well
      if (this.speaking) {
        this.cancel();
      }

      let interim = '';
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const result = event.results[i];
        const transcript = result[0]?.transcript ?? '';
        if (result.isFinal) {
          this.finalBuffer = `${this.finalBuffer} ${transcript}`.trim();
        } else {
          interim = `${interim} ${transcript}`.trim();
        }
      }

      this.interimBuffer = `${this.finalBuffer} ${interim}`.trim();
      this.callbacks.onInterim?.(this.interimBuffer);
      this.emit();

      if (this.interimBuffer) {
        this.scheduleSilenceFinalize();
      }
    };

    rec.onerror = (event) => {
      if (event.error === 'no-speech' || event.error === 'aborted') {
        return;
      }
      if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
        this.error = 'Microphone permission denied. Please allow mic access or type below.';
        this.callbacks.onError?.(this.error);
        this.stop();
        return;
      }
      this.error = `Speech error: ${event.error}`;
      this.callbacks.onError?.(this.error);
      this.emit();
    };

    rec.onend = () => {
      // Keep continuous talk-to-talk loop alive while active
      if (this.active && !this.processing) {
        try {
          rec.lang = normalizeSpeechLang(getSettings().language);
          rec.start();
        } catch {
          // Ignore already-started race
        }
      }
    };

    return rec;
  }

  start(): boolean {
    if (!this.isSupported()) {
      this.error = 'Speech recognition is not supported in this browser.';
      this.callbacks.onError?.(this.error);
      this.emit();
      return false;
    }

    this.error = null;
    if (this.active) {
      this.setStatus(this.speaking ? 'speaking' : 'listening');
      return true;
    }

    const settings = getSettings();
    this.active = true;
    this.finalBuffer = '';
    this.interimBuffer = '';
    this.recognition = this.createRecognition(settings);

    try {
      this.recognition?.start();
    } catch {
      // Safe fallback if browser throws on immediate start
    }

    this.setStatus(this.speaking ? 'speaking' : 'listening');
    return true;
  }

  stop(): void {
    this.active = false;
    this.clearSilenceTimer();
    this.finalBuffer = '';
    this.interimBuffer = '';
    this.holdingLine = null;
    this.cancel();

    if (this.recognition) {
      try {
        this.recognition.onend = null;
        this.recognition.stop();
      } catch {
        // Ignore stop errors
      }
      this.recognition = null;
    }

    this.setStatus('idle');
  }

  cancel(): void {
    cancelSpeech();
    this.speaking = false;
    if (this.speechFallbackTimer !== null) {
      window.clearTimeout(this.speechFallbackTimer);
      this.speechFallbackTimer = null;
    }
    if (this.speechResolve) {
      const resolve = this.speechResolve;
      this.speechResolve = null;
      resolve();
    }
    if (this.active && !this.processing) {
      this.setStatus('listening');
    } else if (!this.active) {
      this.setStatus('idle');
    }
  }

  speak(text: string): Promise<void> {
    if (typeof window === 'undefined' || !('speechSynthesis' in window) || !text.trim()) {
      return Promise.resolve();
    }

    // Cancel any previous utterance cleanly
    this.cancel();

    const settings = getSettings();
    const synth = window.speechSynthesis;
    const normalizedLang = normalizeSpeechLang(settings.language);
    const rate = settings.slowMode ? 0.75 : 1.0;

    return new Promise<void>((resolve) => {
      const finish = () => {
        if (this.speechFallbackTimer !== null) {
          window.clearTimeout(this.speechFallbackTimer);
          this.speechFallbackTimer = null;
        }
        this.speaking = false;
        this.speechResolve = null;
        if (this.active && !this.processing) {
          this.setStatus('listening');
        } else if (!this.active) {
          this.setStatus('idle');
        }
        resolve();
      };

      this.speechResolve = finish;
      this.speaking = true;
      this.setStatus('speaking');

      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = normalizedLang;
      utterance.rate = rate;

      // Male voice first — men's voices only
      const voices = synth.getVoices();
      if (voices.length > 0) {
        const male = pickMaleVoice(voices, normalizedLang);
        if (male) {
          utterance.voice = male;
        }
      }

      utterance.onend = finish;
      utterance.onerror = finish;

      // Safety fallback in case browser speechSynthesis fails to fire onend
      const estMs = Math.max(4000, Math.min(20000, (text.length / rate) * 95));
      this.speechFallbackTimer = window.setTimeout(finish, estMs);

      synth.speak(utterance);
    });
  }

  private async flushUtterance(): Promise<void> {
    const transcript = this.interimBuffer.trim();
    this.finalBuffer = '';
    this.interimBuffer = '';
    this.callbacks.onInterim?.('');

    if (!transcript) {
      this.emit();
      return;
    }

    await this.processInput(transcript, true);
  }

  async processInput(transcript: string, speakReply = true): Promise<TurnResult> {
    const settings = getSettings();
    this.lastHeard = transcript;
    this.processing = true;
    this.holdingLine = null;
    this.setStatus('thinking');

    const wakeMatched = this.matchesWakeName(transcript, settings.wakeName);
    if (wakeMatched && !this.active && this.isSupported()) {
      this.start();
    }

    const result = await handleTurn(transcript, settings, {
      onHolding: (line) => {
        this.holdingLine = line;
        this.callbacks.onHolding?.(line);
        this.emit();
        if (speakReply) {
          void this.speak(line);
        }
      },
    });

    this.holdingLine = null;
    this.callbacks.onHolding?.(null);
    this.processing = false;
    this.callbacks.onResult?.(transcript, result);
    this.emit();

    if (speakReply) {
      await this.speak(result.spoken);
    }

    if (result.intent.kind === 'stop') {
      this.stop();
    } else if (this.active) {
      this.setStatus('listening');
      try {
        this.recognition?.start();
      } catch {
        // Already running
      }
    } else {
      this.setStatus('idle');
    }

    return result;
  }
}

let sharedEngine: VoiceEngine | null = null;

export function getVoiceEngine(): VoiceEngine {
  if (!sharedEngine) {
    sharedEngine = new VoiceEngine();
  }
  return sharedEngine;
}
