import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  BellIcon,
  GiftIcon,
  MicIcon,
  ShareIcon,
  SparkleIcon,
  WalletIcon,
} from '../components/Icons';
import { getPaymentFlowState, getShortTermSummary } from '../lib/agent';
import { buildWhatsAppUrl } from '../lib/share';
import {
  getReferral,
  getSettings,
  getStreak,
  saveSettings,
  STORE_UPDATED_EVENT,
  type AppSettings,
  type ReferralRecord,
  type StreakState,
} from '../lib/store';
import { getVoiceEngine, type VoiceEngineSnapshot } from '../lib/voiceEngine';

const EXAMPLE_CHIPS = [
  'Try: Ammi ko call karo',
  'Try: Kal subah 7 baje yaad dilao',
  'Try: Paise bhejo',
  'Try: Aaj ka schedule sunao',
];

function formatStatusLabel(status: VoiceEngineSnapshot['status']): string {
  switch (status) {
    case 'listening':
      return 'Listening… (pause 1.2s to send)';
    case 'thinking':
      return 'Thinking…';
    case 'speaking':
      return 'Speaking… (talk anytime to interrupt)';
    default:
      return 'Ready — tap mic or type below';
  }
}

export function Home() {
  const engine = getVoiceEngine();
  const [settings, setSettings] = useState<AppSettings>(() => getSettings());
  const [streak, setStreak] = useState<StreakState>(() => getStreak());
  const [referral, setReferral] = useState<ReferralRecord>(() => getReferral());
  const [snap, setSnap] = useState<VoiceEngineSnapshot>(() =>
    engine.getSnapshot()
  );
  const [textInput, setTextInput] = useState('');
  const transcriptEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const unsubEngine = engine.subscribe((next) => {
      setSnap(next);
    });
    const onStoreUpdated = () => {
      setSettings(getSettings());
      setStreak(getStreak());
      setReferral(getReferral());
    };
    window.addEventListener(STORE_UPDATED_EVENT, onStoreUpdated);
    return () => {
      unsubEngine();
      window.removeEventListener(STORE_UPDATED_EVENT, onStoreUpdated);
    };
  }, [engine]);

  useEffect(() => {
    transcriptEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [snap.memory.turns.length, snap.interimText, snap.holdingLine]);

  const handleToggleVoice = () => {
    if (engine.isListening()) {
      engine.stop();
      return;
    }
    const started = engine.start();
    if (started) {
      void engine.speak(
        settings.language.startsWith('ur')
          ? 'Ji, main sun raha hoon.'
          : 'Hello! I am listening.'
      );
    }
  };

  const handleChipClick = (chipLabel: string) => {
    const command = chipLabel.replace(/^Try:\s*/i, '').trim();
    if (!command) return;
    void engine.processInput(command, true);
  };

  const handleTextSubmit = (e: FormEvent) => {
    e.preventDefault();
    const clean = textInput.trim();
    if (!clean) return;
    setTextInput('');
    void engine.processInput(clean, true);
  };

  const handleToggleSlowMode = () => {
    const updated = saveSettings({
      ...settings,
      slowMode: !settings.slowMode,
    });
    setSettings(updated);
  };

  const isListening = snap.status !== 'idle';
  const memoryItems = getShortTermSummary();
  const paymentFlow = getPaymentFlowState();
  const lastTurn = snap.memory.turns[snap.memory.turns.length - 1];
  const hasCompletedTask =
    Boolean(lastTurn) &&
    !paymentFlow.active &&
    snap.status === 'idle' &&
    lastTurn.intent !== 'unknown';
  const taskShareMessage = `Aaj Hello Shan ne ${streak.tasksToday} kaam kiye — ${streak.minutesSavedWeekly} minute bachaye`;

  return (
    <>
      <section className="hero-card">
        <span className="wake-pill">
          <SparkleIcon size={15} />
          Voice Agent • Talk-to-Talk
        </span>

        <div className="hero-mic-wrap">
          <span
            className={
              isListening ? 'hero-mic-ring hero-mic-ring-hot' : 'hero-mic-ring'
            }
            aria-hidden="true"
          />
          <span
            className={
              isListening
                ? 'hero-mic-ring hero-mic-ring-delay hero-mic-ring-hot'
                : 'hero-mic-ring hero-mic-ring-delay'
            }
            aria-hidden="true"
          />
          <button
            type="button"
            className={isListening ? 'hero-mic-btn active' : 'hero-mic-btn'}
            onClick={handleToggleVoice}
            aria-label={
              isListening
                ? 'Stop voice conversation'
                : 'Start voice conversation'
            }
            aria-pressed={isListening}
          >
            <MicIcon size={40} />
          </button>
        </div>

        <h1 className="hero-wake-heading">Say {settings.wakeName}</h1>
        <p className="hero-caption">
          {snap.interimText
            ? `Hearing: "${snap.interimText}"`
            : snap.holdingLine
              ? snap.holdingLine
              : formatStatusLabel(snap.status)}
        </p>
      </section>

      <section className="card voice-panel" aria-label="Live voice conversation">
        <div className="voice-panel-head">
          <div>
            <h2 className="card-title" style={{ marginBottom: 2 }}>
              <MicIcon size={18} />
              Live Conversation
            </h2>
            <div className="voice-status-row">
              <span
                className={
                  isListening ? 'status-dot status-dot-live' : 'status-dot'
                }
                aria-hidden="true"
              />
              <span className="field-hint">
                {formatStatusLabel(snap.status)}
              </span>
            </div>
          </div>

          <div className="voice-head-actions">
            {snap.status === 'speaking' && (
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => engine.cancel()}
              >
                Interrupt
              </button>
            )}
            <button
              type="button"
              className={
                isListening ? 'btn btn-secondary btn-sm' : 'btn btn-primary btn-sm'
              }
              onClick={handleToggleVoice}
            >
              {isListening ? 'Stop Mic' : 'Start Mic'}
            </button>
          </div>
        </div>

        <div className="memory-bar" aria-label="Short-term memory">
          <span className="memory-label">Remembered:</span>
          <span className="memory-value">
            {memoryItems.length > 0 ? memoryItems.join(', ') : 'nothing yet'}
          </span>
          {paymentFlow.active && (
            <span className="badge badge-violet">
              Pay step {paymentFlow.step}/4
            </span>
          )}
        </div>

        <label className="slow-mode-row">
          <input
            type="checkbox"
            checked={settings.slowMode}
            onChange={handleToggleSlowMode}
          />
          <span>
            <strong>Slow mode</strong> — 0.75x speech, one thing at a time
          </span>
        </label>

        {!snap.supported && (
          <div className="alert alert-info" role="status">
            Speech recognition is unavailable in this browser. Type your
            command below or tap an example chip.
          </div>
        )}

        {snap.error && (
          <div className="alert alert-error" role="alert">
            {snap.error}
          </div>
        )}

        <div className="transcript-box" aria-live="polite">
          {snap.memory.turns.length === 0 ? (
            <p className="transcript-empty">
              Tap a phrase below, tap the mic, or type in Urdu, Roman Urdu, or
              English.
            </p>
          ) : (
            snap.memory.turns.map((turn) => (
              <div key={turn.id} className="transcript-turn">
                <div className="turn-user">
                  <span className="turn-role">Heard:</span> {turn.userText}
                </div>
                <div className="turn-agent">
                  <span className="turn-role">Shan:</span> {turn.agentReply}
                </div>
                <div className="turn-action">
                  <span className="badge badge-emerald">{turn.actionLabel}</span>
                </div>
              </div>
            ))
          )}
          {snap.holdingLine && (
            <div className="transcript-holding">{snap.holdingLine}</div>
          )}
          <div ref={transcriptEndRef} />
        </div>

        {hasCompletedTask && (
          <div className="post-task-loop" aria-label="Share and invite">
            <div className="post-task-row">
              <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <GiftIcon size={15} />
                <span>Enjoyed that? Invite a friend — you both get +2 days.</span>
              </span>
              <Link to="/loop" className="btn btn-secondary btn-sm">
                Invite &amp; Earn
              </Link>
            </div>
            <div className="post-task-row">
              <span className="field-hint" style={{ color: 'var(--text-primary)' }}>
                &ldquo;{taskShareMessage}&rdquo;
              </span>
              <a
                href={buildWhatsAppUrl(taskShareMessage, referral.code)}
                target="_blank"
                rel="noreferrer"
                className="btn btn-primary btn-sm"
              >
                <ShareIcon size={14} />
                WhatsApp
              </a>
            </div>
          </div>
        )}

        <div className="chip-row" aria-label="Example phrases">
          {EXAMPLE_CHIPS.map((chip) => (
            <button
              key={chip}
              type="button"
              className="chip chip-btn"
              onClick={() => handleChipClick(chip)}
            >
              {chip}
            </button>
          ))}
        </div>

        <form onSubmit={handleTextSubmit} className="input-row">
          <input
            type="text"
            className="input"
            value={textInput}
            onChange={(e) => setTextInput(e.target.value)}
            placeholder="Type a command (e.g. Ammi ko call karo)..."
            aria-label="Type a voice command"
          />
          <button type="submit" className="btn btn-primary">
            Send
          </button>
        </form>
      </section>

      <section aria-label="Core features">
        <div className="feature-grid">
          <Link to="/dashboard" className="feature-card">
            <span className="feature-icon icon-emerald">
              <MicIcon size={22} />
            </span>
            <span className="feature-label">Talk to me</span>
          </Link>

          <Link to="/dashboard" className="feature-card">
            <span className="feature-icon icon-cyan">
              <BellIcon size={22} />
            </span>
            <span className="feature-label">Reminders</span>
          </Link>

          <Link to="/pricing" className="feature-card">
            <span className="feature-icon icon-violet">
              <WalletIcon size={22} />
            </span>
            <span className="feature-label">Pay safely</span>
          </Link>
        </div>
      </section>

      <section className="card" aria-label="Supported languages">
        <h2 className="card-title">Speak your way</h2>
        <div className="chip-row">
          <Link to="/settings" className="chip">
            Urdu
          </Link>
          <Link to="/settings" className="chip">
            Roman Urdu
          </Link>
          <Link to="/settings" className="chip">
            English
          </Link>
          <Link to="/settings" className="chip chip-highlight">
            + more
          </Link>
        </div>
      </section>
    </>
  );
}
