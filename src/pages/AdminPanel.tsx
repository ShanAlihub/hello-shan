import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import {
  CheckIcon,
  PlusIcon,
  ShieldIcon,
  TrashIcon,
  UsersIcon,
  WalletIcon,
} from '../components/Icons';
import {
  addPaymentProvider,
  approvePaymentVerification,
  changeAdminPassword,
  deletePlan,
  getAdminUser,
  getPaymentMethods,
  getPaymentVerifications,
  getPlans,
  getReferral,
  getStreak,
  getUsers,
  isAdminSessionActive,
  rejectPaymentVerification,
  savePaymentMethod,
  savePlan,
  setAdminSessionActive,
  STORE_UPDATED_EVENT,
  testPaymentProviderConnection,
  toggleUserStatus,
  updateAdminName,
  type AdminUser,
  type DemoUser,
  type PaymentMethod,
  type PaymentMethodType,
  type PaymentVerification,
  type Plan,
  type ReferralRecord,
  type StreakState,
} from '../lib/store';

type AdminTab =
  | 'Overview'
  | 'Payment Methods'
  | 'Verifications'
  | 'Plans'
  | 'Users'
  | 'Settings';

const TABS: AdminTab[] = [
  'Overview',
  'Payment Methods',
  'Verifications',
  'Plans',
  'Users',
  'Settings',
];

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
              Save Fields
            </button>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              disabled={isRegionLocked}
              onClick={handleSimulateTest}
            >
              Test Connection (Simulated)
            </button>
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
        {plan.id !== 'free' && (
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
        <span className="field-label">Provider product IDs (no-code mapping)</span>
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
                  <div className="stat-label">Demo revenue</div>
                </div>
              </div>
            </section>

            <section className="card form-stack" aria-label="Viral loop stats">
              <h2 className="card-title">Viral Loop &amp; Retention</h2>
              <div className="list-stack">
                <div className="list-item">
                  <span>Total invites</span>
                  <span className="badge badge-violet">{totalInvites}</span>
                </div>
                <div className="list-item">
                  <div>
                    <div>K-factor</div>
                    <div className="field-hint">
                      {invitesPerUser.toFixed(2)} invites/user ×{' '}
                      {Math.round(conversionRate * 100)}% conversion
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
                  <span>Day-7 retention marker</span>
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

      case 'Users':
        return (
          <div className="card form-stack">
            <h2 className="card-title">Demo Users ({users.length})</h2>
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>User</th>
                    <th>Plan</th>
                    <th>Streak</th>
                    <th>Referrals</th>
                    <th>Status</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {users.map((u) => (
                    <tr key={u.id}>
                      <td>
                        <div style={{ fontWeight: 600 }}>{u.name}</div>
                        <div className="field-hint">{u.email}</div>
                      </td>
                      <td>
                        <span className="badge badge-violet">{u.planId}</span>
                      </td>
                      <td>{u.streakDays}d</td>
                      <td>{u.referralsCount}</td>
                      <td>
                        <span
                          className={
                            u.status === 'active'
                              ? 'badge badge-emerald'
                              : 'badge badge-danger'
                          }
                        >
                          {u.status}
                        </span>
                      </td>
                      <td>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => setUsers(toggleUserStatus(u.id))}
                        >
                          {u.status === 'active' ? 'Suspend' : 'Activate'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        );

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
                Save Display Name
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
                Update Password
              </button>
            </form>

            <section className="card form-stack danger-zone" aria-label="Danger zone">
              <h2 className="card-title" style={{ color: '#fda4af' }}>
                Danger Zone &amp; Session Notice
              </h2>
              <p className="field-hint" style={{ margin: 0 }}>
                Admin sessions are per-browser (stored in{' '}
                <code>sessionStorage</code>) and demo configuration lives in{' '}
                <code>localStorage</code>. Server-side session tokens and
                encrypted secret storage are post-submission milestones.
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
            {tab}
          </button>
        ))}
      </div>

      {renderPanel()}
    </>
  );
}
