import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { CheckIcon, RefreshIcon, SettingsIcon } from '../components/Icons';
import { getAllModePacks, getModePack } from '../lib/modes';
import {
  getSettings,
  resetSetupGuide,
  saveSettings,
  type AssistantMode,
} from '../lib/store';

export interface DeviceVoiceOption {
  name: string;
  lang: string;
}

const LANGUAGE_OPTIONS = [
  { value: 'ur-PK', label: 'Urdu (ur-PK)' },
  { value: 'ur-PK-roman', label: 'Roman Urdu (ur-PK-roman)' },
  { value: 'en-US', label: 'English (en-US)' },
  { value: 'pa-IN', label: 'Punjabi (pa-IN)' },
  { value: 'skr', label: 'Saraiki (skr)' },
  { value: 'sd-PK', label: 'Sindhi (sd-PK)' },
  { value: 'ps-AF', label: 'Pashto (ps-AF)' },
  { value: 'hi-IN', label: 'Hindi (hi-IN)' },
  { value: 'bn-BD', label: 'Bengali (bn-BD)' },
  { value: 'ta-IN', label: 'Tamil (ta-IN)' },
  { value: 'ar-SA', label: 'Arabic (ar-SA)' },
  { value: 'fr-FR', label: 'French (fr-FR)' },
  { value: 'es-ES', label: 'Spanish (es-ES)' },
  { value: 'de-DE', label: 'German (de-DE)' },
  { value: 'tr-TR', label: 'Turkish (tr-TR)' },
  { value: 'id-ID', label: 'Indonesian (id-ID)' },
  { value: 'sw-KE', label: 'Swahili (sw-KE)' },
  { value: 'zh-CN', label: 'Chinese (zh-CN)' },
];

function readDeviceVoices(): DeviceVoiceOption[] {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return [];
  }
  const raw = window.speechSynthesis.getVoices();
  const seen = new Set<string>();
  const unique: DeviceVoiceOption[] = [];
  for (const v of raw) {
    if (!v.name) continue;
    const key = `${v.name}::${v.lang}`;
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push({ name: v.name, lang: v.lang });
  }
  return unique;
}

