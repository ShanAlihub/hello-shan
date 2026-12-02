import { useNavigate } from 'react-router-dom';
import {
  setSetupProgress,
  skipSetupGuide,
  type AppSettings,
} from '../lib/store';
import {
  CheckIcon,
  GiftIcon,
  GlobeIcon,
  MicIcon,
  SparkleIcon,
  VolumeIcon,
  XIcon,
} from './Icons';

interface SetupGuideProps {
  settings: AppSettings;
  onTryVoice: () => void;
}

export function SetupGuide({ settings, onTryVoice }: SetupGuideProps) {
  const navigate = useNavigate();

  if (settings.setupDone) {
    return null;
  }

  const currentStep = Math.max(0, Math.min(5, settings.setupStep || 0));
  const progressPct = Math.round((currentStep / 5) * 100);

  const steps = [
    {
      number: 1,
      title: 'Set your wake name',
      hint: `Now: "${settings.wakeName}"`,
      icon: <SparkleIcon size={17} />,
      onClick: () => {
        setSetupProgress(1, false);
        navigate('/settings');
      },
    },
    {
      number: 2,
      title: 'Pick your language',
      hint: `Now: ${settings.language}`,
      icon: <GlobeIcon size={17} />,
      onClick: () => {
        setSetupProgress(2, false);
        navigate('/settings');
      },
    },
    {
      number: 3,
      title: 'Pick your voice',
      hint: `Now: ${settings.voice === 'female' ? 'Female' : 'Male'}`,
      icon: <VolumeIcon size={17} />,
      onClick: () => {
        setSetupProgress(3, false);
        navigate('/settings');
      },
    },
    {
      number: 4,
      title: 'Try your first voice task',
      hint: 'Tap mic & say a command',
      icon: <MicIcon size={17} />,
      onClick: () => {
        setSetupProgress(4, false);
        onTryVoice();
      },
    },
    {
      number: 5,
      title: 'Invite your friends',
      hint: 'Share & earn bonus days',
      icon: <GiftIcon size={17} />,
      onClick: () => {
        setSetupProgress(5, true);
        navigate('/loop');
      },
    },
  ];

  return (
    <section className="card setup-guide-card" aria-label="Quick setup guide">
      <div className="page-header" style={{ marginBottom: 10 }}>
        <div>
          <h2 className="card-title" style={{ margin: 0 }}>
            Get started ({currentStep}/5)
          </h2>
          <p className="field-hint" style={{ margin: '2px 0 0' }}>
            5 quick steps to make Hello Shan yours
          </p>
        </div>
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={() => skipSetupGuide()}
        >
          <XIcon size={14} />
          Skip
        </button>
      </div>

      <div className="progress-track" style={{ marginBottom: 12 }}>
        <div
          className="progress-fill"
          style={{ width: `${progressPct}%` }}
        />
      </div>

      <div className="setup-step-list">
        {steps.map((step) => {
          const isDone = currentStep >= step.number;
          const isNext = currentStep + 1 === step.number;
          return (
            <button
              key={step.number}
              type="button"
              className={
                isDone
                  ? 'setup-step-btn done'
                  : isNext
                    ? 'setup-step-btn next'
                    : 'setup-step-btn'
              }
              onClick={step.onClick}
            >
              <span className="setup-step-icon">
                {isDone ? <CheckIcon size={16} /> : step.icon}
              </span>
              <span className="setup-step-text">
                <span className="setup-step-title">
                  {step.number}. {step.title}
                </span>
                <span className="field-hint">{step.hint}</span>
              </span>
              <span className="badge badge-muted">
                {isDone ? 'Done' : isNext ? 'Next' : 'Go'}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
