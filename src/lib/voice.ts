export interface SpeechRecognitionLike {
  new (): unknown;
}

interface SpeechWindow extends Window {
  SpeechRecognition?: SpeechRecognitionLike;
  webkitSpeechRecognition?: SpeechRecognitionLike;
}

export interface SpeakOptions {
  rate?: number;
  lang?: string;
  preference?: 'male' | 'female';
  preferredName?: string;
  onStart?: () => void;
  onEnd?: () => void;
  onError?: () => void;
}

export function normalizeSpeechLang(lang: string): string {
  if (lang === 'ur-PK-roman') return 'ur-PK';
  return lang || 'ur-PK';
}

export function isSpeechRecognitionSupported(): boolean {
  if (typeof window === 'undefined') return false;
  const w = window as SpeechWindow;
  return Boolean(w.SpeechRecognition || w.webkitSpeechRecognition);
}

export function isSpeechSupported(): boolean {
  if (typeof window === 'undefined') return false;
  const hasSynthesis =
    'speechSynthesis' in window && typeof window.speechSynthesis !== 'undefined';
  return isSpeechRecognitionSupported() && hasSynthesis;
}

export function pickMaleVoice(
  voices: SpeechSynthesisVoice[],
  lang?: string
): SpeechSynthesisVoice | undefined {
  if (!voices.length) return undefined;

  const normalized = lang ? normalizeSpeechLang(lang).toLowerCase() : '';
  const langPrefix = normalized.split('-')[0];
  const langPool = normalized
    ? voices.filter(
        (v) =>
          v.lang.toLowerCase() === normalized ||
          v.lang.toLowerCase().startsWith(langPrefix)
      )
    : [];
  const pool = langPool.length > 0 ? langPool : voices;

  const findInPool = (list: SpeechSynthesisVoice[]) => {
    const googleUkMale = list.find((v) =>
      v.name.toLowerCase().includes('google uk english male')
    );
    if (googleUkMale) return googleUkMale;

    const namedMale = list.find((v) => {
      const lower = v.name.toLowerCase();
      if (lower.includes('female') || lower.includes('woman')) return false;
      return /\bmale\b|\bman\b|david|daniel|rishi|mark|alex|george|asad|salman|uzair/i.test(
        v.name
      );
    });
    if (namedMale) return namedMale;

    return list.find(
      (v) =>
        !/female|woman|samantha|victoria|karen|zira|susan|heera|kalpana/i.test(
          v.name
        )
    );
  };

  return findInPool(pool) ?? findInPool(voices) ?? pool[0] ?? voices[0];
}

export function pickVoiceByPreference(
  voices: SpeechSynthesisVoice[],
  preference: 'male' | 'female',
  lang?: string,
  preferredName?: string
): SpeechSynthesisVoice | undefined {
  if (!voices.length) return undefined;

  const exactName = preferredName?.trim();
  if (exactName) {
    const namedVoice = voices.find((v) => v.name === exactName);
    if (namedVoice) return namedVoice;
  }

  if (preference === 'male') {
    return pickMaleVoice(voices, lang);
  }

  const normalized = lang ? normalizeSpeechLang(lang).toLowerCase() : '';
  const langPrefix = normalized.split('-')[0];
  const langMatches = normalized
    ? voices.filter(
        (v) =>
          v.lang.toLowerCase() === normalized ||
          v.lang.toLowerCase().startsWith(langPrefix)
      )
    : [];

  const pool = langMatches.length > 0 ? langMatches : voices;

  const femaleVoice = pool.find((v) =>
    /female|woman|samantha|victoria|karen|zira|susan|google uk english female/i.test(
      v.name
    )
  );
  return femaleVoice ?? pool[0] ?? voices[0];
}

export function cancelSpeech(): void {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}

export function speak(
  text: string,
  langOrOptions: string | SpeakOptions = 'ur-PK',
  preference: 'male' | 'female' = 'male',
  preferredName?: string
): boolean {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    if (typeof langOrOptions === 'object') {
      langOrOptions.onEnd?.();
    }
    return false;
  }

  const opts: SpeakOptions =
    typeof langOrOptions === 'string'
      ? { lang: langOrOptions, preference, preferredName }
      : langOrOptions;

  const synth = window.speechSynthesis;
  const normalizedLang = normalizeSpeechLang(opts.lang ?? 'ur-PK');
  const voicePref = opts.preference ?? 'male';
  const voiceModelName = opts.preferredName ?? preferredName;
  synth.cancel();

  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = normalizedLang;
  if (typeof opts.rate === 'number' && Number.isFinite(opts.rate)) {
    utterance.rate = Math.min(2, Math.max(0.5, opts.rate));
  }

  const voices = synth.getVoices();
  if (voices.length > 0) {
    const chosen = pickVoiceByPreference(
      voices,
      voicePref,
      normalizedLang,
      voiceModelName
    );
    if (chosen) {
      utterance.voice = chosen;
    }
  }

  if (opts.onStart) utterance.onstart = opts.onStart;
  if (opts.onEnd) utterance.onend = opts.onEnd;
  if (opts.onError) utterance.onerror = opts.onError;

  synth.speak(utterance);
  return true;
}
