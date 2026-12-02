import { useEffect, useState } from 'react';
import { CheckoutFlow } from '../components/CheckoutFlow';
import { CheckIcon, WalletIcon } from '../components/Icons';
import {
  getCurrentUser,
  getPaymentMethods,
  getPlans,
  STORE_UPDATED_EVENT,
  type PaymentMethod,
  type Plan,
} from '../lib/store';

export function Pricing() {
  const [plans, setPlans] = useState<Plan[]>(() => getPlans());
  const [enabledMethods, setEnabledMethods] = useState<PaymentMethod[]>(() =>
    getPaymentMethods().filter((m) => m.enabled)
  );
  const [currentPlanId, setCurrentPlanId] = useState<string>(
    () => getCurrentUser().planId
  );
  const [selectedPlanId, setSelectedPlanId] = useState<string | null>(null);

  useEffect(() => {
    const sync = () => {
      setPlans(getPlans());
      setEnabledMethods(getPaymentMethods().filter((m) => m.enabled));
      setCurrentPlanId(getCurrentUser().planId);
    };
    window.addEventListener(STORE_UPDATED_EVENT, sync);
    return () => window.removeEventListener(STORE_UPDATED_EVENT, sync);
  }, []);

  const selectedPlan = plans.find((p) => p.id === selectedPlanId) ?? null;

  return (
    <>
      <div className="page-header">
        <div>
          <h1 className="page-title">Plans &amp; Pricing</h1>
          <p className="page-subtitle">Simple plans for every voice</p>
        </div>
        <span className="feature-icon icon-emerald">
          <WalletIcon size={20} />
        </span>
      </div>

      {selectedPlan && (
        <CheckoutFlow
          key={selectedPlan.id}
          plan={selectedPlan}
          enabledMethods={enabledMethods}
          onClose={() => setSelectedPlanId(null)}
        />
      )}

      <section className="form-stack" aria-label="Subscription plans">
        {plans.map((plan) => {
          const isCurrent = plan.id === currentPlanId;
          const isSelected = plan.id === selectedPlanId;

          return (
            <article
              key={plan.id}
              className={
                plan.id === 'pro' ? 'card plan-card popular' : 'card plan-card'
              }
            >
              <div className="plan-head">
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <h2 className="card-title" style={{ margin: 0 }}>
                    {plan.name}
                  </h2>
                  {plan.badge && (
                    <span className="badge badge-emerald">{plan.badge}</span>
                  )}
                  {isCurrent && (
                    <span className="badge badge-violet">Current</span>
                  )}
                </div>
                <div className="plan-price">
                  {plan.pricePkr === 0 ? 'Free' : `PKR ${plan.pricePkr}`}
                  {plan.pricePkr > 0 && (
                    <span className="plan-interval">/{plan.interval}</span>
                  )}
                </div>
              </div>

              <p className="page-subtitle" style={{ marginTop: 0 }}>
                {plan.description}
                {plan.trialDays > 0 ? ` • ${plan.trialDays}-day free trial` : ''}
              </p>

              <ul className="plan-features">
                {plan.features.map((feat) => (
                  <li key={feat}>{feat}</li>
                ))}
              </ul>

              {plan.pricePkr > 0 ? (
                <button
                  type="button"
                  className={
                    isSelected
                      ? 'btn btn-secondary btn-full'
                      : 'btn btn-primary btn-full'
                  }
                  onClick={() => setSelectedPlanId(plan.id)}
                >
                  {isSelected
                    ? 'Checkout open above'
                    : isCurrent
                      ? `Renew ${plan.name}`
                      : `Choose ${plan.name}`}
                </button>
              ) : (
                <div className="field-hint" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <CheckIcon size={14} />
                  Included free for everyone — invite friends to earn extra trial days.
                </div>
              )}
            </article>
          );
        })}
      </section>

      <section className="card form-stack" aria-label="Enabled payment methods">
        <h2 className="card-title">Accepted payment methods</h2>
        {enabledMethods.length === 0 ? (
          <p className="page-subtitle" style={{ marginTop: 0 }}>
            No payment methods are currently enabled.
          </p>
        ) : (
          <div className="chip-row">
            {enabledMethods.map((method) => (
              <span key={method.id} className="chip chip-highlight">
                {method.displayName || method.name}
              </span>
            ))}
          </div>
        )}
        <div className="alert alert-info">
          Only admin-enabled payment methods appear here. Manual wallet
          transfers are verified by the admin to activate your plan.
        </div>
      </section>
    </>
  );
}
