import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  CheckIcon,
  GoogleIcon,
  HomeIcon,
  LogInIcon,
  LogOutIcon,
} from '../components/Icons';
import { Logo } from '../components/Logo';
import {
  getCurrentUser,
  getSettings,
  getTrialStatus,
  loginUser,
  loginWithGoogle,
  logoutUser,
  startTrialAfterLogin,
  STORE_UPDATED_EVENT,
} from '../lib/store';

interface GoogleCredentialResponse {
  credential?: string;
}

interface GoogleIdentityApi {
  accounts?: {
    id?: {
      initialize: (cfg: {
        client_id: string;
        callback: (response: GoogleCredentialResponse) => void;
      }) => void;
      prompt: (cb?: (notification: { isNotDisplayed?: () => boolean; isSkippedMoment?: () => boolean }) => void) => void;
    };
  };
}

function getGoogleSetupMessage(language: string): string {
  const code = (language || '').trim().toLowerCase();
  if (code.startsWith('en')) {
    return "Google sign-in needs the owner's Google setup first — please use email and password for now.";
  }
  if (code.startsWith('pa')) {
    return 'Google ਸਾਈਨ-ਇਨ ਲਈ ਪਹਿਲਾਂ ਮਾਲਕ ਦਾ Google ਸੈੱਟਅੱਪ ਲੋੜੀਂਦਾ ਹੈ — ਫਿਲਹਾਲ ਈਮੇਲ ਅਤੇ ਪਾਸਵਰਡ ਵਰਤੋ।';
  }
  if (code.startsWith('hi')) {
    return 'Google साइन-इन के लिए पहले मालिक का Google सेटअप ज़रूरी है — अभी ईमेल और पासवर्ड का उपयोग करें।';
  }
  if (code.startsWith('ar')) {
    return 'يتطلب تسجيل الدخول عبر Google إعداد المالك أولاً — يرجى استخدام البريد الإلكتروني وكلمة المرور الآن.';
  }
  if (code.startsWith('fr')) {
    return "La connexion Google nécessite d'abord la configuration Google du propriétaire — utilisez l'e-mail et le mot de passe pour le moment.";
  }
  if (code.startsWith('es')) {
    return 'El inicio de sesión con Google requiere primero la configuración del propietario — usa correo y contraseña por ahora.';
  }
  return 'Google sign-in ke liye pehle owner ka Google setup zaroori hai — abhi email aur password se log in karein.';
}

function decodeJwtPayload(token: string): { email?: string; name?: string } | null {
  try {
    const parts = token.split('.');
    if (parts.length < 2) return null;
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
    const json = decodeURIComponent(
      atob(padded)
        .split('')
        .map((c) => `%${c.charCodeAt(0).toString(16).padStart(2, '0')}`)
        .join('')
    );
    return JSON.parse(json) as { email?: string; name?: string };
  } catch {
    return null;
  }
}

