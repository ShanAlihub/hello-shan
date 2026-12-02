import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  BellIcon,
  CheckIcon,
  CircleIcon,
  ClockIcon,
  CopyIcon,
  EditIcon,
  FlameIcon,
  GiftIcon,
  MicIcon,
  PlusIcon,
  ShareIcon,
  SnowflakeIcon,
  TrashIcon,
  UserIcon,
  VolumeIcon,
  WalletIcon,
} from '../components/Icons';
import { buildDailyBrief } from '../lib/briefing';
import {
  clearMemoryCard,
  getMemoryCard,
  hasMemoryCard,
  saveMemoryCard,
  type MemoryCard,
} from '../lib/memory';
import { isOnline } from '../lib/offline';
import { buildWhatsAppUrl } from '../lib/share';
import {
  addReminder,
  applyStreakFreeze,
  getActivities,
  getCurrentUser,
  getReferral,
  getReminders,
  getSettings,
  getStreak,
  STORE_UPDATED_EVENT,
  toggleReminder,
} from '../lib/store';
import { getVoiceEngine } from '../lib/voiceEngine';

function formatNextBriefing(time24: string): string {
  const [hStr, mStr] = (time24 || '08:00').split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return 'Tomorrow • 08:00 AM';

  const now = new Date();
  const target = new Date();
  target.setHours(h, m, 0, 0);
  const dayLabel = target > now ? 'Today' : 'Tomorrow';
  const formatted = target.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });
  return `${dayLabel} • ${formatted}`;
}

