import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  BellIcon,
  CheckIcon,
  GiftIcon,
  GlobeIcon,
  GridIcon,
  LogInIcon,
  LogOutIcon,
  MicIcon,
  PhoneIcon,
  PlayIcon,
  SendIcon,
  ShareIcon,
  SparkleIcon,
  StopIcon,
  UserIcon,
  WalletIcon,
  XIcon,
} from '../components/Icons';
import { SetupGuide } from '../components/SetupGuide';
import {
  getDictationState,
  getListeningPrompt,
  getPaymentFlowState,
  getShortTermSummary,
} from '../lib/agent';
import { getMemoryCard } from '../lib/memory';
import { getAllModePacks, getModePack } from '../lib/modes';
import { getOfflineBadgeText, isOnline } from '../lib/offline';
import { buildWhatsAppUrl } from '../lib/share';
import {
  getCurrentUser,
  getCurrentUserPlan,
  getReferral,
  getSettings,
  getStreak,
  getTrialStatus,
  logoutUser,
  saveSettings,
  setAssistantMode,
  setSetupProgress,
  STORE_UPDATED_EVENT,
  type AppSettings,
  type AssistantMode,
  type ReferralRecord,
  type StreakState,
  type TrialStatus,
} from '../lib/store';
import { getVoiceEngine, type VoiceEngineSnapshot } from '../lib/voiceEngine';

function formatStatusLabel(status: VoiceEngineSnapshot['status']): string {
  switch (status) {
    case 'listening':
      return 'Listening... pause for 1 second when done';
    case 'thinking':
      return 'Working on it...';
    case 'speaking':
      return 'Speaking... talk anytime to stop me';
    default:
      return 'Ready — tap the mic or type below';
  }
}

