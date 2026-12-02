import { useState } from 'react';
import type { FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { ShieldIcon } from '../components/Icons';
import { Logo } from '../components/Logo';
import { loginAdmin, setAdminSessionActive } from '../lib/store';

export function AdminLogin() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setChecking(true);

    try {
      const ok = await loginAdmin(email, password);
      if (ok) {
        setAdminSessionActive(true);
        navigate('/admin', { replace: true });
      } else {
        setError('Wrong email or password');
      }
    } catch {
      setError('Unable to verify credentials in this browser.');
    } finally {
      setChecking(false);
    }
  };

  return (
    <>
      <div className="page-header">
        <div>
          <h1 className="page-title">Admin Login</h1>
          <p className="page-subtitle">Sign in to manage Hello Shan</p>
        </div>
        <Logo size="medium" />
      </div>

      <form onSubmit={handleSubmit} className="card form-stack">
        <label className="field">
          <span className="field-label">Admin email</span>
          <input
            type="email"
            className="input"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="admin@example.com"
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
            placeholder="Enter password"
            required
          />
        </label>

        {error && (
          <div className="alert alert-error" role="alert">
            {error}
          </div>
        )}

        <button
          type="submit"
          className="btn btn-primary btn-full"
          disabled={checking}
        >
          <ShieldIcon size={16} />
          {checking ? 'Checking...' : 'Sign In'}
        </button>
      </form>

      <p className="field-hint" style={{ textAlign: 'center', margin: 0 }}>
        Owner access only — enter your admin email and password.
      </p>
    </>
  );
}
