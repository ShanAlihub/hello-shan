import { useState } from 'react';
import type { FormEvent } from 'react';
import { CheckIcon, SettingsIcon } from '../components/Icons';
import { getSettings, saveSettings } from '../lib/store';

const LANGUAGE_OPTIONS = [
  { value: 'ur-PK', label: 'Urdu (ur-PK)' },
  { value: 'ur-PK-roman', label: 'Roman Urdu (ur-PK)' },
  { value: 'en-US', label: 'English (en-US)' },
  { value: 'ar-SA', label: 'Arabic (ar-SA)' },
  { value: 'zh-CN', label: 'Chinese (zh-CN)' },
  { value: 'es-ES', label: 'Spanish (es-ES)' },
  { value: 'fr-FR', label: 'French (fr-FR)' },
  { value: 'de-DE', label: 'German (de-DE)' },
  { value: 'hi-IN', label: 'Hindi (hi-IN)' },
  { value: 'tr-TR', label: 'Turkish (tr-TR)' },
];

export function Settings() {
  const initial = getSettings();

  const [wakeName, setWakeName] = useState(initial.wakeName);
  const [language, setLanguage] = useState(initial.language);
  const [voice, setVoice] = useState<'male' | 'female'>(initial.voice);
  const [slowMode, setSlowMode] = useState(initial.slowMode);
  const [morningBriefingTime, setMorningBriefingTime] = useState(
    initial.morningBriefingTime || '08:00'
  );
  const [geminiApiKey, setGeminiApiKey] = useState(initial.geminiApiKey);
  const [saved, setSaved] = useState(false);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const updated = saveSettings({
      wakeName,
      language,
      voice,
      slowMode,
      morningBriefingTime,
      geminiApiKey,
    });
    setWakeName(updated.wakeName);
    setSlowMode(updated.slowMode);
    setMorningBriefingTime(updated.morningBriefingTime);
    setSaved(true);
    window.setTimeout(() => setSaved(false), 3000);
  };

  return (
    <>
      <div className="page-header">
        <div>
          <h1 className="page-title">Settings</h1>
          <p className="page-subtitle">Personalize your voice assistant</p>
        </div>
        <span className="feature-icon icon-cyan">
          <SettingsIcon size={20} />
        </span>
      </div>

      <form onSubmit={handleSubmit} className="card form-stack">
        <label className="field">
          <span className="field-label">Wake name</span>
          <input
            type="text"
            className="input"
            value={wakeName}
            onChange={(e) => setWakeName(e.target.value)}
            placeholder="Hello Shan"
          />
          <span className="field-hint">
            Default is &ldquo;Hello Shan&rdquo;. Any custom name is allowed.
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

        <label className="slow-mode-row">
          <input
            type="checkbox"
            checked={slowMode}
            onChange={(e) => setSlowMode(e.target.checked)}
          />
          <span>Slow mode — slower speech, one thing at a time</span>
        </label>

        <label className="field">
          <span className="field-label">Morning briefing time</span>
          <input
            type="time"
            className="input"
            value={morningBriefingTime}
            onChange={(e) => setMorningBriefingTime(e.target.value)}
          />
          <span className="field-hint">
            Default 08:00 — shown on your Dashboard for schedule &amp; streak
            reminders.
          </span>
        </label>

        <label className="field">
          <span className="field-label">Gemini API key (optional)</span>
          <input
            type="password"
            className="input"
            value={geminiApiKey}
            onChange={(e) => setGeminiApiKey(e.target.value)}
            placeholder="Paste your key (optional)"
            autoComplete="off"
          />
          <span className="field-hint">
            Stored in your browser&apos;s localStorage only — it never leaves
            your device.
          </span>
        </label>

        {saved && (
          <div className="alert alert-success" role="status">
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <CheckIcon size={16} />
              Settings saved to this device.
            </span>
          </div>
        )}

        <button type="submit" className="btn btn-primary btn-full">
          Save Settings
        </button>
      </form>
    </>
  );
}
