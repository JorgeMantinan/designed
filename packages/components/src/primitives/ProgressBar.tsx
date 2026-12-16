import { cx } from '../cx';

import s from './ProgressBar.module.scss';

export interface ProgressBarProps {
  id?: string;
  label?: string;
  /** Percentage0-100. */
  value?: number;
  showValue?: boolean;
  tone?: 'primary' | 'success' | 'warning' | 'error';
  className?: string;
}

/** Percentage bar (skills, completion, storage) with an accessible value. */
export function ProgressBar({
  id,
  label,
  value = 65,
  showValue = true,
  tone = 'primary',
  className,
}: ProgressBarProps) {
  const clamped = Math.min(100, Math.max(0, value));
  return (
    <div id={id} className={cx(s.wrap, className)}>
      {(label || showValue) && (
        <div className={s.head}>
          {label && <span className={s.label}>{label}</span>}
          {showValue && <span className={s.value}>{clamped}%</span>}
        </div>
      )}
      <div
        className={cx(s.track, s[tone])}
        role="progressbar"
        aria-valuenow={clamped}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={label ?? 'Progreso'}
      >
        <div className={s.fill} style={{ width: `${clamped}%` }} />
      </div>
    </div>
  );
}
