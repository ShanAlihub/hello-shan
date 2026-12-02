import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  BellIcon,
  CheckIcon,
  ClockIcon,
  CopyIcon,
  FlameIcon,
  GiftIcon,
  MicIcon,
  ShareIcon,
  SnowflakeIcon,
  WalletIcon,
} from '../components/Icons';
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

  useEffect(() => {
    const sync = () => {
      setSettings(getSettings());
      setUser(getCurrentUser());
      setReferral(getReferral());
      setStreak(getStreak());
      setActivities(getActivities());
      setReminders(getReminders());
    };
    window.addEventListener(STORE_UPDATED_EVENT, sync);
    return () => window.removeEventListener(STORE_UPDATED_EVENT, sync);
  }, []);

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
        <div style={{ display: 'flex', gap: 6 }}>
          <Link to="/loop" className="btn btn-secondary btn-sm">
            Invite &amp; Earn
          </Link>
          <Link to="/pricing" className="btn btn-secondary btn-sm">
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

      <section className="card form-stack" aria-label="Morning briefing & streak">
        <div className="list-item">
          <span style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span className="feature-icon icon-cyan" style={{ width: 34, height: 34, borderRadius: 10 }}>
              <ClockIcon size={16} />
            </span>
            <span>
              <strong style={{ fontSize: '0.88rem' }}>Next morning briefing</strong>
              <span className="field-hint" style={{ display: 'block' }}>
                {formatNextBriefing(settings.morningBriefingTime)}
              </span>
            </span>
          </span>
          <Link to="/settings" className="btn btn-secondary btn-sm">
            Edit time
          </Link>
        </div>

        <div className="list-item">
          <span style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span className="feature-icon icon-amber" style={{ width: 34, height: 34, borderRadius: 10 }}>
              <SnowflakeIcon size={16} />
            </span>
            <span>
              <strong style={{ fontSize: '0.88rem' }}>
                Streak freeze ({streak.freezesAvailable} left)
              </strong>
              <span className="field-hint" style={{ display: 'block' }}>
                1 task/day keeps streak alive • refills weekly
              </span>
            </span>
          </span>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            disabled={streak.freezesAvailable <= 0}
            onClick={handleFreeze}
          >
            Freeze
          </button>
        </div>

        {freezeNotice && (
          <div className="alert alert-info" role="status">
            {freezeNotice}
          </div>
        )}
      </section>

      <section className="card form-stack" aria-label="Weekly summary">
        <div className="page-header">
          <h2 className="card-title" style={{ margin: 0 }}>
            Your week with Hello Shan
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
                  {rem.done && <CheckIcon size={13} />}
                </span>
                <span className={rem.done ? 'text-done' : ''}>{rem.text}</span>
              </button>
              <span className="item-meta">{rem.timeLabel}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="card" aria-label="Recent activity">
        <h2 className="card-title">Recent activity</h2>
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

      <section className="card referral-box" aria-label="Referral card">
        <div className="page-header">
          <h2 className="card-title" style={{ margin: 0 }}>
            <GiftIcon size={18} />
            Invite &amp; earn ({Math.min(5, referral.invitedCount)}/5)
          </h2>
          <Link to="/loop" className="btn btn-secondary btn-sm">
            Open Loop
          </Link>
        </div>
        <p className="page-subtitle" style={{ marginTop: 6 }}>
          {user.planId === 'free'
            ? `Free users get +2 trial days per invite (+${referral.trialDaysBonus}d earned).`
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
