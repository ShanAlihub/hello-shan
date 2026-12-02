import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import {
  CheckIcon,
  CopyIcon,
  FlameIcon,
  GiftIcon,
  MicIcon,
  PlusIcon,
  ShareIcon,
  SnowflakeIcon,
  TrophyIcon,
} from '../components/Icons';
import { buildShareLink, buildWhatsAppUrl } from '../lib/share';
import {
  addSimulatedReferralInvite,
  applyStreakFreeze,
  getCurrentUser,
  getFamilyLeague,
  getReferral,
  getStreak,
  getTrialStatus,
  load,
  markMilestoneShared,
  recordApkShare,
  STORE_UPDATED_EVENT,
  type DemoUser,
  type FamilyMember,
  type ReferralRecord,
  type StreakState,
  type TrialStatus,
} from '../lib/store';
import { getVoiceEngine } from '../lib/voiceEngine';

const MILESTONE_DAYS = [7, 30, 100] as const;

const FAQ_ITEMS = [
  {
    q: 'Can it call Ammi?',
    a: 'Yes! Just say "Ammi ko call karo" or "Call Ammi" in Urdu, Roman Urdu, or English. Hello Shan looks up your contact and confirms cleanly.',
  },
  {
    q: 'Can it read my messages?',
    a: 'Yes — ask "Read notifications" or "Notification sunao" for your latest activity updates, and sending messages always asks for your confirmation first.',
  },
  {
    q: 'Does it work in Urdu and Roman Urdu?',
    a: 'Yes! Hello Shan supports Urdu (ur-PK), Roman Urdu, English, and 7+ more languages, plus Slow Mode (0.75x) for easy listening.',
  },
  {
    q: 'How does the share & referral reward work?',
    a: 'You earn 2 extra days per share, no limit set yet — both when you share the APK and when a friend joins. Paid Pro & Premium users also earn +30 voice minutes per invite.',
  },
];