export function Home() {
  const engine = getVoiceEngine();
  const [settings, setSettings] = useState<AppSettings>(() => getSettings());
  const [streak, setStreak] = useState<StreakState>(() => getStreak());
  const [referral, setReferral] = useState<ReferralRecord>(() => getReferral());
  const [trialStatus, setTrialStatus] = useState<TrialStatus>(() =>
    getTrialStatus()
  );
  const [currentUser, setCurrentUser] = useState(() => getCurrentUser());
  const [currentPlan, setCurrentPlan] = useState(() => getCurrentUserPlan());
  const [snap, setSnap] = useState<VoiceEngineSnapshot>(() =>
    engine.getSnapshot()
  );
  const [textInput, setTextInput] = useState('');
  const [online, setOnline] = useState<boolean>(() => isOnline());
  const [memoryCard, setMemoryCard] = useState(() => getMemoryCard());
  const transcriptEndRef = useRef<HTMLDivElement | null>(null);
  const micBtnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    const syncOnline = () => setOnline(isOnline());
    window.addEventListener('online', syncOnline);
    window.addEventListener('offline', syncOnline);
    return () => {
      window.removeEventListener('online', syncOnline);
      window.removeEventListener('offline', syncOnline);
    };
  }, []);

  useEffect(() => {
    const unsubEngine = engine.subscribe((next) => {
      setSnap(next);
      setTrialStatus(getTrialStatus());
    });
    const onStoreUpdated = () => {
      setSettings(getSettings());
      setStreak(getStreak());
      setReferral(getReferral());
      setTrialStatus(getTrialStatus());
      setCurrentUser(getCurrentUser());
      setCurrentPlan(getCurrentUserPlan());
      setMemoryCard(getMemoryCard());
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
    if (!settings.setupDone && settings.setupStep < 4) {
      setSetupProgress(4, false);
    }
    const started = engine.start();
    if (started) {
      void engine.speak(getListeningPrompt(settings.language));
    }
  };

  const handleFocusVoice = () => {
    micBtnRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    micBtnRef.current?.focus();
    if (!engine.isListening()) {
      const started = engine.start();
      if (started) {
        void engine.speak(getListeningPrompt(settings.language));
      }
    }
  };

  const handleModeSwitch = (mode: AssistantMode) => {
    const updated = setAssistantMode(mode);
    setSettings(updated);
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
  const dictation = getDictationState();
  const activeModePack = getModePack(settings.mode);
  const allModes = getAllModePacks();
  const isSimpleMode = settings.mode === 'simple';
  const lastTurn = snap.memory.turns[snap.memory.turns.length - 1];
  const hasCompletedTask =
    Boolean(lastTurn) &&
    !paymentFlow.active &&
    !dictation.active &&
    snap.status === 'idle' &&
    lastTurn.intent !== 'unknown' &&
    lastTurn.actionLabel !== 'Offline — internet required' &&
    lastTurn.actionLabel !== 'Login required' &&
    lastTurn.actionLabel !== 'Trial expired';
  const taskShareMessage = `Aaj Hello Shan ne ${streak.tasksToday} kaam kiye — ${streak.minutesSavedWeekly} minute bachaye`;
  const offlineBadgeText = getOfflineBadgeText(settings.language);

  return (
    <div className={isSimpleMode ? 'home-stack simple-mode' : 'home-stack'}>
      <section className="card account-bar" aria-label="Account and trial status">
        <div className="account-bar-main">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            {trialStatus.state === 'lifetime' ? (
              <span className="badge badge-emerald">Lifetime free</span>
            ) : trialStatus.state === 'paid' ? (
              <span className="badge badge-emerald">
                {currentPlan?.name || 'Paid'} plan
              </span>
            ) : trialStatus.state === 'trial' ? (
              <span className="badge badge-violet">
                {trialStatus.daysLeft} days left in free trial
              </span>
            ) : trialStatus.state === 'expired' ? (
              <span className="badge badge-danger">Free trial ended</span>
            ) : (
              <span className="badge badge-violet">
                {trialStatus.freeCommandsLeft} free tries left
              </span>
            )}
            {trialStatus.state !== 'guest' && (
              <span className="field-hint">{currentUser.email}</span>
            )}
          </div>
          <div className="field-hint" style={{ marginTop: 4 }}>
            5 free tries. Log in for 14 free days.
          </div>
        </div>

        <div className="account-bar-actions">
          {trialStatus.state === 'guest' ? (
            <Link to="/login" className="btn btn-primary btn-sm">
              <LogInIcon size={15} />
              Log in
            </Link>
          ) : (
            <>
              <Link to="/login" className="btn btn-secondary btn-sm">
                <UserIcon size={15} />
                Account
              </Link>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => logoutUser()}
              >
                <LogOutIcon size={15} />
                Log out
              </button>
            </>
          )}
        </div>
      </section>

      {trialStatus.state === 'guest' && trialStatus.freeCommandsLeft === 0 && (
        <div className="alert alert-error offline-banner" role="alert">
          <span>
            Your 5 free tries are finished. Log in to get 14 free days.
          </span>
          <Link to="/login" className="btn btn-primary btn-sm">
            <LogInIcon size={15} />
            Log in now
          </Link>
        </div>
      )}

      {trialStatus.state === 'expired' && (
        <div className="alert alert-error offline-banner" role="alert">
          <span>
            Your 14-day free trial ended. Pick a plan or share the app for 2
            extra days.
          </span>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            <Link to="/pricing" className="btn btn-primary btn-sm">
              <WalletIcon size={15} />
              View Plans
            </Link>
            <Link to="/loop" className="btn btn-secondary btn-sm">
              <ShareIcon size={15} />
              Share app (+2 days)
            </Link>
          </div>
        </div>
      )}

      {!online && (
        <div
          className="alert alert-error offline-banner"
          role="status"
          aria-live="polite"
        >
          <span className="badge badge-danger">Offline</span>
          <span>{offlineBadgeText}</span>
        </div>
      )}

      <section className="card device-status-bar" aria-label="Device status">
        <span
          className={online ? 'badge badge-emerald' : 'badge badge-danger'}
        >
          {online ? 'Online' : 'Offline'}
        </span>
        <span className="field-hint" style={{ color: 'var(--text-secondary)' }}>
          Saved on your phone — works even offline.
        </span>
      </section>

      <SetupGuide settings={settings} onTryVoice={handleFocusVoice} />

      <section className="hero-card">
        <span className="wake-pill">
          <SparkleIcon size={15} />
          Voice Helper • Just Talk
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
            ref={micBtnRef}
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

        <h1 className="hero-wake-heading">
          {memoryCard.name ? `Salam ${memoryCard.name} — say ${settings.wakeName}` : `Say ${settings.wakeName}`}
        </h1>
        <p className="hero-caption">
          {snap.interimText
            ? `Hearing: "${snap.interimText}"`
            : snap.holdingLine
              ? snap.holdingLine
              : formatStatusLabel(snap.status)}
        </p>
      </section>

      <section className="quick-actions-section" aria-label="Quick actions">
        <div className="quick-actions-grid">
          <a
            href="https://www.youtube.com"
            target="_blank"
            rel="noopener noreferrer"
            className="btn quick-action-btn quick-action-youtube"
          >
            <PlayIcon size={18} />
            <span>Open YouTube</span>
          </a>

          <Link
            to="/dashboard"
            className="btn quick-action-btn quick-action-dashboard"
          >
            <GridIcon size={18} />
            <span>All actions</span>
          </Link>

          <button
            type="button"
            className="btn quick-action-btn quick-action-voice"
            onClick={handleFocusVoice}
          >
            <PhoneIcon size={18} />
            <span>Full mobile control</span>
          </button>
        </div>
      </section>

      <section className="card" aria-label="Helper mode switcher">
        <div className="page-header" style={{ marginBottom: 10 }}>
          <span className="field-label" style={{ color: 'var(--text-primary)' }}>
            Helper mode: {activeModePack.label}
          </span>
          <span className="field-hint">{activeModePack.description}</span>
        </div>
        <div className="tab-bar">
          {allModes.map((m) => (
            <button
              key={m.id}
              type="button"
              className={settings.mode === m.id ? 'tab-btn active' : 'tab-btn'}
              onClick={() => handleModeSwitch(m.id)}
            >
              <SparkleIcon size={14} />
              {m.shortLabel}
            </button>
          ))}
        </div>
      </section>

      <section className="card voice-panel" aria-label="Live voice chat">
        <div className="voice-panel-head">
          <div>
            <h2 className="card-title" style={{ marginBottom: 2 }}>
              <MicIcon size={18} />
              Talk &amp; Type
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
                <StopIcon size={14} />
                Stop reply
              </button>
            )}
            <button
              type="button"
              className={
                isListening ? 'btn btn-secondary btn-sm' : 'btn btn-primary btn-sm'
              }
              onClick={handleToggleVoice}
            >
              {isListening ? <StopIcon size={14} /> : <MicIcon size={14} />}
              {isListening ? 'Stop Mic' : 'Start Mic'}
            </button>
          </div>
        </div>

        <div className="memory-bar" aria-label="What Shan remembers">
          <span className="memory-label">Remembered:</span>
          <span className="memory-value">
            {memoryItems.length > 0 ? memoryItems.join(', ') : 'nothing yet'}
          </span>
          {paymentFlow.active && (
            <span className="badge badge-violet">
              Pay step {paymentFlow.step} of 4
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
            <strong>Slow voice</strong> — speaks slower, one step at a time
          </span>
        </label>

        {!snap.supported && (
          <div className="alert alert-info" role="status">
            Mic typing is not supported here. Type below or tap a quick phrase.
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
                  <span className="turn-role">You:</span> {turn.userText}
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
                <span>Liked that? Invite a friend — you both get +2 days.</span>
              </span>
              <Link to="/loop" className="btn btn-secondary btn-sm">
                <GiftIcon size={14} />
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

        {dictation.active && dictation.stage === 'awaiting_send_confirm' && (
          <div className="dictation-draft-card" aria-label="Clean message preview">
            <div className="field-label" style={{ color: '#a5f3fc' }}>
              Clean message preview (not sent yet)
            </div>
            <div style={{ fontSize: '0.9rem', fontWeight: 600 }}>
              {dictation.selectedDraft || dictation.cleanedText}
            </div>
            <div className="chip-row">
              {dictation.politeReply && (
                <button
                  type="button"
                  className="chip chip-btn"
                  onClick={() => void engine.processInput('polite', true)}
                >
                  <SparkleIcon size={14} />
                  Polite reply
                </button>
              )}
              {dictation.shortReply && (
                <button
                  type="button"
                  className="chip chip-btn"
                  onClick={() => void engine.processInput('short', true)}
                >
                  <CheckIcon size={14} />
                  Short reply
                </button>
              )}
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => void engine.processInput('send it', true)}
              >
                <SendIcon size={14} />
                Send it (bhej do)
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => void engine.processInput('cancel', true)}
              >
                <XIcon size={14} />
                Cancel
              </button>
            </div>
          </div>
        )}

        <div className="chip-row" aria-label="Example phrases">
          {activeModePack.defaultChores.map((chip) => (
            <button
              key={chip}
              type="button"
              className="chip chip-btn"
              onClick={() => handleChipClick(chip)}
            >
              <MicIcon size={13} />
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
            <SendIcon size={16} />
            Send
          </button>
        </form>
      </section>

      <section aria-label="Quick links">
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
        <h2 className="card-title">
          <GlobeIcon size={18} />
          Pick your language
        </h2>
        <div className="chip-row">
          <Link to="/settings" className="chip">
            <GlobeIcon size={14} />
            Urdu
          </Link>
          <Link to="/settings" className="chip">
            <GlobeIcon size={14} />
            Roman Urdu
          </Link>
          <Link to="/settings" className="chip">
            <GlobeIcon size={14} />
            English
          </Link>
          <Link to="/settings" className="chip chip-highlight">
            <GlobeIcon size={14} />
            + more
          </Link>
        </div>
      </section>
    </div>
  );
}
