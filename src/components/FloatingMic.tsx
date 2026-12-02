import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import {
  getCurrentUser,
  getPaymentMethods,
  getPlans,
  getReminders,
  getSettings,
} from '../lib/store';
import { getVoiceEngine, type VoiceEngineSnapshot } from '../lib/voiceEngine';
import { MicIcon } from './Icons';

function getGreetingInLanguage(lang: string): string {
  switch (lang) {
    case 'ur-PK':
    case 'ur-PK-roman':
      return 'Assalam o Alaikum! Main sun raha hoon.';
    case 'ar-SA':
      return 'Marhaban! Ana astami.';
    case 'es-ES':
      return 'Hola! Estoy escuchando.';
    case 'fr-FR':
      return 'Bonjour! Je vous ecoute.';
    case 'de-DE':
      return 'Hallo! Ich hore zu.';
    case 'hi-IN':
      return 'Namaste! Main sun raha hoon.';
    case 'bn-BD':
      return 'Hello! Ami shunchi.';
    case 'ta-IN':
      return 'Vanakkam! Naan ketkiren.';
    case 'tr-TR':
      return 'Merhaba! Dinliyorum.';
    case 'id-ID':
      return 'Halo! Saya mendengarkan.';
    case 'sw-KE':
      return 'Hujambo! Ninasikiliza.';
    default:
      return 'Hello! I am listening.';
  }
}

function buildRouteAnnouncement(pathname: string): string {
  const settings = getSettings();
  const user = getCurrentUser();
  const reminders = getReminders();
  const activeReminders = reminders.filter((r) => !r.done);
  const plans = getPlans();
  const enabledMethods = getPaymentMethods().filter((m) => m.enabled);

  switch (pathname) {
    case '/':
      return `You are on the Home screen. Say ${settings.wakeName}, or tap an example phrase. You have ${activeReminders.length} active reminders.`;
    case '/dashboard':
      return `You are on the Dashboard. You have ${reminders.length} reminders today, and your streak is ${user.streakDays} days.`;
    case '/settings':
      return `You are on Settings. Language is ${settings.language}, wake name is ${settings.wakeName}, and slow mode is ${settings.slowMode ? 'on' : 'off'}.`;
    case '/pricing':
      return `You are on Pricing. ${plans.length} plans are available.`;
    case '/loop':
      return `You are on Invite and Earn. Your current streak is ${user.streakDays} days.`;
    case '/admin/login':
      return 'You are on Admin Login.';
    case '/admin':
      return `You are on the Admin Panel. ${enabledMethods.length} payment methods are active.`;
    default:
      return `You are on Hello Shan. ${activeReminders.length} reminders are active.`;
  }
}

export function FloatingMic() {
  const { pathname } = useLocation();
  const engine = getVoiceEngine();
  const [snap, setSnap] = useState<VoiceEngineSnapshot>(() =>
    engine.getSnapshot()
  );
  const [toast, setToast] = useState<string | null>(null);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return engine.subscribe((next) => {
      setSnap(next);
    });
  }, [engine]);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  const showToast = (message: string, duration = 4200) => {
    setToast(message);
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
    }
    timerRef.current = window.setTimeout(() => {
      setToast(null);
      timerRef.current = null;
    }, duration);
  };

  const handleClick = () => {
    if (engine.isListening()) {
      engine.stop();
      showToast('Stopped listening.', 2400);
      return;
    }

    const settings = getSettings();
    const greeting = getGreetingInLanguage(settings.language);
    const routeInfo = buildRouteAnnouncement(pathname);
    const message = settings.slowMode
      ? `${greeting} ${routeInfo}`
      : `${greeting} ${routeInfo}`;

    // Speak immediately inside user tap gesture
    void engine.speak(message);

    // Start the talk-to-talk loop
    const started = engine.start();
    if (started) {
      showToast(message, 4600);
    } else {
      showToast(
        `${message} (Mic speech recognition unavailable here — use text input on Home.)`,
        5000
      );
    }
  };

  const isActive = snap.status !== 'idle';
  const liveTranscript = snap.interimText
    ? `Listening: "${snap.interimText}"`
    : snap.holdingLine
      ? snap.holdingLine
      : snap.lastHeard && isActive
        ? `Heard: "${snap.lastHeard}"`
        : null;

  const visibleToast = liveTranscript ?? toast;

  return (
    <div className="floating-mic-anchor">
      {visibleToast && (
        <div className="floating-toast" role="status" aria-live="polite">
          {visibleToast}
        </div>
      )}
      <button
        type="button"
        className={
          isActive ? 'floating-mic-btn listening' : 'floating-mic-btn'
        }
        onClick={handleClick}
        aria-label={isActive ? 'Stop voice assistant' : 'Start voice assistant'}
        aria-pressed={isActive}
        title={isActive ? 'Tap to stop listening' : 'Tap to talk to Hello Shan'}
      >
        <MicIcon size={26} />
      </button>
    </div>
  );
}