export function Settings() {
  const initial = getSettings();

  const [wakeName, setWakeName] = useState(initial.wakeName);
  const [language, setLanguage] = useState(initial.language);
  const [voice, setVoice] = useState<'male' | 'female'>(initial.voice);
  const [voiceModel, setVoiceModel] = useState(initial.voiceModel || '');
  const [deviceVoices, setDeviceVoices] = useState<DeviceVoiceOption[]>(() =>
    readDeviceVoices()
  );
  const [slowMode, setSlowMode] = useState(initial.slowMode);
  const [mode, setMode] = useState<AssistantMode>(initial.mode || 'default');
  const [setupDone, setSetupDone] = useState(initial.setupDone);
  const [morningBriefingTime, setMorningBriefingTime] = useState(
    initial.morningBriefingTime || '08:00'
  );
  const [geminiApiKey, setGeminiApiKey] = useState(initial.geminiApiKey);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      return;
    }
    const synth = window.speechSynthesis;
    const refreshVoices = () => {
      setDeviceVoices(readDeviceVoices());
    };
    refreshVoices();
    if (typeof synth.addEventListener === 'function') {
      synth.addEventListener('voiceschanged', refreshVoices);
      return () => {
        synth.removeEventListener('voiceschanged', refreshVoices);
      };
    }
    return undefined;
  }, []);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const updated = saveSettings({
      wakeName,
      language,
      voice,
      voiceModel,
      slowMode,
      mode,
      morningBriefingTime,
      geminiApiKey,
    });
    setWakeName(updated.wakeName);
    setVoiceModel(updated.voiceModel);
    setSlowMode(updated.slowMode);
    setMode(updated.mode);
    setMorningBriefingTime(updated.morningBriefingTime);
    setSaved(true);
    window.setTimeout(() => setSaved(false), 3000);
  };

  return (
    <>
      <div className="page-header">
        <div>
          <h1 className="page-title">Settings</h1>
          <p className="page-subtitle">Make Hello Shan work your way</p>
        </div>
        <span className="feature-icon icon-cyan">
          <SettingsIcon size={20} />
        </span>
      </div>

      <form onSubmit={handleSubmit} className="card form-stack">
        <label className="field">
          <span className="field-label">Wake name (what you call me)</span>
          <input
            type="text"
            className="input"
            value={wakeName}
            maxLength={40}
            onChange={(e) => setWakeName(e.target.value)}
            placeholder="Hello Shan"
          />
          <span className="field-hint">
            Default is &ldquo;Hello Shan&rdquo;. You can pick any name up to 40
            letters.
          </span>
        </label>

        <label className="field">
          <span className="field-label">Language</span>
          <select
            className="select"
            value={language}
            onChange={(e) => setLanguage(e.target.value)}
          >
            {LANGUAGE_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </label>

        <label className="field">
          <span className="field-label">Voice</span>
          <select
            className="select"
            value={voice}
            onChange={(e) =>
              setVoice(e.target.value === 'female' ? 'female' : 'male')
            }
          >
            <option value="male">Male (Default)</option>
            <option value="female">Female</option>
          </select>
        </label>

        <label className="field">
          <span className="field-label">Voice style</span>
          <select
            className="select"
            value={voiceModel}
            onChange={(e) => setVoiceModel(e.target.value)}
          >
            <option value="">Auto (matches your language)</option>
            {voiceModel &&
              deviceVoices.length > 0 &&
              !deviceVoices.some((v) => v.name === voiceModel) && (
                <option value={voiceModel}>
                  {voiceModel} (saved — not on this phone)
                </option>
              )}
            {deviceVoices.map((v) => (
              <option key={`${v.name}::${v.lang}`} value={v.name}>
                {v.name} ({v.lang})
              </option>
            ))}
          </select>
          <span className="field-hint">
            Voices installed on your phone or computer.
          </span>
        </label>

        <label className="field">
          <span className="field-label">Helper mode</span>
          <select
            className="select"
            value={mode}
            onChange={(e) => setMode(e.target.value as AssistantMode)}
          >
            {getAllModePacks().map((pack) => (
              <option key={pack.id} value={pack.id}>
                {pack.label}
              </option>
            ))}
          </select>
          <span className="field-hint">
            {getModePack(mode).description}
          </span>
        </label>

        <label className="slow-mode-row">
          <input
            type="checkbox"
            checked={slowMode}
            onChange={(e) => setSlowMode(e.target.checked)}
          />
          <span>Slow voice — speaks slower, one step at a time</span>
        </label>

        {setupDone && (
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => {
              resetSetupGuide();
              setSetupDone(false);
            }}
          >
            <RefreshIcon size={15} />
            Show quick setup steps again
          </button>
        )}

        <label className="field">
          <span className="field-label">Morning summary time</span>
          <input
            type="time"
            className="input"
            value={morningBriefingTime}
            onChange={(e) => setMorningBriefingTime(e.target.value)}
          />
          <span className="field-hint">
            Default 8:00 AM — when your daily summary is ready on the Dashboard.
          </span>
        </label>

        <label className="field">
          <span className="field-label">Smart AI key (optional)</span>
          <input
            type="password"
            className="input"
            value={geminiApiKey}
            onChange={(e) => setGeminiApiKey(e.target.value)}
            placeholder="Paste your key (optional)"
            autoComplete="off"
          />
          <span className="field-hint">
            Saved only on your phone — it never leaves your device.
          </span>
        </label>

        {saved && (
          <div className="alert alert-success" role="status">
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <CheckIcon size={16} />
              Settings saved on this phone.
            </span>
          </div>
        )}

        <button type="submit" className="btn btn-primary btn-full">
          <CheckIcon size={16} />
          Save Settings
        </button>
      </form>
    </>
  );
}