export function Dashboard() {
  const [settings, setSettings] = useState(() => getSettings());
  const [user, setUser] = useState(() => getCurrentUser());
  const [referral, setReferral] = useState(() => getReferral());
  const [streak, setStreak] = useState(() => getStreak());
  const [activities, setActivities] = useState(() => getActivities());
  const [reminders, setReminders] = useState(() => getReminders());

  const [newReminder, setNewReminder] = useState('');
  const [copied, setCopied] = useState(false);
  const [freezeNotice, setFreezeNotice] = useState<string | null>(null);
  const [memoryCard, setMemoryCard] = useState<MemoryCard>(() => getMemoryCard());
  const [editingMemory, setEditingMemory] = useState(false);
  const [memForm, setMemForm] = useState<MemoryCard>(() => getMemoryCard());
  const [memoryNotice, setMemoryNotice] = useState<string | null>(null);
  const [briefText, setBriefText] = useState<string | null>(null);
  const [briefLoading, setBriefLoading] = useState(false);

  useEffect(() => {
    const sync = () => {
      setSettings(getSettings());
      setUser(getCurrentUser());
      setReferral(getReferral());
      setStreak(getStreak());
      setActivities(getActivities());
      setReminders(getReminders());
      const nextMem = getMemoryCard();
      setMemoryCard(nextMem);
    };
    window.addEventListener(STORE_UPDATED_EVENT, sync);
    return () => window.removeEventListener(STORE_UPDATED_EVENT, sync);
  }, []);

  const handleSaveMemory = (e: FormEvent) => {
    e.preventDefault();
    const saved = saveMemoryCard(memForm);
    setMemoryCard(saved);
    setEditingMemory(false);
    setMemoryNotice('Saved to this device.');
    window.setTimeout(() => setMemoryNotice(null), 2500);
  };

  const handleClearMemory = () => {
    const cleared = clearMemoryCard();
    setMemoryCard(cleared);
    setMemForm(cleared);
    setEditingMemory(false);
    setMemoryNotice('Deleted all About Me memory from this device.');
    window.setTimeout(() => setMemoryNotice(null), 3000);
  };

  const handlePlayBrief = async () => {
    setBriefLoading(true);
    try {
      const res = await buildDailyBrief({ settings, online: isOnline() });
      setBriefText(res.spoken);
      void getVoiceEngine().speak(res.spoken);
    } finally {
      setBriefLoading(false);
    }
  };

  const handleAddReminder = (e: FormEvent) => {
    e.preventDefault();
    const created = addReminder(newReminder, 'Today');
    if (created) {
      setReminders(getReminders());
      setNewReminder('');
    }
  };

  const handleToggle = (id: string) => {
    setReminders(toggleReminder(id));
  };

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(referral.code);
    } catch {
      // Clipboard fallback
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  };

  const handleFreeze = () => {
    const res = applyStreakFreeze();
    setStreak(res.streak);
    setFreezeNotice(res.message);
    window.setTimeout(() => setFreezeNotice(null), 3500);
  };

  const renderActivityIcon = (icon: 'mic' | 'check' | 'wallet' | 'bell') => {
    switch (icon) {
      case 'mic':
        return <MicIcon size={16} />;
      case 'check':
        return <CheckIcon size={16} />;
      case 'wallet':
        return <WalletIcon size={16} />;
      case 'bell':
        return <BellIcon size={16} />;
    }
  };

  const weeklySummaryMsg = `Your week with Hello Shan: ${streak.weeklyTasks} tasks done, ${streak.minutesSavedWeekly} minutes saved, ${streak.currentStreak}-day streak!`;

  return (
    <>
      <div className="page-header">
        <div>
          <h1 className="page-title">Hi, {user.name.split(' ')[0]}</h1>
          <p className="page-subtitle">
            Say &ldquo;{settings.wakeName}&rdquo; anytime to start
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <Link to="/loop" className="btn btn-secondary btn-sm">
            <GiftIcon size={14} />
            Invite &amp; Earn
          </Link>
          <Link to="/pricing" className="btn btn-secondary btn-sm">
            <WalletIcon size={14} />
            Plans
          </Link>
        </div>
      </div>

      <section className="stat-grid" aria-label="Your stats">
        <div className="stat-card">
          <span className="feature-icon icon-emerald">
            <CheckIcon size={20} />
          </span>
          <div>
            <div className="stat-value">{user.tasksDone}</div>
            <div className="stat-label">Tasks done</div>
          </div>
        </div>

        <div className="stat-card">
          <span className="feature-icon icon-cyan">
            <BellIcon size={20} />
          </span>
          <div>
            <div className="stat-value">{reminders.length}</div>
            <div className="stat-label">Reminders</div>
          </div>
        </div>

        <div className="stat-card">
          <span className="feature-icon icon-amber">
            <FlameIcon size={20} />
          </span>
          <div>
            <div className="stat-value">{streak.currentStreak}</div>
            <div className="stat-label">Streak days</div>
          </div>
        </div>

        <div className="stat-card">
          <span className="feature-icon icon-violet">
            <GiftIcon size={20} />
          </span>
          <div>
            <div className="stat-value">{Math.min(5, referral.invitedCount)}/5</div>
            <div className="stat-label">Invites goal</div>
          </div>
        </div>
      </section>

      <section className="card form-stack" aria-label="Daily morning summary & streak">
        <div className="list-item">
          <span style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span className="feature-icon icon-cyan" style={{ width: 34, height: 34, borderRadius: 10 }}>
              <ClockIcon size={16} />
            </span>
            <span>
              <strong style={{ fontSize: '0.88rem' }}>Daily morning summary</strong>
              <span className="field-hint" style={{ display: 'block' }}>
                {formatNextBriefing(settings.morningBriefingTime)}
              </span>
            </span>
          </span>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              disabled={briefLoading}
              onClick={() => void handlePlayBrief()}
            >
              <VolumeIcon size={14} />
              {briefLoading ? 'Loading...' : 'Listen now'}
            </button>
            <Link to="/settings" className="btn btn-secondary btn-sm">
              <EditIcon size={14} />
              Change time
            </Link>
          </div>
        </div>

        {briefText && (
          <div className="alert alert-info" role="status">
            {briefText}
          </div>
        )}

        <div className="list-item">
          <span style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span className="feature-icon icon-amber" style={{ width: 34, height: 34, borderRadius: 10 }}>
              <SnowflakeIcon size={16} />
            </span>
            <span>
              <strong style={{ fontSize: '0.88rem' }}>
                Streak saver ({streak.freezesAvailable} left)
              </strong>
              <span className="field-hint" style={{ display: 'block' }}>
                1 task a day keeps your streak • refills every week
              </span>
            </span>
          </span>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            disabled={streak.freezesAvailable <= 0}
            onClick={handleFreeze}
          >
            <SnowflakeIcon size={14} />
            Save streak
          </button>
        </div>

        {freezeNotice && (
          <div className="alert alert-info" role="status">
            {freezeNotice}
          </div>
        )}
      </section>

      <section className="card form-stack" aria-label="About Me">
        <div className="page-header">
          <div>
            <h2 className="card-title" style={{ margin: 0 }}>
              <UserIcon size={18} />
              About Me
            </h2>
            <p className="field-hint" style={{ margin: '2px 0 0' }}>
              Saved only on your phone. Edit or erase anytime.
            </p>
          </div>
          <div style={{ display: 'flex', gap: 6 }}>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => {
                setMemForm(getMemoryCard());
                setEditingMemory((prev) => !prev);
              }}
            >
              <EditIcon size={14} />
              {editingMemory ? 'Close' : 'Edit'}
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              disabled={!hasMemoryCard(memoryCard)}
              onClick={handleClearMemory}
              aria-label="Delete everything I remember"
            >
              <TrashIcon size={14} />
              Delete all
            </button>
          </div>
        </div>

        {memoryNotice && (
          <div className="alert alert-success" role="status">
            {memoryNotice}
          </div>
        )}

        {editingMemory ? (
          <form onSubmit={handleSaveMemory} className="form-stack">
            <label className="field">
              <span className="field-label">Your name</span>
              <input
                type="text"
                className="input"
                value={memForm.name}
                onChange={(e) => setMemForm({ ...memForm, name: e.target.value })}
                placeholder="e.g. Ali"
              />
            </label>
            <label className="field">
              <span className="field-label">City</span>
              <input
                type="text"
                className="input"
                value={memForm.city}
                onChange={(e) => setMemForm({ ...memForm, city: e.target.value })}
                placeholder="e.g. Lahore"
              />
            </label>
            <label className="field">
              <span className="field-label">Family (names / numbers)</span>
              <input
                type="text"
                className="input"
                value={memForm.family}
                onChange={(e) => setMemForm({ ...memForm, family: e.target.value })}
                placeholder="e.g. Ammi (0300-1110001), Ahmad"
              />
            </label>
            <label className="field">
              <span className="field-label">Daily routine</span>
              <input
                type="text"
                className="input"
                value={memForm.routine}
                onChange={(e) => setMemForm({ ...memForm, routine: e.target.value })}
                placeholder="e.g. Open shop at 9 AM, walk at 5:30 PM"
              />
            </label>
            <button type="submit" className="btn btn-primary btn-sm">
              <CheckIcon size={14} />
              Save Info
            </button>
          </form>
        ) : hasMemoryCard(memoryCard) ? (
          <div className="list-stack">
            <div className="list-item">
              <span className="field-label">Name</span>
              <span>{memoryCard.name || 'Not set'}</span>
            </div>
            <div className="list-item">
              <span className="field-label">City</span>
              <span>{memoryCard.city || 'Not set'}</span>
            </div>
            <div className="list-item">
              <span className="field-label">Family</span>
              <span>{memoryCard.family || 'Not set'}</span>
            </div>
            <div className="list-item">
              <span className="field-label">Routine</span>
              <span>{memoryCard.routine || 'Not set'}</span>
            </div>
          </div>
        ) : (
          <div className="field-hint">
            Nothing saved yet. Tap &ldquo;Edit&rdquo; or say &ldquo;Mera naam Ali hai, main Lahore mein rehta hoon&rdquo;.
          </div>
        )}
      </section>

      <section className="card form-stack" aria-label="Weekly summary">
        <div className="page-header">
          <h2 className="card-title" style={{ margin: 0 }}>
            Your Week
          </h2>
          <a
            href={buildWhatsAppUrl(weeklySummaryMsg, referral.code)}
            target="_blank"
            rel="noreferrer"
            className="btn btn-secondary btn-sm"
          >
            <ShareIcon size={14} />
            Share
          </a>
        </div>
        <div className="stat-grid">
          <div className="list-item">
            <span>Tasks done</span>
            <strong>{streak.weeklyTasks}</strong>
          </div>
          <div className="list-item">
            <span>Minutes saved</span>
            <strong>{streak.minutesSavedWeekly}m</strong>
          </div>
        </div>
      </section>

      <section className="card" aria-label="Reminders">
        <h2 className="card-title">
          <BellIcon size={18} />
          Reminders
        </h2>

        <form onSubmit={handleAddReminder} className="input-row">
          <input
            type="text"
            className="input"
            placeholder="Add a reminder..."
            value={newReminder}
            onChange={(e) => setNewReminder(e.target.value)}
            aria-label="New reminder"
          />
          <button type="submit" className="btn btn-primary">
            <PlusIcon size={16} />
            Add
          </button>
        </form>

        <div className="list-stack" style={{ marginTop: 12 }}>
          {reminders.map((rem) => (
            <div key={rem.id} className="list-item">
              <button
                type="button"
                className="reminder-btn"
                onClick={() => handleToggle(rem.id)}
              >
                <span
                  className={
                    rem.done ? 'check-circle done' : 'check-circle'
                  }
                >
                  {rem.done ? <CheckIcon size={13} /> : <CircleIcon size={13} />}
                </span>
                <span className={rem.done ? 'text-done' : ''}>{rem.text}</span>
              </button>
              <span className="item-meta">{rem.timeLabel}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="card" aria-label="Recent activity">
        <h2 className="card-title">Recent Activity</h2>
        <div className="list-stack">
          {activities.map((item) => (
            <div key={item.id} className="list-item">
              <span
                style={{ display: 'flex', alignItems: 'center', gap: 10 }}
              >
                <span className="icon-cyan feature-icon" style={{ width: 32, height: 32, borderRadius: 10 }}>
                  {renderActivityIcon(item.icon)}
                </span>
                <span style={{ fontSize: '0.88rem' }}>{item.title}</span>
              </span>
              <span className="item-meta">{item.timeLabel}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="card referral-box" aria-label="Invite friends">
        <div className="page-header">
          <h2 className="card-title" style={{ margin: 0 }}>
            <GiftIcon size={18} />
            Invite Friends ({Math.min(5, referral.invitedCount)}/5)
          </h2>
          <Link to="/loop" className="btn btn-secondary btn-sm">
            <GiftIcon size={14} />
            See Rewards
          </Link>
        </div>
        <p className="page-subtitle" style={{ marginTop: 6 }}>
          {user.planId === 'free'
            ? `Free users get 2 extra days per share, no limit set yet (+${referral.trialDaysBonus}d earned from invites).`
            : `Pro/Premium users get +30 voice minutes per invite (+${referral.voiceMinutesBonus}m earned).`}
        </p>
        <div className="referral-code-row">
          <span className="referral-code">{referral.code}</span>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={handleCopyCode}
          >
            <CopyIcon size={14} />
            {copied ? 'Copied!' : 'Copy'}
          </button>
        </div>
      </section>
    </>
  );
}