export function UserLogin() {
  const navigate = useNavigate();
  const [settings, setSettings] = useState(() => getSettings());
  const [trialStatus, setTrialStatus] = useState(() => getTrialStatus());
  const [currentUser, setCurrentUser] = useState(() => getCurrentUser());

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [googleNotice, setGoogleNotice] = useState<string | null>(null);
  const [googleLoading, setGoogleLoading] = useState(false);
  const navTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const sync = () => {
      setSettings(getSettings());
      setTrialStatus(getTrialStatus());
      setCurrentUser(getCurrentUser());
    };
    window.addEventListener(STORE_UPDATED_EVENT, sync);
    return () => {
      window.removeEventListener(STORE_UPDATED_EVENT, sync);
      if (navTimerRef.current !== null) {
        window.clearTimeout(navTimerRef.current);
      }
    };
  }, []);

  const finishLoginSuccess = (planId?: string) => {
    if (planId === 'lifetime') {
      setSuccessMsg('Lifetime free is active');
    } else {
      startTrialAfterLogin();
      setSuccessMsg('You have 14 days free');
    }
    setTrialStatus(getTrialStatus());
    setCurrentUser(getCurrentUser());
    navTimerRef.current = window.setTimeout(() => {
      navigate('/');
    }, 750);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    setGoogleNotice(null);

    const res = loginUser(email, password);
    if (!res.ok) {
      setError(res.error || 'Could not log in. Please check your details.');
      return;
    }

    setPassword('');
    finishLoginSuccess(res.planId);
  };

  const handleGoogleContinue = () => {
    setError(null);
    setSuccessMsg(null);
    setGoogleNotice(null);

    const clientId = (settings.googleClientId || '').trim();
    if (!clientId) {
      setGoogleNotice(getGoogleSetupMessage(settings.language));
      return;
    }

    const runGis = () => {
      const gis = (window as unknown as { google?: GoogleIdentityApi }).google;
      if (!gis?.accounts?.id) {
        setGoogleLoading(false);
        setError('Could not load Google Sign-In. Please use email and password.');
        return;
      }

      gis.accounts.id.initialize({
        client_id: clientId,
        callback: (response) => {
          setGoogleLoading(false);
          if (!response.credential) {
            setError('Google sign-in did not complete.');
            return;
          }
          const payload = decodeJwtPayload(response.credential);
          if (!payload?.email) {
            setError('Could not read your Google email.');
            return;
          }
          const res = loginWithGoogle(payload.email, payload.name);
          if (!res.ok) {
            setError(res.error || 'Could not sign in with Google.');
            return;
          }
          finishLoginSuccess(res.planId);
        },
      });

      gis.accounts.id.prompt((notification) => {
        if (notification.isNotDisplayed?.() || notification.isSkippedMoment?.()) {
          setGoogleLoading(false);
          setGoogleNotice(
            'Google sign-in prompt was closed or blocked by your browser. You can sign in with email and password below.'
          );
        }
      });
    };

    setGoogleLoading(true);
    const existing = (window as unknown as { google?: GoogleIdentityApi }).google;
    if (existing?.accounts?.id) {
      runGis();
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = runGis;
    script.onerror = () => {
      setGoogleLoading(false);
      setError('Could not reach Google Sign-In. Check your internet connection or Google Client ID.');
    };
    document.head.appendChild(script);
  };

  const handleLogout = () => {
    logoutUser();
    setSuccessMsg(null);
    setError(null);
    setGoogleNotice(null);
  };

  const googleConfigured = Boolean((settings.googleClientId || '').trim());

  return (
    <>
      <div className="page-header">
        <div>
          <h1 className="page-title">Log In</h1>
          <p className="page-subtitle">
            5 free tries, then log in for 14 free days
          </p>
        </div>
        <Logo size="medium" />
      </div>

      {trialStatus.state !== 'guest' && (
        <section className="card form-stack" aria-label="Current session">
          <div className="admin-row-head">
            <div>
              <strong>{currentUser.name}</strong>
              <div className="field-hint">{currentUser.email}</div>
            </div>
            {trialStatus.state === 'lifetime' ? (
              <span className="badge badge-emerald">Free for life</span>
            ) : trialStatus.state === 'trial' ? (
              <span className="badge badge-violet">
                {trialStatus.daysLeft} free days left
              </span>
            ) : trialStatus.state === 'expired' ? (
              <span className="badge badge-danger">Trial ended</span>
            ) : (
              <span className="badge badge-emerald">Paid plan</span>
            )}
          </div>
          <div className="input-row" style={{ flexWrap: 'wrap' }}>
            <Link to="/" className="btn btn-secondary btn-sm" style={{ flex: 1 }}>
              <HomeIcon size={14} />
              Back to Home
            </Link>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              style={{ flex: 1 }}
              onClick={handleLogout}
            >
              <LogOutIcon size={14} />
              Log out
            </button>
          </div>
        </section>
      )}

      <div className="alert alert-info">
        <strong>Free trial:</strong> Start with 5 free tries without logging in,
        then log in for 14 free days. After 14 days, pick a plan or share the
        app for 2 extra days per share, no limit set yet.
      </div>

      <form onSubmit={handleSubmit} className="card form-stack">
        <label className="field">
          <span className="field-label">Email</span>
          <input
            type="email"
            className="input"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            autoComplete="email"
            required
          />
        </label>

        <label className="field">
          <span className="field-label">Password</span>
          <input
            type="password"
            className="input"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="At least 6 characters"
            autoComplete="current-password"
            required
          />
        </label>

        {error && (
          <div className="alert alert-error" role="alert">
            {error}
          </div>
        )}

        {successMsg && (
          <div className="alert alert-success" role="status">
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <CheckIcon size={16} />
              <span>{successMsg}</span>
            </span>
          </div>
        )}

        <button type="submit" className="btn btn-primary btn-full">
          <LogInIcon size={16} />
          Log in with Email
        </button>

        <div className="login-divider">
          <span>or</span>
        </div>

        <button
          type="button"
          className="btn btn-secondary btn-full"
          onClick={handleGoogleContinue}
          disabled={googleLoading}
        >
          <GoogleIcon size={18} />
          <span>
            {googleLoading
              ? 'Opening Google...'
              : googleConfigured
                ? 'Continue with Google'
                : 'Continue with Google (needs owner setup)'}
          </span>
        </button>

        {!googleConfigured && (
          <div className="field-hint" style={{ textAlign: 'center' }}>
            Google sign-in is not set up by the owner yet.
          </div>
        )}

        {googleNotice && (
          <div className="alert alert-info" role="status">
            {googleNotice}
          </div>
        )}
      </form>
    </>
  );
}
