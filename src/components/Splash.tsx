import { useEffect } from 'react';
import { MicIcon } from './Icons';
import { Logo } from './Logo';

interface SplashProps {
  onStart: () => void;
}

/** Full-screen colourful hero splash shown once per browser session. */
export function Splash({ onStart }: SplashProps) {
  useEffect(() => {
    const timer = window.setTimeout(() => {
      onStart();
    }, 3000);

    return () => {
      window.clearTimeout(timer);
    };
  }, [onStart]);

  return (
    <section
      className="splash-screen"
      aria-label="Welcome to Hello Shan"
    >
      <div className="splash-card">
        <div className="splash-logo-wrap">
          <span className="splash-ring" aria-hidden="true" />
          <span className="splash-ring splash-ring-delay" aria-hidden="true" />
          <Logo size="large" />
        </div>

        <div className="splash-copy">
          <h1 className="splash-title">Hello Shan</h1>
          <p className="splash-tagline">
            Your voice assistant — just talk, and it does the work.
          </p>
          <p className="splash-urdu">Bolo, aur kaam ho jaye.</p>
        </div>

        <button
          type="button"
          className="btn btn-primary splash-start-btn"
          onClick={onStart}
        >
          <MicIcon size={22} />
          <span>Start</span>
        </button>
      </div>
    </section>
  );
}
