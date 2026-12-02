import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import {
  BarChartIcon,
  CheckIcon,
  DashboardIcon,
  EditIcon,
  LogOutIcon,
  PlusIcon,
  SettingsIcon,
  ShieldIcon,
  SparkleIcon,
  TrashIcon,
  UsersIcon,
  WalletIcon,
  XIcon,
} from '../components/Icons';
import {
  addPaymentProvider,
  approvePaymentVerification,
  changeAdminPassword,
  deletePlan,
  deleteUser,
  getAdminUser,
  getAnalytics,
  getLifetimeGrants,
  getPaymentMethods,
  getPaymentVerifications,
  getPlans,
  getReferral,
  getSettings,
  getStreak,
  getUsers,
  grantLifetimeAccess,
  isAdminSessionActive,
  rejectPaymentVerification,
  revokeLifetimeAccess,
  savePaymentMethod,
  savePlan,
  saveSettings,
  setAdminSessionActive,
  STORE_UPDATED_EVENT,
  testPaymentProviderConnection,
  toggleUserStatus,
  updateAdminName,
  updateUser,
  type AdminUser,
  type AnalyticsReport,
  type DemoUser,
  type LifetimeGrant,
  type PaymentMethod,
  type PaymentMethodType,
  type PaymentVerification,
  type Plan,
  type ReferralRecord,
  type StreakState,
} from '../lib/store';

type AdminTab =
  | 'Overview'
  | 'Analytics'
  | 'Lifetime'
  | 'Payment Methods'
  | 'Verifications'
  | 'Plans'
  | 'Users'
  | 'Settings';

const TABS: AdminTab[] = [
  'Overview',
  'Analytics',
  'Lifetime',
  'Payment Methods',
  'Verifications',
  'Plans',
  'Users',
  'Settings',
];

function renderTabIcon(tab: AdminTab) {
  switch (tab) {
    case 'Overview':
      return <DashboardIcon size={14} />;
    case 'Analytics':
      return <BarChartIcon size={14} />;
    case 'Lifetime':
      return <SparkleIcon size={14} />;
    case 'Payment Methods':
      return <WalletIcon size={14} />;
    case 'Verifications':
      return <CheckIcon size={14} />;
    case 'Plans':
      return <PlusIcon size={14} />;
    case 'Users':
      return <UsersIcon size={14} />;
    case 'Settings':
      return <SettingsIcon size={14} />;
  }
}

const REGION_LOCKED_IDS = new Set(['stripe', 'paypal', 'razorpay']);
const PROVIDER_PRODUCT_KEYS = [
  { id: 'safepay', label: 'Safepay Plan Ref' },
  { id: 'paddle', label: 'Paddle Price ID' },
  { id: 'lemon_squeezy', label: 'Lemon Squeezy Variant ID' },
  { id: 'dpay', label: 'DPay Plan Code' },
  { id: 'payfast', label: 'PayFast Service ID' },
];

function ProviderRow({
  method,
  onSave,
  onTest,
}: {
  method: PaymentMethod;
  onSave: (next: PaymentMethod) => void;
  onTest: (id: string) => { ok: boolean; message: string };
}) {
  const [expanded, setExpanded] = useState(method.id === 'manual');
  const [draft, setDraft] = useState<PaymentMethod>(method);
  const [testNotice, setTestNotice] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  const isRegionLocked = REGION_LOCKED_IDS.has(method.id);

  const statusBadgeClass =
    method.status === 'connected'
      ? 'badge badge-emerald'
      : method.status === 'disabled'
        ? 'badge badge-danger'
        : 'badge badge-muted';

  const handleToggleEnabled = () => {
    if (isRegionLocked) return;
    const nextEnabled = !draft.enabled;
    const updated: PaymentMethod = {
      ...draft,
      enabled: nextEnabled,
      status: nextEnabled
        ? draft.type === 'manual' || draft.lastTestNote
          ? 'connected'
          : 'not_connected'
        : 'not_connected',
    };
    setDraft(updated);
    onSave(updated);
  };

  const handleSaveFields = (e: FormEvent) => {
    e.preventDefault();
    onSave(draft);
    setTestNotice({ ok: true, message: 'Provider fields saved to localStorage.' });
  };

  const handleSimulateTest = () => {
    onSave(draft);
    const res = onTest(draft.id);
    if (res.ok) {
      setDraft((prev) => ({
        ...prev,
        status: 'connected',
        lastTestNote: res.message,
        disabledReason: undefined,
      }));
    }
    setTestNotice({ ok: res.ok, message: res.message });
  };

  return (
    <div className="admin-row-card">
      <div className="admin-row-head">
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
            <strong style={{ fontSize: '0.92rem' }}>{method.displayName}</strong>
            <span className="badge badge-violet">{method.type}</span>
            <span className={statusBadgeClass}>{method.status}</span>
          </div>
          <div className="field-hint" style={{ marginTop: 2 }}>
            Provider: {method.name}
            {method.note ? ` • ${method.note}` : ''}
          </div>
          {method.disabledReason && (
            <div className="admin-reason">Reason: {method.disabledReason}</div>
          )}
          {method.lastTestNote && !testNotice && (
            <div className="field-hint" style={{ color: '#6ee7b7' }}>
              {method.lastTestNote}
            </div>
          )}
        </div>

        <div className="admin-row-actions">
          <label className="switch-label">
            <input
              type="checkbox"
              checked={draft.enabled}
              disabled={isRegionLocked}
              onChange={handleToggleEnabled}
            />
            <span>{draft.enabled ? 'Enabled' : 'Disabled'}</span>
          </label>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => setExpanded((prev) => !prev)}
          >
            <SettingsIcon size={14} />
            {expanded ? 'Hide' : 'Configure'}
          </button>
        </div>
      </div>

      {expanded && (
        <form onSubmit={handleSaveFields} className="form-stack admin-row-body">
          <div className="admin-grid-2">
            <label className="field">
              <span className="field-label">Provider name</span>
              <input
                type="text"
                className="input"
                value={draft.name}
                onChange={(e) => setDraft({ ...draft, name: e.target.value })}
              />
            </label>
            <label className="field">
              <span className="field-label">Display name</span>
              <input
                type="text"
                className="input"
                value={draft.displayName}
                onChange={(e) =>
                  setDraft({ ...draft, displayName: e.target.value })
                }
              />
            </label>
          </div>

          <div className="admin-grid-2">
            <label className="field">
              <span className="field-label">Type</span>
              <select
                className="select"
                value={draft.type}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    type: e.target.value as PaymentMethodType,
                  })
                }
              >
                <option value="manual">manual</option>
                <option value="wallet">wallet</option>
                <option value="gateway">gateway</option>
                <option value="aggregator">aggregator</option>
              </select>
            </label>

            <label className="field">
              <span className="field-label">Dashboard URL</span>
              <input
                type="url"
                className="input"
                value={draft.dashboardUrl}
                onChange={(e) =>
                  setDraft({ ...draft, dashboardUrl: e.target.value })
                }
                placeholder="https://..."
              />
            </label>
          </div>

          {draft.type === 'manual' ? (
            <>
              <label className="field">
                <span className="field-label">Wallet numbers (shown at checkout)</span>
                <input
                  type="text"
                  className="input"
                  value={draft.accountHint ?? ''}
                  onChange={(e) =>
                    setDraft({ ...draft, accountHint: e.target.value })
                  }
                />
              </label>
              <label className="field">
                <span className="field-label">Manual checkout instructions</span>
                <input
                  type="text"
                  className="input"
                  value={draft.instructions ?? ''}
                  onChange={(e) =>
                    setDraft({ ...draft, instructions: e.target.value })
                  }
                />
              </label>
            </>
          ) : (
            <>
              <label className="field">
                <span className="field-label">API key</span>
                <input
                  type="password"
                  className="input"
                  value={draft.apiKey}
                  onChange={(e) => setDraft({ ...draft, apiKey: e.target.value })}
                  placeholder="Enter demo/test API key"
                  autoComplete="off"
                />
              </label>
              <div className="admin-grid-2">
                <label className="field">
                  <span className="field-label">Client-side token</span>
                  <input
                    type="text"
                    className="input"
                    value={draft.clientToken}
                    onChange={(e) =>
                      setDraft({ ...draft, clientToken: e.target.value })
                    }
                    placeholder="pk_test_..."
                  />
                </label>
                <label className="field">
                  <span className="field-label">Webhook secret</span>
                  <input
                    type="password"
                    className="input"
                    value={draft.webhookSecret}
                    onChange={(e) =>
                      setDraft({ ...draft, webhookSecret: e.target.value })
                    }
                    placeholder="whsec_..."
                    autoComplete="off"
                  />
                </label>
              </div>
            </>
          )}

          <label className="slow-mode-row">
            <input
              type="checkbox"
              checked={draft.sandbox}
              onChange={(e) => setDraft({ ...draft, sandbox: e.target.checked })}
            />
            <span>Sandbox / test mode</span>
          </label>

          {testNotice && (
            <div
              className={
                testNotice.ok ? 'alert alert-success' : 'alert alert-error'
              }
              role="status"
            >
              {testNotice.message}
            </div>
          )}

          <div className="input-row" style={{ flexWrap: 'wrap' }}>
            <button type="submit" className="btn btn-secondary btn-sm">
              <CheckIcon size={14} />
              Save Fields
            </button>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              disabled={isRegionLocked}
              onClick={handleSimulateTest}
            >
              <SparkleIcon size={14} />
              Test Connection (Simulated test)
            </button>
          </div>
          <div className="field-hint">
            Simulated test — this checks your saved fields only. It does not connect to any live payment gateway. Connect a real provider to test live.
          </div>
        </form>
      )}
    </div>
  );
}

