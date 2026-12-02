import { MicIcon } from './Icons';

export type LogoSize = 'small' | 'medium' | 'large';

interface LogoProps {
  size?: LogoSize;
  className?: string;
}

const SIZE_CONFIG: Record<LogoSize, { box: number; icon: number }> = {
  small: { box: 32, icon: 17 },
  medium: { box: 48, icon: 24 },
  large: { box: 112, icon: 54 },
};

/** Circular microphone logo mark used across navigation, headers, and splash screen. */
export function Logo({ size = 'medium', className = '' }: LogoProps) {
  const { box, icon } = SIZE_CONFIG[size];

  return (
    <span
      className={`brand-logo brand-logo-${size}${className ? ` ${className}` : ''}`}
      style={{
        width: box,
        height: box,
        borderRadius: '50%',
      }}
      aria-hidden="true"
    >
      <MicIcon size={icon} strokeWidth={2.3} />
    </span>
  );
}
