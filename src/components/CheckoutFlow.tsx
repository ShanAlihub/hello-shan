import { useState } from 'react';
import type { FormEvent } from 'react';
import { CheckIcon, EditIcon, WalletIcon } from './Icons';
import {
  addPaymentVerification,
  getCurrentUser,
  type PaymentMethod,
  type Plan,
} from '../lib/store';

interface CheckoutFlowProps {
  plan: Plan;
  enabledMethods: PaymentMethod[];
  onClose: () => void;
}

export function CheckoutFlow({
  plan,
  enabledMethods,
  onClose,
}: CheckoutFlowProps) {
  const user = getCurrentUser();
  const [selectedMethodId, setSelectedMethodId] = useState<string>(
    enabledMethods[0]?.id ?? ''
  );

  // Manual transfer fields
  const [payerName, setPayerName] = useState(user.name);
  const [senderNumber, setSenderNumber] = useState('');
  const [transactionId, setTransactionId] = useState('');
  const [screenshotNote, setScreenshotNote] = useState('');

  // Card demo fields (never persisted in full)
  const [cardNumber, setCardNumber] = useState('');
  const [cardExpiry, setCardExpiry] = useState('');
  const [cardCvc, setCardCvc] = useState('');
  const [cardName, setCardName] = useState(user.name);

  const [error, setError] = useState<string | null>(null);
  const [submittedMsg, setSubmittedMsg] = useState<string | null>(null);

  const selectedMethod =
    enabledMethods.find((m) => m.id === selectedMethodId) ?? enabledMethods[0];

  const handleMethodChange = (methodId: string) => {
    setSelectedMethodId(methodId);
    setError(null);
    setSubmittedMsg(null);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (plan.purchasable === false || plan.id === 'lifetime') {
      setError('Lifetime Free is granted by the admin only and cannot be purchased.');
      return;
    }

    if (!selectedMethod) {
      setError('No payment method is currently enabled.');
      return;
    }

    if (selectedMethod.type === 'manual') {
      if (!payerName.trim() || !senderNumber.trim() || !transactionId.trim()) {
        setError('Please fill your name, sender number, and transaction ID.');
        return;
      }

      addPaymentVerification({
        method: selectedMethod.displayName || selectedMethod.name,
        methodId: selectedMethod.id,
        contact: senderNumber.trim(),
        amount: plan.pricePkr,
        payerName: payerName.trim(),
        senderNumber: senderNumber.trim(),
        transactionId: transactionId.trim(),
        screenshotNote: screenshotNote.trim(),
        planId: plan.id,
        planName: plan.name,
        paymentKind: 'manual',
        userEmail: user.email,
      });

      setSenderNumber('');
      setTransactionId('');
      setScreenshotNote('');
      setSubmittedMsg(
        'Submitted for manual verification — the admin will activate your plan.'
      );
      return;
    }

    // Card / enabled gateway demo form (no live gateway call, no full card storage)
    const digitsOnly = cardNumber.replace(/\D/g, '');
    if (
      !cardName.trim() ||
      digitsOnly.length < 12 ||
      !cardExpiry.trim() ||
      cardCvc.trim().length < 3
    ) {
      setError('Please enter valid demo card details (card number, expiry, CVC, and name).');
      return;
    }

    const last4 = digitsOnly.slice(-4);
    addPaymentVerification({
      method: `${selectedMethod.displayName || selectedMethod.name} (Card Demo)`,
      methodId: selectedMethod.id,
      contact: `Card •••• ${last4}`,
      amount: plan.pricePkr,
      payerName: cardName.trim(),
      senderNumber: `Card •••• ${last4}`,
      transactionId: `DEMO-CARD-${last4}-${Date.now().toString().slice(-4)}`,
      screenshotNote: `Demo card request (${cardExpiry.trim()}) — no real charge made`,
      planId: plan.id,
      planName: plan.name,
      paymentKind: 'card',
      cardLast4: last4,
      userEmail: user.email,
    });

    setCardNumber('');
    setCardExpiry('');
    setCardCvc('');
    setSubmittedMsg(
      'Submitted for manual verification — the admin will activate your plan. (Demo — no real charge is made.)'
    );
  };

  return (
    <section
      className="card form-stack checkout-card"
      aria-label="Plan checkout"
    >
      <div className="page-header">
        <div>
          <h2 className="card-title" style={{ marginBottom: 2 }}>
            <WalletIcon size={18} />
            Pay for {plan.name}
          </h2>
          <p className="field-hint" style={{ margin: 0 }}>
            PKR {plan.pricePkr}/{plan.interval}
            {plan.trialDays > 0 ? ` • ${plan.trialDays}-day free trial` : ''}
          </p>
        </div>
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={onClose}
        >
          <EditIcon size={14} />
          Change plan
        </button>
      </div>

      {enabledMethods.length === 0 ? (
        <div className="alert alert-error">
          No payment methods are enabled right now. Ask the admin to enable one
          in the Admin Panel.
        </div>
      ) : (
        <>
          <div className="field">
            <span className="field-label">1. Pick how to pay</span>
            <div className="chip-row">
              {enabledMethods.map((method) => (
                <button
                  key={method.id}
                  type="button"
                  className={
                    selectedMethod?.id === method.id
                      ? 'chip chip-btn chip-highlight'
                      : 'chip chip-btn'
                  }
                  onClick={() => handleMethodChange(method.id)}
                >
                  <WalletIcon size={14} />
                  {method.displayName || method.name}
                </button>
              ))}
            </div>
          </div>

          {selectedMethod && selectedMethod.type === 'manual' && (
            <form onSubmit={handleSubmit} className="form-stack">
              <div className="alert alert-info">
                <strong>Where to send payment</strong>
                <div style={{ marginTop: 4 }}>
                  {selectedMethod.accountHint ||
                    'JazzCash: 0300-1234567 • EasyPaisa: 0345-7654321 • NayaPay: 0312-9876543'}
                </div>
                <div style={{ marginTop: 4, fontSize: '0.8rem' }}>
                  {selectedMethod.instructions ||
                    `Send PKR ${plan.pricePkr} to any wallet above and submit your transaction ID below.`}
                </div>
              </div>

              <label className="field">
                <span className="field-label">Your name</span>
                <input
                  type="text"
                  className="input"
                  value={payerName}
                  onChange={(e) => setPayerName(e.target.value)}
                  placeholder="Ayesha Khan"
                  required
                />
              </label>

              <label className="field">
                <span className="field-label">Sender number</span>
                <input
                  type="text"
                  className="input"
                  value={senderNumber}
                  onChange={(e) => setSenderNumber(e.target.value)}
                  placeholder="0300-0000000"
                  required
                />
              </label>

              <label className="field">
                <span className="field-label">Transaction ID</span>
                <input
                  type="text"
                  className="input"
                  value={transactionId}
                  onChange={(e) => setTransactionId(e.target.value)}
                  placeholder="e.g. TID-9482710"
                  required
                />
              </label>

              <label className="field">
                <span className="field-label">Extra note (optional)</span>
                <input
                  type="text"
                  className="input"
                  value={screenshotNote}
                  onChange={(e) => setScreenshotNote(e.target.value)}
                  placeholder="e.g. Sent from JazzCash app at 5:12 PM"
                />
              </label>

              {error && (
                <div className="alert alert-error" role="alert">
                  {error}
                </div>
              )}

              {submittedMsg && (
                <div className="alert alert-success" role="status">
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    <CheckIcon size={16} />
                    {submittedMsg}
                  </span>
                </div>
              )}

              <button type="submit" className="btn btn-primary btn-full">
                <CheckIcon size={16} />
                Send Payment Proof (PKR {plan.pricePkr})
              </button>
            </form>
          )}

          {selectedMethod && selectedMethod.type !== 'manual' && (
            <form onSubmit={handleSubmit} className="form-stack">
              <div className="alert alert-info">
                <strong>{selectedMethod.displayName || selectedMethod.name}</strong>{' '}
                — Demo — no real charge is made. Request is queued for admin
                review.
              </div>

              <label className="field">
                <span className="field-label">Name on card</span>
                <input
                  type="text"
                  className="input"
                  value={cardName}
                  onChange={(e) => setCardName(e.target.value)}
                  placeholder="Ayesha Khan"
                  required
                />
              </label>

              <label className="field">
                <span className="field-label">Card number</span>
                <input
                  type="text"
                  className="input"
                  inputMode="numeric"
                  value={cardNumber}
                  onChange={(e) => setCardNumber(e.target.value)}
                  placeholder="4242 4242 4242 4242"
                  maxLength={19}
                  required
                />
              </label>

              <div className="input-row">
                <label className="field" style={{ flex: 1 }}>
                  <span className="field-label">Expiry (MM/YY)</span>
                  <input
                    type="text"
                    className="input"
                    value={cardExpiry}
                    onChange={(e) => setCardExpiry(e.target.value)}
                    placeholder="12/28"
                    maxLength={7}
                    required
                  />
                </label>

                <label className="field" style={{ flex: 1 }}>
                  <span className="field-label">CVC</span>
                  <input
                    type="password"
                    className="input"
                    inputMode="numeric"
                    value={cardCvc}
                    onChange={(e) => setCardCvc(e.target.value)}
                    placeholder="123"
                    maxLength={4}
                    required
                  />
                </label>
              </div>

              <p className="field-hint" style={{ margin: 0 }}>
                Demo — no real charge is made. Card numbers are not stored.
              </p>

              {error && (
                <div className="alert alert-error" role="alert">
                  {error}
                </div>
              )}

              {submittedMsg && (
                <div className="alert alert-success" role="status">
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    <CheckIcon size={16} />
                    {submittedMsg}
                  </span>
                </div>
              )}

              <button type="submit" className="btn btn-primary btn-full">
                <WalletIcon size={16} />
                Submit Demo Card (PKR {plan.pricePkr})
              </button>
            </form>
          )}
        </>
      )}
    </section>
  );
}