function PlanEditorCard({
  plan,
  onSave,
  onDelete,
}: {
  plan: Plan;
  onSave: (plan: Plan) => void;
  onDelete: (planId: string) => void;
}) {
  const [name, setName] = useState(plan.name);
  const [pricePkr, setPricePkr] = useState(String(plan.pricePkr));
  const [trialDays, setTrialDays] = useState(String(plan.trialDays));
  const [featuresText, setFeaturesText] = useState(plan.features.join('\n'));
  const [productIds, setProductIds] = useState<Record<string, string>>(
    plan.providerProductIds
  );
  const [savedFlag, setSavedFlag] = useState(false);

  const handleSave = (e: FormEvent) => {
    e.preventDefault();
    const cleanedFeatures = featuresText
      .split('\n')
      .map((f) => f.trim())
      .filter(Boolean);
    onSave({
      ...plan,
      name: name.trim() || plan.name,
      pricePkr: Math.max(0, Number(pricePkr) || 0),
      trialDays: Math.max(0, Number(trialDays) || 0),
      features: cleanedFeatures.length > 0 ? cleanedFeatures : plan.features,
      providerProductIds: productIds,
    });
    setSavedFlag(true);
    window.setTimeout(() => setSavedFlag(false), 2000);
  };

  return (
    <form onSubmit={handleSave} className="admin-row-card form-stack">
      <div className="admin-row-head">
        <div>
          <strong style={{ fontSize: '0.96rem' }}>{plan.name}</strong>
          <span className="badge badge-violet" style={{ marginLeft: 8 }}>
            {plan.pricePkr === 0 ? 'Free' : `PKR ${plan.pricePkr}/mo`}
          </span>
        </div>
        {plan.id !== 'free' && plan.id !== 'lifetime' && (
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => onDelete(plan.id)}
            aria-label={`Delete ${plan.name} plan`}
          >
            <TrashIcon size={14} />
            Delete
          </button>
        )}
      </div>

      {plan.id === 'lifetime' && (
        <div className="alert alert-info">
          Admin grant only — not available for purchase at checkout.
        </div>
      )}

      <div className="admin-grid-2">
        <label className="field">
          <span className="field-label">Plan name</span>
          <input
            type="text"
            className="input"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </label>
        <label className="field">
          <span className="field-label">Price (PKR)</span>
          <input
            type="number"
            min={0}
            className="input"
            value={pricePkr}
            onChange={(e) => setPricePkr(e.target.value)}
          />
        </label>
      </div>

      <label className="field">
        <span className="field-label">Trial days</span>
        <input
          type="number"
          min={0}
          className="input"
          value={trialDays}
          onChange={(e) => setTrialDays(e.target.value)}
        />
      </label>

      <label className="field">
        <span className="field-label">Features (one per line)</span>
        <textarea
          className="input admin-textarea"
          rows={3}
          value={featuresText}
          onChange={(e) => setFeaturesText(e.target.value)}
        />
      </label>

      <div className="field">
        <span className="field-label">Gateway plan IDs (optional)</span>
        <div className="admin-grid-2">
          {PROVIDER_PRODUCT_KEYS.map((pk) => (
            <label key={pk.id} className="field">
              <span className="field-hint">{pk.label}</span>
              <input
                type="text"
                className="input"
                value={productIds[pk.id] ?? ''}
                onChange={(e) =>
                  setProductIds({ ...productIds, [pk.id]: e.target.value })
                }
                placeholder={`e.g. ${pk.id}_${plan.id}`}
              />
            </label>
          ))}
        </div>
      </div>

      {savedFlag && (
        <div className="alert alert-success" role="status">
          Saved {name} plan.
        </div>
      )}

      <button type="submit" className="btn btn-primary btn-sm">
        <CheckIcon size={14} />
        Save Plan
      </button>
    </form>
  );
}