export function Loop() {
  const [user, setUser] = useState<DemoUser>(() => getCurrentUser());
  const [referral, setReferral] = useState<ReferralRecord>(() => getReferral());
  const [streak, setStreak] = useState<StreakState>(() => getStreak());
  const [family, setFamily] = useState<FamilyMember[]>(() => getFamilyLeague());
  const [trialStatus, setTrialStatus] = useState<TrialStatus>(() =>
    getTrialStatus()
  );
  const [apkExtraDays, setApkExtraDays] = useState<number>(
    () => load().trial.trialDaysExtra
  );
  const [apkShareMsg, setApkShareMsg] = useState<string | null>(null);

  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [freezeMsg, setFreezeMsg] = useState<{
    ok: boolean;
    text: string;
  } | null>(null);
  const [winnerSpoken, setWinnerSpoken] = useState<string | null>(null);
  const [friendName, setFriendName] = useState('');
  const [friendContact, setFriendContact] = useState('');

  useEffect(() => {
    const sync = () => {
      setUser(getCurrentUser());
      setReferral(getReferral());
      setStreak(getStreak());
      setFamily(getFamilyLeague());
      setTrialStatus(getTrialStatus());
      setApkExtraDays(load().trial.trialDaysExtra);
    };
    window.addEventListener(STORE_UPDATED_EVENT, sync);
    return () => window.removeEventListener(STORE_UPDATED_EVENT, sync);
  }, []);

  const isPaidPlan = user.planId !== 'free';
  const shareUrl = buildShareLink(referral.code);
  const progressCount = Math.min(5, referral.invitedCount);
  const progressPct = Math.min(100, Math.round((progressCount / 5) * 100));

  const sortedFamily = [...family].sort(
    (a, b) => b.weeklyTasks - a.weeklyTasks
  );
  const weeklyWinner = sortedFamily[0];

  const handleCopy = async (value: string, target: 'code' | 'link') => {
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      // Clipboard fallback in non-HTTPS contexts
    }
    if (target === 'code') {
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 2000);
    } else {
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2000);
    }
  };

  const handleUseFreeze = () => {
    const res = applyStreakFreeze();
    setStreak(res.streak);
    setFreezeMsg({ ok: res.ok, text: res.message });
  };

  const handleAnnounceWinner = () => {
    if (!weeklyWinner) return;
    const announcement = `This week's Hello Shan Family League winner is ${weeklyWinner.name} (${weeklyWinner.relation}) with ${weeklyWinner.weeklyTasks} completed voice tasks! Mubarak!`;
    setWinnerSpoken(announcement);
    void getVoiceEngine().speak(announcement);
  };

  const handleSimulateInvite = (e: FormEvent) => {
    e.preventDefault();
    const updated = addSimulatedReferralInvite(
      friendName || 'Sana',
      friendContact || '0300-5550199',
      'joined'
    );
    setReferral(updated);
    setFriendName('');
    setFriendContact('');
  };

  const handleShareApk = () => {
    const res = recordApkShare();
    setApkExtraDays(res.extraDays);
    setTrialStatus(getTrialStatus());
    setApkShareMsg(
      `APK shared! Total extra days earned: +${res.extraDays} days (2 extra days per share, no limit set yet).`
    );
  };

  const todayShareMessage = `Aaj Hello Shan ne ${streak.tasksToday} kaam kiye — ${streak.minutesSavedWeekly} minute bachaye!`;
  const weeklyShareMessage = `Your week with Hello Shan: ${streak.weeklyTasks} tasks done, ${streak.minutesSavedWeekly} minutes saved, ${streak.currentStreak}-day streak!`;

  return (
    <>
      <div className="page-header">
        <div>
          <h1 className="page-title">Invite &amp; Earn</h1>
          <p className="page-subtitle">
            Daily streak, invite rewards, and family fun
          </p>
        </div>
        <span className="feature-icon icon-violet">
          <GiftIcon size={20} />
        </span>
      </div>

      {/* APK Share / Transfer Bonus */}
      <section className="card form-stack" aria-label="Share the app">
        <div className="page-header">
          <h2 className="card-title" style={{ margin: 0 }}>
            <ShareIcon size={18} />
            Share the App (+2 free days)
          </h2>
          <span className="badge badge-emerald">+{apkExtraDays}d extra</span>
        </div>

        <p className="field-hint" style={{ margin: 0, color: 'var(--text-primary)' }}>
          Send the Hello Shan app to a friend and get{' '}
          <strong>2 extra days per share, no limit set yet</strong>.
          {trialStatus.state === 'trial' && (
            <>
              {' '}
              You currently have <strong>{trialStatus.daysLeft} days</strong>{' '}
              left in your trial.
            </>
          )}
        </p>

        <button
          type="button"
          className="btn btn-primary btn-full"
          onClick={handleShareApk}
        >
          <ShareIcon size={16} />
          Share the App
        </button>

        {apkShareMsg && (
          <div className="alert alert-success" role="status">
            {apkShareMsg}
          </div>
        )}
      </section>

      {/* Loop 1: Streak & Freeze & Milestones */}
      <section className="card form-stack" aria-label="Voice streak">
        <div className="page-header">
          <h2 className="card-title" style={{ margin: 0 }}>
            <FlameIcon size={18} />
            Daily Streak: {streak.currentStreak} days
          </h2>
          <span className="badge badge-emerald">
            Best: {streak.longestStreak}d
          </span>
        </div>

        <p className="field-hint" style={{ margin: 0 }}>
          1 completed voice task per day keeps your streak alive. Today:{' '}
          <strong>{streak.tasksToday}</strong> tasks completed.
        </p>

        <div className="list-item">
          <span style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span className="feature-icon icon-cyan" style={{ width: 34, height: 34, borderRadius: 10 }}>
              <SnowflakeIcon size={16} />
            </span>
            <span>
              <strong>Streak Saver</strong>
              <span className="field-hint" style={{ display: 'block' }}>
                {streak.freezesAvailable} available • refills every week
              </span>
            </span>
          </span>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            disabled={streak.freezesAvailable <= 0}
            onClick={handleUseFreeze}
          >
            <SnowflakeIcon size={14} />
            Save Streak
          </button>
        </div>

        {freezeMsg && (
          <div
            className={freezeMsg.ok ? 'alert alert-success' : 'alert alert-error'}
            role="status"
          >
            {freezeMsg.text}
          </div>
        )}

        <div className="field">
          <span className="field-label">Milestone Share Cards (7 / 30 / 100 days)</span>
          <div className="list-stack">
            {MILESTONE_DAYS.map((days) => {
              const unlocked = streak.currentStreak >= days;
              const shared = streak.milestonesShared.includes(days);
              const cardText = `${days} din — Hello Shan ne mere ${user.tasksDone} kaam kiye`;
              return (
                <div key={days} className="list-item">
                  <div>
                    <div style={{ fontSize: '0.86rem', fontWeight: 650 }}>
                      {cardText}
                    </div>
                    <div className="field-hint">
                      {unlocked ? 'Unlocked' : `${days - streak.currentStreak} days to unlock`}
                      {shared ? ' • Shared' : ''}
                    </div>
                  </div>
                  <a
                    href={buildWhatsAppUrl(cardText, referral.code)}
                    target="_blank"
                    rel="noreferrer"
                    className="btn btn-secondary btn-sm"
                    onClick={() => setStreak(markMilestoneShared(days))}
                  >
                    <ShareIcon size={14} />
                    WhatsApp
                  </a>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Loop 2: Referral ("Invite 4-5 friends") */}
      <section className="card referral-box form-stack" aria-label="Referral program">
        <div className="page-header">
          <h2 className="card-title" style={{ margin: 0 }}>
            <GiftIcon size={18} />
            Invite 4–5 Friends ({progressCount}/5)
          </h2>
          <span className="badge badge-violet">
            {referral.invitedCount >= 5 ? '5/5 Unlocked!' : `${5 - progressCount} left`}
          </span>
        </div>

        <div className="progress-track" aria-label="Referral progress">
          <div
            className="progress-fill"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        <p className="field-hint" style={{ margin: 0, color: 'var(--text-primary)' }}>
          {isPaidPlan ? (
            <>
              <strong>Paid user reward:</strong> You earn{' '}
              <strong>+30 voice minutes</strong> per invite (current bonus:{' '}
              <strong>+{referral.voiceMinutesBonus} mins</strong>).
            </>
          ) : (
            <>
              <strong>Free user reward:</strong> You get{' '}
              <strong>2 extra days per share, no limit set yet</strong>{' '}
              (current bonus: <strong>+{referral.trialDaysBonus} days</strong>).
            </>
          )}
        </p>

        {referral.referredBy && (
          <p className="field-hint" style={{ margin: 0 }}>
            You joined through an invite (code <strong>{referral.referredBy}</strong>)
          </p>
        )}

        <div className="referral-code-row">
          <span className="referral-code">{referral.code}</span>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => handleCopy(referral.code, 'code')}
          >
            <CopyIcon size={14} />
            {copiedCode ? 'Copied!' : 'Copy Code'}
          </button>
        </div>

        <div className="input-row">
          <input
            type="text"
            className="input"
            readOnly
            value={shareUrl}
            aria-label="Personal share link"
          />
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => handleCopy(shareUrl, 'link')}
          >
            <CopyIcon size={14} />
            {copiedLink ? 'Copied!' : 'Copy Link'}
          </button>
        </div>

        <a
          href={buildWhatsAppUrl(
            `Hello Shan use karein — Urdu & English voice assistant! Code ${referral.code} se join karein.`,
            referral.code
          )}
          target="_blank"
          rel="noreferrer"
          className="btn btn-primary btn-full"
        >
          <ShareIcon size={16} />
          Invite on WhatsApp
        </a>

        <div className="field-hint">
          Demo only — this simulates an invite on this device for testing. Real invites count when a friend opens your share link.
        </div>

        <form onSubmit={handleSimulateInvite} className="input-row" style={{ flexWrap: 'wrap' }}>
          <input
            type="text"
            className="input"
            style={{ flex: 1, minWidth: 120 }}
            value={friendName}
            onChange={(e) => setFriendName(e.target.value)}
            placeholder="Friend name (demo)"
          />
          <input
            type="text"
            className="input"
            style={{ flex: 1, minWidth: 120 }}
            value={friendContact}
            onChange={(e) => setFriendContact(e.target.value)}
            placeholder="0300-1234567"
          />
          <button type="submit" className="btn btn-secondary btn-sm">
            <PlusIcon size={14} />
            Simulate Invite
          </button>
        </form>

        <div className="list-stack">
          {referral.invites.map((inv) => (
            <div key={inv.id} className="list-item">
              <div>
                <div style={{ fontWeight: 600, fontSize: '0.88rem' }}>
                  {inv.name}
                </div>
                <div className="field-hint">
                  {inv.contact} • {inv.rewardLabel}
                </div>
              </div>
              <span
                className={
                  inv.status === 'paid'
                    ? 'badge badge-emerald'
                    : 'badge badge-violet'
                }
              >
                {inv.status}
              </span>
            </div>
          ))}
        </div>
      </section>

      {/* Loop 3: Shareable Results */}
      <section className="card form-stack" aria-label="Shareable results">
        <h2 className="card-title">
          <ShareIcon size={18} />
          Shareable Result Cards
        </h2>

        <div className="share-card-box">
          <div className="share-card-quote">&ldquo;{todayShareMessage}&rdquo;</div>
          <div className="field-hint">Hello Shan • {shareUrl}</div>
          <a
            href={buildWhatsAppUrl(todayShareMessage, referral.code)}
            target="_blank"
            rel="noreferrer"
            className="btn btn-secondary btn-sm"
            style={{ marginTop: 8 }}
          >
            <ShareIcon size={14} />
            Share Today&apos;s Card
          </a>
        </div>

        <div className="share-card-box">
          <strong style={{ fontSize: '0.9rem' }}>Your week with Hello Shan</strong>
          <div className="stat-grid" style={{ marginTop: 8 }}>
            <div className="list-item">
              <span>Tasks done</span>
              <strong>{streak.weeklyTasks}</strong>
            </div>
            <div className="list-item">
              <span>Minutes saved</span>
              <strong>{streak.minutesSavedWeekly}m</strong>
            </div>
          </div>
          <div className="field-hint" style={{ marginTop: 6 }}>
            Current streak: {streak.currentStreak} days • Hello Shan ({shareUrl})
          </div>
          <a
            href={buildWhatsAppUrl(weeklyShareMessage, referral.code)}
            target="_blank"
            rel="noreferrer"
            className="btn btn-primary btn-sm"
            style={{ marginTop: 8 }}
          >
            <ShareIcon size={14} />
            Share Weekly Summary
          </a>
        </div>
      </section>

      {/* Loop 4: Family League */}
      <section className="card form-stack" aria-label="Family leaderboard">
        <div className="page-header">
          <h2 className="card-title" style={{ margin: 0 }}>
            <TrophyIcon size={18} />
            Family Leaderboard
          </h2>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={handleAnnounceWinner}
          >
            <MicIcon size={14} />
            Speak winner aloud
          </button>
        </div>

        {winnerSpoken && (
          <div className="alert alert-success" role="status">
            <CheckIcon size={15} style={{ verticalAlign: 'middle', marginRight: 6 }} />
            {winnerSpoken}
          </div>
        )}

        <div className="list-stack">
          {sortedFamily.map((member, index) => (
            <div key={member.id} className="list-item">
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <span className="badge badge-muted">#{index + 1}</span>
                <div>
                  <div style={{ fontWeight: 650, fontSize: '0.9rem' }}>
                    {member.name}
                    {index === 0 && (
                      <span
                        className="badge badge-emerald"
                        style={{ marginLeft: 8 }}
                      >
                        Weekly Winner
                      </span>
                    )}
                  </div>
                  <div className="field-hint">{member.relation}</div>
                </div>
              </div>
              <strong>{member.weeklyTasks} tasks</strong>
            </div>
          ))}
        </div>
      </section>

      {/* Loop 5: Content Loop FAQ */}
      <section className="card form-stack" aria-label="Common questions">
        <h2 className="card-title">Common Questions</h2>
        <div className="list-stack">
          {FAQ_ITEMS.map((item) => (
            <div key={item.q} className="admin-row-card">
              <strong style={{ fontSize: '0.9rem' }}>{item.q}</strong>
              <p className="field-hint" style={{ margin: '4px 0 0' }}>
                {item.a}
              </p>
            </div>
          ))}
        </div>
      </section>
    </>
  );
}
