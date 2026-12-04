
import { useCountdown } from './useCountdown';
import type { TargetDate } from './useCountdown';

export interface CountdownProps {
  targetDate: TargetDate;
  label?: string;
  onComplete?: () => void;
}

export function Countdown(
  {
    targetDate,
    label = 'Offer ends in',
    onComplete,
  }: CountdownProps
) {
  const { days, hours, minutes, seconds, isExpired } = useCountdown(
    targetDate,
    onComplete
  );

  if (isExpired) {
    return (
      <div className="countdown countdown--expired">
        <span className="countdown__label">Offer has ended</span>
      </div>
    );
  }

  return (
    <div className="countdown">
      {label && <span className="countdown__label">{label}</span>}
      <div className="countdown__grid">
        <Unit value={days} label="d" />
        <Unit value={hours} label="h" />
        <Unit value={minutes} label="m" />
        <Unit value={seconds} label="s" />
      </div>
    </div>
  );
}

interface UnitProps {
  value: number;
  label: string;
}

function Unit({ value, label }: UnitProps) {
  return (
    <div className="countdown__unit">
      <span className="countdown__value">
        {String(value).padStart(2, '0')}
      </span>
      <span className="countdown__unit-label">{label}</span>
    </div>
  );
}