export function AdminPanel() {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<AdminTab>('Overview');

  const [adminUser, setAdminUser] = useState<AdminUser>(() => getAdminUser());
  const [users, setUsers] = useState<DemoUser[]>(() => getUsers());
  const [paymentMethods, setPaymentMethods] = useState<PaymentMethod[]>(() =>
    getPaymentMethods()
  );
  const [verifications, setVerifications] = useState<PaymentVerification[]>(
    () => getPaymentVerifications()
  );
  const [plans, setPlans] = useState<Plan[]>(() => getPlans());
  const [referral, setReferral] = useState<ReferralRecord>(() => getReferral());
  const [streak, setStreak] = useState<StreakState>(() => getStreak());
  const [analytics, setAnalytics] = useState<AnalyticsReport>(() =>
    getAnalytics()
  );
  const [lifetimeGrants, setLifetimeGrants] = useState<LifetimeGrant[]>(() =>
    getLifetimeGrants()
  );

  // Lifetime grant form state
  const [lifetimeEmail, setLifetimeEmail] = useState('');
  const [lifetimePassword, setLifetimePassword] = useState('');
  const [lifetimeFeedback, setLifetimeFeedback] = useState<{
    ok: boolean;
    text: string;
  } | null>(null);

  // Users search, inline edit, and delete confirmation state
  const [userSearch, setUserSearch] = useState('');
  const [editingUserId, setEditingUserId] = useState<string | null>(null);
  const [editUserName, setEditUserName] = useState('');
  const [editUserEmail, setEditUserEmail] = useState('');
  const [editUserPlanId, setEditUserPlanId] = useState('free');
  const [userEditError, setUserEditError] = useState<string | null>(null);
  const [confirmDeleteUserId, setConfirmDeleteUserId] = useState<string | null>(
    null
  );

  // Add-provider form state
  const [showAddProvider, setShowAddProvider] = useState(false);
  const [newProvName, setNewProvName] = useState('');
  const [newProvDisplay, setNewProvDisplay] = useState('');
  const [newProvType, setNewProvType] = useState<PaymentMethodType>('gateway');
  const [newProvApiKey, setNewProvApiKey] = useState('');
  const [newProvToken, setNewProvToken] = useState('');
  const [newProvSecret, setNewProvSecret] = useState('');
  const [newProvUrl, setNewProvUrl] = useState('');
  const [newProvSandbox, setNewProvSandbox] = useState(true);
  const [newProvEnabled, setNewProvEnabled] = useState(false);

  // Verification rejection reasons keyed by verification id
  const [rejectReasons, setRejectReasons] = useState<Record<string, string>>(
    {}
  );

  // Add-plan form state
  const [showAddPlan, setShowAddPlan] = useState(false);
  const [newPlanName, setNewPlanName] = useState('');
  const [newPlanPrice, setNewPlanPrice] = useState('1499');
  const [newPlanTrial, setNewPlanTrial] = useState('7');
  const [newPlanDesc, setNewPlanDesc] = useState('');
  const [newPlanFeatures, setNewPlanFeatures] = useState('');

  // Settings tab state
  const [adminNameInput, setAdminNameInput] = useState(adminUser.name);
  const [nameSavedMsg, setNameSavedMsg] = useState<string | null>(null);
  const [googleClientId, setGoogleClientId] = useState(
    () => getSettings().googleClientId ?? ''
  );
  const [googleSavedMsg, setGoogleSavedMsg] = useState<string | null>(null);
  const [oldPw, setOldPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [confirmPw, setConfirmPw] = useState('');
  const [pwFeedback, setPwFeedback] = useState<{
    ok: boolean;
    text: string;
  } | null>(null);

  useEffect(() => {
    const sync = () => {
      setAdminUser(getAdminUser());
      setUsers(getUsers());
      setPaymentMethods(getPaymentMethods());
      setVerifications(getPaymentVerifications());
      setPlans(getPlans());
      setReferral(getReferral());
      setStreak(getStreak());
      setAnalytics(getAnalytics());
      setLifetimeGrants(getLifetimeGrants());
      setGoogleClientId(getSettings().googleClientId ?? '');
    };
    window.addEventListener(STORE_UPDATED_EVENT, sync);
    return () => window.removeEventListener(STORE_UPDATED_EVENT, sync);
  }, []);

  if (!isAdminSessionActive()) {
    return <Navigate to="/admin/login" replace />;
  }

  const handleSignOut = () => {
    setAdminSessionActive(false);
    navigate('/admin/login', { replace: true });
  };

  // Overview computed metrics
  const enabledMethods = paymentMethods.filter((m) => m.enabled);
  const pendingVerifications = verifications.filter(
    (v) => v.status === 'pending' || v.status === 'pending_verification'
  );
  const approvedVerifications = verifications.filter(
    (v) => v.status === 'approved'
  );
  const demoRevenue = approvedVerifications.reduce(
    (sum, item) => sum + (item.amount ?? 0),
    0
  );
  const activePaidUsers = users.filter(
    (u) => u.status === 'active' && u.planId !== 'free'
  ).length;
  const totalInvites = Math.max(
    referral.invites.length,
    users.reduce((sum, u) => sum + u.referralsCount, 0)
  );
  const paidInvites = referral.invites.filter((i) => i.status === 'paid').length;
  const invitesPerUser = users.length > 0 ? totalInvites / users.length : 0;
  const conversionRate =
    referral.invites.length > 0 ? paidInvites / referral.invites.length : 0;
  const kFactor = invitesPerUser * conversionRate;
  const activeStreaksCount = users.filter((u) => u.streakDays > 0).length;
  const day7RetainedCount = users.filter((u) => u.streakDays >= 7).length;
  const day7RetentionPct =
    users.length > 0 ? Math.round((day7RetainedCount / users.length) * 100) : 0;

  const handleAddProvider = (e: FormEvent) => {
    e.preventDefault();
    if (!newProvName.trim()) return;
    addPaymentProvider({
      name: newProvName,
      displayName: newProvDisplay || newProvName,
      type: newProvType,
      apiKey: newProvApiKey,
      clientToken: newProvToken,
      webhookSecret: newProvSecret,
      dashboardUrl: newProvUrl,
      sandbox: newProvSandbox,
      enabled: newProvEnabled,
    });
    setPaymentMethods(getPaymentMethods());
    setNewProvName('');
    setNewProvDisplay('');
    setNewProvApiKey('');
    setNewProvToken('');
    setNewProvSecret('');
    setNewProvUrl('');
    setShowAddProvider(false);
  };

  const handleAddPlan = (e: FormEvent) => {
    e.preventDefault();
    if (!newPlanName.trim()) return;
    const id =
      newPlanName
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '_')
        .replace(/^_|_$/g, '') || `plan_${Date.now()}`;
    const features = newPlanFeatures
      .split('\n')
      .map((f) => f.trim())
      .filter(Boolean);
    const updated = savePlan({
      id: plans.some((p) => p.id === id) ? `${id}_${Date.now()}` : id,
      name: newPlanName.trim(),
      pricePkr: Math.max(0, Number(newPlanPrice) || 0),
      interval: 'month',
      description: newPlanDesc.trim() || 'Custom voice plan.',
      features:
        features.length > 0 ? features : ['Full voice assistant access'],
      trialDays: Math.max(0, Number(newPlanTrial) || 0),
      providerProductIds: {},
    });
    setPlans(updated);
    setNewPlanName('');
    setNewPlanDesc('');
    setNewPlanFeatures('');
    setShowAddPlan(false);
  };

  const handleSaveAdminName = (e: FormEvent) => {
    e.preventDefault();
    const updated = updateAdminName(adminNameInput);
    setAdminUser(updated);
    setNameSavedMsg('Admin display name updated.');
    window.setTimeout(() => setNameSavedMsg(null), 2500);
  };

  const handlePasswordChange = async (e: FormEvent) => {
    e.preventDefault();
    setPwFeedback(null);
    if (!oldPw || !newPw) {
      setPwFeedback({ ok: false, text: 'Enter current and new password.' });
      return;
    }
    if (newPw !== confirmPw) {
      setPwFeedback({ ok: false, text: 'New passwords do not match.' });
      return;
    }
    const ok = await changeAdminPassword(oldPw, newPw);
    if (!ok) {
      setPwFeedback({ ok: false, text: 'Current password is incorrect.' });
      return;
    }
    setOldPw('');
    setNewPw('');
    setConfirmPw('');
    setPwFeedback({ ok: true, text: 'Admin password updated successfully.' });
  };

  const handleSaveGoogleClientId = (e: FormEvent) => {
    e.preventDefault();
    const current = getSettings();
    const updated = saveSettings({
      ...current,
      googleClientId: googleClientId.trim(),
    });
    setGoogleClientId(updated.googleClientId ?? '');
    setGoogleSavedMsg(
      updated.googleClientId
        ? 'Google OAuth Client ID saved.'
        : 'Google OAuth Client ID cleared.'
    );
    window.setTimeout(() => setGoogleSavedMsg(null), 2500);
  };

  const handleGrantLifetime = (e: FormEvent) => {
    e.preventDefault();
    setLifetimeFeedback(null);
    const res = grantLifetimeAccess(lifetimeEmail, lifetimePassword);
    if (!res.ok) {
      setLifetimeFeedback({
        ok: false,
        text: res.error || 'Could not grant lifetime access.',
      });
      return;
    }
    setLifetimeEmail('');
    setLifetimePassword('');
    setLifetimeGrants(getLifetimeGrants());
    setUsers(getUsers());
    setLifetimeFeedback({
      ok: true,
      text: 'Lifetime free access granted. Password stored as SHA-256 hash only.',
    });
  };

  const handleRevokeLifetime = (id: string) => {
    setLifetimeGrants(revokeLifetimeAccess(id));
    setUsers(getUsers());
  };

  const startEditUser = (u: DemoUser) => {
    setEditingUserId(u.id);
    setEditUserName(u.name);
    setEditUserEmail(u.email);
    setEditUserPlanId(u.lifetime ? 'lifetime' : u.planId);
    setUserEditError(null);
    setConfirmDeleteUserId(null);
  };

  const handleSaveUserEdit = (e: FormEvent, userId: string) => {
    e.preventDefault();
    setUserEditError(null);
    const res = updateUser(userId, {
      name: editUserName,
      email: editUserEmail,
      planId: editUserPlanId,
    });
    if (!res.ok) {
      setUserEditError(res.error || 'Could not update user.');
      return;
    }
    setUsers(res.users);
    setEditingUserId(null);
  };

  const handleConfirmDeleteUser = (userId: string) => {
    setUsers(deleteUser(userId));
    setConfirmDeleteUserId(null);
    if (editingUserId === userId) {
      setEditingUserId(null);
    }
  };

  const renderPanel = () => {
    switch (activeTab) {
      case 'Overview':
        return (
          <div className="form-stack">
            <section className="stat-grid" aria-label="Platform metrics">
              <div className="stat-card">
                <span className="feature-icon icon-cyan">
                  <UsersIcon size={20} />
                </span>
                <div>
                  <div className="stat-value">{users.length}</div>
                  <div className="stat-label">Total users</div>
                </div>
              </div>

              <div className="stat-card">
                <span className="feature-icon icon-emerald">
                  <CheckIcon size={20} />
                </span>
                <div>
                  <div className="stat-value">
                    {activePaidUsers} / {plans.length}
                  </div>
                  <div className="stat-label">Active paid / plans</div>
                </div>
              </div>

              <div className="stat-card">
                <span className="feature-icon icon-amber">
                  <WalletIcon size={20} />
                </span>
                <div>
                  <div className="stat-value">{pendingVerifications.length}</div>
                  <div className="stat-label">Pending verifications</div>
                </div>
              </div>

              <div className="stat-card">
                <span className="feature-icon icon-violet">
                  <WalletIcon size={20} />
                </span>
                <div>
                  <div className="stat-value">PKR {demoRevenue}</div>
                  <div className="stat-label">Approved payments</div>
                </div>
              </div>
            </section>

            <section className="card form-stack" aria-label="Growth and retention stats">
              <h2 className="card-title">Invites &amp; Retention</h2>
              <div className="list-stack">
                <div className="list-item">
                  <span>Total invites</span>
                  <span className="badge badge-violet">{totalInvites}</span>
                </div>
                <div className="list-item">
                  <div>
                    <div>Viral growth score</div>
                    <div className="field-hint">
                      {invitesPerUser.toFixed(2)} invites/user ×{' '}
                      {Math.round(conversionRate * 100)}% paid signups
                    </div>
                  </div>
                  <span className="badge badge-emerald">
                    {kFactor.toFixed(2)}
                  </span>
                </div>
                <div className="list-item">
                  <span>Active streaks</span>
                  <span className="badge badge-emerald">
                    {activeStreaksCount} users (you: {streak.currentStreak}d)
                  </span>
                </div>
                <div className="list-item">
                  <span>7-day active users</span>
                  <span className="badge badge-violet">
                    {day7RetainedCount}/{users.length} ({day7RetentionPct}%)
                  </span>
                </div>
                <div className="list-item">
                  <span>Enabled payment methods</span>
                  <span className="badge badge-muted">
                    {enabledMethods.length} / {paymentMethods.length}
                  </span>
                </div>
              </div>
            </section>
          </div>
        );

      case 'Analytics':
        return (
          <div className="form-stack">
            <section className="stat-grid" aria-label="Analytics summary">
              <div className="stat-card">
                <span className="feature-icon icon-cyan">
                  <UsersIcon size={20} />
                </span>
                <div>
                  <div className="stat-value">{analytics.totalUsers}</div>
                  <div className="stat-label">Total users</div>
                </div>
              </div>

              <div className="stat-card">
                <span className="feature-icon icon-emerald">
                  <PlusIcon size={20} />
                </span>
                <div>
                  <div className="stat-value">
                    {analytics.newUsersThisMonth}
                  </div>
                  <div className="stat-label">New users this month</div>
                </div>
              </div>

              <div className="stat-card">
                <span className="feature-icon icon-violet">
                  <WalletIcon size={20} />
                </span>
                <div>
                  <div className="stat-value">
                    {analytics.purchases.approved} / {analytics.purchases.total}
                  </div>
                  <div className="stat-label">Approved / total orders</div>
                </div>
              </div>

              <div className="stat-card">
                <span className="feature-icon icon-amber">
                  <BarChartIcon size={20} />
                </span>
                <div>
                  <div className="stat-value">
                    PKR {analytics.purchases.totalAmount}
                  </div>
                  <div className="stat-label">Approved total</div>
                </div>
              </div>
            </section>

            <section className="card form-stack" aria-label="Monthly usage">
              <h2 className="card-title">
                <BarChartIcon size={18} />
                Monthly Usage
              </h2>
              {analytics.monthlyUsage.length === 0 ? (
                <p className="field-hint" style={{ margin: 0 }}>
                  No activity recorded yet.
                </p>
              ) : (
                <div className="admin-table-wrap">
                  <table className="admin-table">
                    <thead>
                      <tr>
                        <th>Month</th>
                        <th>Tasks / Activity</th>
                      </tr>
                    </thead>
                    <tbody>
                      {analytics.monthlyUsage.map((row) => (
                        <tr key={row.month}>
                          <td>{row.month}</td>
                          <td>
                            <strong>{row.tasks}</strong>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            <section className="card form-stack" aria-label="Plans distribution">
              <h2 className="card-title">Plans Distribution</h2>
              <div className="admin-table-wrap">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Plan</th>
                      <th>Users</th>
                    </tr>
                  </thead>
                  <tbody>
                    {analytics.plansDistribution.map((row) => (
                      <tr key={row.planId}>
                        <td>{row.planName}</td>
                        <td>
                          <span className="badge badge-violet">{row.count}</span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            <section className="card form-stack" aria-label="Purchases breakdown">
              <h2 className="card-title">Purchases Summary</h2>
              <div className="list-stack">
                <div className="list-item">
                  <span>Total submitted orders</span>
                  <strong>{analytics.purchases.total}</strong>
                </div>
                <div className="list-item">
                  <span>Approved orders</span>
                  <strong>{analytics.purchases.approved}</strong>
                </div>
                <div className="list-item">
                  <span>Total approved amount</span>
                  <strong>PKR {analytics.purchases.totalAmount}</strong>
                </div>
              </div>

              <h3 className="field-label" style={{ margin: '6px 0 0' }}>
                Approved Purchases by Plan
              </h3>
              {analytics.purchases.byPlan.length === 0 ? (
                <p className="field-hint" style={{ margin: 0 }}>
                  No approved purchases yet.
                </p>
              ) : (
                <div className="admin-table-wrap">
                  <table className="admin-table">
                    <thead>
                      <tr>
                        <th>Plan</th>
                        <th>Count</th>
                        <th>Amount</th>
                      </tr>
                    </thead>
                    <tbody>
                      {analytics.purchases.byPlan.map((row) => (
                        <tr key={row.planId}>
                          <td>{row.planName}</td>
                          <td>{row.count}</td>
                          <td>PKR {row.amount}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              <h3 className="field-label" style={{ margin: '6px 0 0' }}>
                Approved Purchases by Month
              </h3>
              {analytics.purchases.byMonth.length === 0 ? (
                <p className="field-hint" style={{ margin: 0 }}>
                  No approved purchases yet.
                </p>
              ) : (
                <div className="admin-table-wrap">
                  <table className="admin-table">
                    <thead>
                      <tr>
                        <th>Month</th>
                        <th>Count</th>
                        <th>Amount</th>
                      </tr>
                    </thead>
                    <tbody>
                      {analytics.purchases.byMonth.map((row) => (
                        <tr key={row.month}>
                          <td>{row.month}</td>
                          <td>{row.count}</td>
                          <td>PKR {row.amount}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </div>
        );

      case 'Lifetime':
        return (
          <div className="form-stack">
            <div className="alert alert-info">
              This person gets free access forever when they log in with this
              email and password.
            </div>

            <form onSubmit={handleGrantLifetime} className="card form-stack">
              <h2 className="card-title">
                <SparkleIcon size={18} />
                Give Free-for-Life Access
              </h2>

              <label className="field">
                <span className="field-label">User email</span>
                <input
                  type="email"
                  className="input"
                  value={lifetimeEmail}
                  onChange={(e) => setLifetimeEmail(e.target.value)}
                  placeholder="user@example.com"
                  required
                />
              </label>

              <label className="field">
                <span className="field-label">Password (at least 6 characters)</span>
                <input
                  type="password"
                  className="input"
                  value={lifetimePassword}
                  onChange={(e) => setLifetimePassword(e.target.value)}
                  placeholder="Set password for this user"
                  minLength={6}
                  autoComplete="new-password"
                  required
                />
              </label>

              {lifetimeFeedback && (
                <div
                  className={
                    lifetimeFeedback.ok
                      ? 'alert alert-success'
                      : 'alert alert-error'
                  }
                  role="status"
                >
                  {lifetimeFeedback.text}
                </div>
              )}

              <button type="submit" className="btn btn-primary btn-full">
                <SparkleIcon size={16} />
                Grant lifetime access
              </button>
            </form>

            <section className="card form-stack" aria-label="Free-for-life users list">
              <h2 className="card-title">
                Free-for-Life Users ({lifetimeGrants.length})
              </h2>

              {lifetimeGrants.length === 0 ? (
                <p className="field-hint" style={{ margin: 0 }}>
                  No lifetime grants added yet.
                </p>
              ) : (
                <div className="list-stack">
                  {lifetimeGrants.map((grant) => (
                    <div key={grant.id} className="admin-row-card">
                      <div className="admin-row-head">
                        <div style={{ minWidth: 0 }}>
                          <strong style={{ overflowWrap: 'anywhere' }}>
                            {grant.email}
                          </strong>
                          <div className="field-hint">
                            Granted:{' '}
                            {new Date(grant.grantedAt).toLocaleDateString()} •
                            By: {grant.grantedBy}
                          </div>
                        </div>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => handleRevokeLifetime(grant.id)}
                        >
                          <TrashIcon size={14} />
                          Revoke
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        );

      case 'Payment Methods':
        return (
          <div className="form-stack">
            <div className="alert alert-info">
              Demo only — in production keys live server-side, never in the app.
              Link plans to provider product IDs in the Plans tab.
            </div>

            <div className="page-header">
              <h2 className="card-title" style={{ margin: 0 }}>
                Providers ({enabledMethods.length} enabled)
              </h2>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => setShowAddProvider((p) => !p)}
              >
                <PlusIcon size={14} />
                {showAddProvider ? 'Close' : 'Add Provider'}
              </button>
            </div>

            {showAddProvider && (
              <form
                onSubmit={handleAddProvider}
                className="card form-stack"
                aria-label="Add new payment provider"
              >
                <h3 className="card-title">Add New Provider</h3>
                <div className="admin-grid-2">
                  <label className="field">
                    <span className="field-label">Provider name</span>
                    <input
                      type="text"
                      className="input"
                      value={newProvName}
                      onChange={(e) => setNewProvName(e.target.value)}
                      placeholder="e.g. Payoneer"
                      required
                    />
                  </label>
                  <label className="field">
                    <span className="field-label">Display name</span>
                    <input
                      type="text"
                      className="input"
                      value={newProvDisplay}
                      onChange={(e) => setNewProvDisplay(e.target.value)}
                      placeholder="Payoneer Checkout"
                    />
                  </label>
                </div>

                <div className="admin-grid-2">
                  <label className="field">
                    <span className="field-label">Type</span>
                    <select
                      className="select"
                      value={newProvType}
                      onChange={(e) =>
                        setNewProvType(e.target.value as PaymentMethodType)
                      }
                    >
                      <option value="gateway">gateway</option>
                      <option value="wallet">wallet</option>
                      <option value="manual">manual</option>
                      <option value="aggregator">aggregator</option>
                    </select>
                  </label>
                  <label className="field">
                    <span className="field-label">Dashboard URL</span>
                    <input
                      type="url"
                      className="input"
                      value={newProvUrl}
                      onChange={(e) => setNewProvUrl(e.target.value)}
                      placeholder="https://..."
                    />
                  </label>
                </div>

                <label className="field">
                  <span className="field-label">API key</span>
                  <input
                    type="password"
                    className="input"
                    value={newProvApiKey}
                    onChange={(e) => setNewProvApiKey(e.target.value)}
                    autoComplete="off"
                  />
                </label>

                <div className="admin-grid-2">
                  <label className="field">
                    <span className="field-label">Client-side token</span>
                    <input
                      type="text"
                      className="input"
                      value={newProvToken}
                      onChange={(e) => setNewProvToken(e.target.value)}
                    />
                  </label>
                  <label className="field">
                    <span className="field-label">Webhook secret</span>
                    <input
                      type="password"
                      className="input"
                      value={newProvSecret}
                      onChange={(e) => setNewProvSecret(e.target.value)}
                      autoComplete="off"
                    />
                  </label>
                </div>

                <div className="input-row" style={{ flexWrap: 'wrap' }}>
                  <label className="slow-mode-row" style={{ flex: 1 }}>
                    <input
                      type="checkbox"
                      checked={newProvSandbox}
                      onChange={(e) => setNewProvSandbox(e.target.checked)}
                    />
                    <span>Sandbox mode</span>
                  </label>
                  <label className="slow-mode-row" style={{ flex: 1 }}>
                    <input
                      type="checkbox"
                      checked={newProvEnabled}
                      onChange={(e) => setNewProvEnabled(e.target.checked)}
                    />
                    <span>Enabled</span>
                  </label>
                </div>

                <button type="submit" className="btn btn-primary btn-full">
                  <PlusIcon size={16} />
                  Create Provider
                </button>
              </form>
            )}

            <div className="list-stack">
              {paymentMethods.map((method) => (
                <ProviderRow
                  key={method.id}
                  method={method}
                  onSave={(next) => setPaymentMethods(savePaymentMethod(next))}
                  onTest={(id) => {
                    const res = testPaymentProviderConnection(id);
                    setPaymentMethods(res.methods);
                    return { ok: res.ok, message: res.message };
                  }}
                />
              ))}
            </div>
          </div>
        );

      case 'Verifications':
        return (
          <div className="card form-stack">
            <h2 className="card-title">
              Manual Payment Queue ({verifications.length})
            </h2>

            {verifications.length === 0 ? (
              <div className="alert alert-info">
                No payment submissions in the queue yet. Submissions from Pricing
                checkout or Voice pay flow appear here.
              </div>
            ) : (
              <div className="list-stack">
                {verifications.map((item) => {
                  const isPending =
                    item.status === 'pending' ||
                    item.status === 'pending_verification';
                  const badgeClass =
                    item.status === 'approved'
                      ? 'badge badge-emerald'
                      : item.status === 'rejected'
                        ? 'badge badge-danger'
                        : 'badge badge-violet';

                  return (
                    <div key={item.id} className="admin-row-card form-stack">
                      <div className="admin-row-head">
                        <div>
                          <strong>{item.payerName || item.userEmail}</strong>
                          <div className="field-hint">
                            {item.planName || item.planId} • PKR{' '}
                            {item.amount ?? 0} via {item.method || item.methodId}
                          </div>
                        </div>
                        <span className={badgeClass}>{item.status}</span>
                      </div>

                      <div className="admin-meta-grid">
                        <span>
                          <strong>Sender:</strong>{' '}
                          {item.senderNumber || item.contact || 'N/A'}
                        </span>
                        <span>
                          <strong>Txn ID:</strong>{' '}
                          {item.transactionId || item.reference}
                        </span>
                        <span>
                          <strong>Submitted:</strong>{' '}
                          {new Date(item.submittedAt).toLocaleString()}
                        </span>
                        {item.screenshotNote && (
                          <span>
                            <strong>Note:</strong> {item.screenshotNote}
                          </span>
                        )}
                      </div>

                      {item.rejectionReason && (
                        <div className="alert alert-error">
                          Rejected: {item.rejectionReason}
                        </div>
                      )}

                      {isPending && (
                        <div className="form-stack">
                          <input
                            type="text"
                            className="input"
                            placeholder="Rejection reason (if rejecting)"
                            value={rejectReasons[item.id] ?? ''}
                            onChange={(e) =>
                              setRejectReasons({
                                ...rejectReasons,
                                [item.id]: e.target.value,
                              })
                            }
                          />
                          <div className="input-row">
                            <button
                              type="button"
                              className="btn btn-primary btn-sm"
                              style={{ flex: 1 }}
                              onClick={() =>
                                setVerifications(
                                  approvePaymentVerification(item.id)
                                )
                              }
                            >
                              <CheckIcon size={14} />
                              Approve &amp; Activate
                            </button>
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              style={{ flex: 1 }}
                              onClick={() =>
                                setVerifications(
                                  rejectPaymentVerification(
                                    item.id,
                                    rejectReasons[item.id] ?? ''
                                  )
                                )
                              }
                            >
                              <XIcon size={14} />
                              Reject
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        );

      case 'Plans':
        return (
          <div className="form-stack">
            <div className="page-header">
              <h2 className="card-title" style={{ margin: 0 }}>
                Plans ({plans.length})
              </h2>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => setShowAddPlan((p) => !p)}
              >
                <PlusIcon size={14} />
                {showAddPlan ? 'Close' : 'Add Plan'}
              </button>
            </div>

            {showAddPlan && (
              <form onSubmit={handleAddPlan} className="card form-stack">
                <h3 className="card-title">New Plan</h3>
                <div className="admin-grid-2">
                  <label className="field">
                    <span className="field-label">Plan name</span>
                    <input
                      type="text"
                      className="input"
                      value={newPlanName}
                      onChange={(e) => setNewPlanName(e.target.value)}
                      placeholder="e.g. Family"
                      required
                    />
                  </label>
                  <label className="field">
                    <span className="field-label">Price (PKR)</span>
                    <input
                      type="number"
                      min={0}
                      className="input"
                      value={newPlanPrice}
                      onChange={(e) => setNewPlanPrice(e.target.value)}
                    />
                  </label>
                </div>
                <label className="field">
                  <span className="field-label">Trial days</span>
                  <input
                    type="number"
                    min={0}
                    className="input"
                    value={newPlanTrial}
                    onChange={(e) => setNewPlanTrial(e.target.value)}
                  />
                </label>
                <label className="field">
                  <span className="field-label">Description</span>
                  <input
                    type="text"
                    className="input"
                    value={newPlanDesc}
                    onChange={(e) => setNewPlanDesc(e.target.value)}
                    placeholder="Shared voice access for up to 5 family members"
                  />
                </label>
                <label className="field">
                  <span className="field-label">Features (one per line)</span>
                  <textarea
                    className="input admin-textarea"
                    rows={3}
                    value={newPlanFeatures}
                    onChange={(e) => setNewPlanFeatures(e.target.value)}
                    placeholder="5 family profiles&#10;Priority reminders"
                  />
                </label>
                <button type="submit" className="btn btn-primary btn-full">
                  <PlusIcon size={16} />
                  Add Plan
                </button>
              </form>
            )}

            {plans.map((plan) => (
              <PlanEditorCard
                key={plan.id}
                plan={plan}
                onSave={(updated) => setPlans(savePlan(updated))}
                onDelete={(id) => setPlans(deletePlan(id))}
              />
            ))}
          </div>
        );

      case 'Users': {
        const query = userSearch.trim().toLowerCase();
        const filteredUsers = query
          ? users.filter(
              (u) =>
                u.name.toLowerCase().includes(query) ||
                u.email.toLowerCase().includes(query)
            )
          : users;

        return (
          <div className="card form-stack">
            <div className="page-header">
              <h2 className="card-title" style={{ margin: 0 }}>
                Users ({filteredUsers.length} / {users.length})
              </h2>
            </div>

            <input
              type="search"
              className="input"
              value={userSearch}
              onChange={(e) => setUserSearch(e.target.value)}
              placeholder="Search by name or email..."
              aria-label="Search users by name or email"
            />

            {filteredUsers.length === 0 ? (
              <p className="field-hint" style={{ margin: 0 }}>
                No matching users found.
              </p>
            ) : (
              <div className="list-stack">
                {filteredUsers.map((u) => {
                  const isEditing = editingUserId === u.id;
                  const isConfirmingDelete = confirmDeleteUserId === u.id;

                  return (
                    <div key={u.id} className="admin-row-card form-stack">
                      <div className="admin-row-head">
                        <div style={{ minWidth: 0 }}>
                          <div
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              gap: 6,
                              flexWrap: 'wrap',
                            }}
                          >
                            <strong style={{ fontSize: '0.94rem' }}>
                              {u.name}
                            </strong>
                            <span className="badge badge-violet">
                              {u.lifetime ? 'lifetime' : u.planId}
                            </span>
                            <span
                              className={
                                u.status === 'active'
                                  ? 'badge badge-emerald'
                                  : 'badge badge-danger'
                              }
                            >
                              {u.status}
                            </span>
                          </div>
                          <div
                            className="field-hint"
                            style={{ marginTop: 2, overflowWrap: 'anywhere' }}
                          >
                            {u.email}
                          </div>
                          <div className="field-hint" style={{ marginTop: 2 }}>
                            Streak: {u.streakDays}d • Referrals:{' '}
                            {u.referralsCount} • Joined: {u.joinedAt}
                          </div>
                        </div>
                      </div>

                      {isEditing ? (
                        <form
                          onSubmit={(e) => handleSaveUserEdit(e, u.id)}
                          className="form-stack admin-row-body"
                        >
                          <div className="admin-grid-2">
                            <label className="field">
                              <span className="field-label">Name</span>
                              <input
                                type="text"
                                className="input"
                                value={editUserName}
                                onChange={(e) =>
                                  setEditUserName(e.target.value)
                                }
                                required
                              />
                            </label>
                            <label className="field">
                              <span className="field-label">Email</span>
                              <input
                                type="email"
                                className="input"
                                value={editUserEmail}
                                onChange={(e) =>
                                  setEditUserEmail(e.target.value)
                                }
                                required
                              />
                            </label>
                          </div>

                          <label className="field">
                            <span className="field-label">Plan</span>
                            <select
                              className="select"
                              value={editUserPlanId}
                              onChange={(e) =>
                                setEditUserPlanId(e.target.value)
                              }
                            >
                              {plans.map((p) => (
                                <option key={p.id} value={p.id}>
                                  {p.name}
                                </option>
                              ))}
                            </select>
                          </label>

                          {userEditError && (
                            <div className="alert alert-error" role="alert">
                              {userEditError}
                            </div>
                          )}

                          <div className="input-row" style={{ flexWrap: 'wrap' }}>
                            <button
                              type="submit"
                              className="btn btn-primary btn-sm"
                              style={{ flex: 1 }}
                            >
                              <CheckIcon size={14} />
                              Save
                            </button>
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              style={{ flex: 1 }}
                              onClick={() => setEditingUserId(null)}
                            >
                              <XIcon size={14} />
                              Cancel
                            </button>
                          </div>
                        </form>
                      ) : isConfirmingDelete ? (
                        <div className="alert alert-error form-stack">
                          <span>
                            Delete <strong>{u.name}</strong> ({u.email})? This
                            cannot be undone.
                          </span>
                          <div className="input-row" style={{ flexWrap: 'wrap' }}>
                            <button
                              type="button"
                              className="btn btn-primary btn-sm"
                              style={{ flex: 1 }}
                              onClick={() => handleConfirmDeleteUser(u.id)}
                            >
                              <TrashIcon size={14} />
                              Confirm Delete
                            </button>
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              style={{ flex: 1 }}
                              onClick={() => setConfirmDeleteUserId(null)}
                            >
                              <XIcon size={14} />
                              Cancel
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="user-card-actions">
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => setUsers(toggleUserStatus(u.id))}
                          >
                            <ShieldIcon size={14} />
                            {u.status === 'active' ? 'Suspend' : 'Activate'}
                          </button>
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => startEditUser(u)}
                          >
                            <EditIcon size={14} />
                            Edit
                          </button>
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => setConfirmDeleteUserId(u.id)}
                          >
                            <TrashIcon size={14} />
                            Delete
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        );
      }

      case 'Settings':
        return (
          <div className="form-stack">
            <form onSubmit={handleSaveAdminName} className="card form-stack">
              <h2 className="card-title">Admin Profile</h2>
              <label className="field">
                <span className="field-label">Admin display name</span>
                <input
                  type="text"
                  className="input"
                  value={adminNameInput}
                  onChange={(e) => setAdminNameInput(e.target.value)}
                  required
                />
              </label>
              <div className="field-hint">Signed in as: {adminUser.email}</div>
              {nameSavedMsg && (
                <div className="alert alert-success" role="status">
                  {nameSavedMsg}
                </div>
              )}
              <button type="submit" className="btn btn-secondary btn-sm">
                <CheckIcon size={14} />
                Save Display Name
              </button>
            </form>

            <form
              onSubmit={handleSaveGoogleClientId}
              className="card form-stack"
            >
              <h2 className="card-title">Google Sign-In Setup</h2>
              <label className="field">
                <span className="field-label">Google OAuth Client ID</span>
                <input
                  type="text"
                  className="input"
                  value={googleClientId}
                  onChange={(e) => setGoogleClientId(e.target.value)}
                  placeholder="e.g. 1234567890-abc.apps.googleusercontent.com"
                />
                <span className="field-hint">
                  Optional. Leave empty until you set up Google OAuth for your
                  web domain. When empty, the Continue with Google button on the
                  login page asks users to sign in with email and password.
                </span>
              </label>
              {googleSavedMsg && (
                <div className="alert alert-success" role="status">
                  {googleSavedMsg}
                </div>
              )}
              <button type="submit" className="btn btn-secondary btn-sm">
                <CheckIcon size={14} />
                Save Google Client ID
              </button>
            </form>

            <form onSubmit={handlePasswordChange} className="card form-stack">
              <h2 className="card-title">Change Admin Password</h2>
              <label className="field">
                <span className="field-label">Current password</span>
                <input
                  type="password"
                  className="input"
                  value={oldPw}
                  onChange={(e) => setOldPw(e.target.value)}
                  required
                />
              </label>
              <label className="field">
                <span className="field-label">New password</span>
                <input
                  type="password"
                  className="input"
                  value={newPw}
                  onChange={(e) => setNewPw(e.target.value)}
                  required
                />
              </label>
              <label className="field">
                <span className="field-label">Confirm new password</span>
                <input
                  type="password"
                  className="input"
                  value={confirmPw}
                  onChange={(e) => setConfirmPw(e.target.value)}
                  required
                />
              </label>

              {pwFeedback && (
                <div
                  className={
                    pwFeedback.ok ? 'alert alert-success' : 'alert alert-error'
                  }
                  role="status"
                >
                  {pwFeedback.text}
                </div>
              )}

              <button type="submit" className="btn btn-primary btn-full">
                <ShieldIcon size={16} />
                Update Password
              </button>
            </form>

            <section className="card form-stack danger-zone" aria-label="Session notice">
              <h2 className="card-title" style={{ color: '#fda4af' }}>
                Session &amp; Storage Notice
              </h2>
              <p className="field-hint" style={{ margin: 0 }}>
                Your admin login stays open in this browser tab, and app
                settings are saved on this device.
              </p>
            </section>
          </div>
        );
    }
  };

  return (
    <>
      <div className="page-header">
        <div>
          <h1 className="page-title">Admin Panel</h1>
          <p className="page-subtitle">
            <ShieldIcon size={13} style={{ verticalAlign: 'middle', marginRight: 4 }} />
            {adminUser.name} • Store &amp; Payment Controls
          </p>
        </div>
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={handleSignOut}
        >
          <LogOutIcon size={14} />
          Sign out
        </button>
      </div>

      <div className="tab-bar" role="tablist" aria-label="Admin sections">
        {TABS.map((tab) => (
          <button
            key={tab}
            type="button"
            role="tab"
            aria-selected={activeTab === tab}
            className={activeTab === tab ? 'tab-btn active' : 'tab-btn'}
            onClick={() => setActiveTab(tab)}
          >
            {renderTabIcon(tab)}
            {tab}
          </button>
        ))}
      </div>

      {renderPanel()}
    </>
  );
}
