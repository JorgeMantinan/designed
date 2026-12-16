import { cx } from '../cx';

import s from './Callout.module.scss';

export interface CalloutProps {
  id?: string;
  tone?: 'info' | 'success' | 'warning' | 'error';
  title?: string;
  text: string;
  className?: string;
}

const TONE_ICON: Record<string, string> = {
  info: '💡',
  success: '✓',
  warning: '⚠️',
  error: '✖',
};

/** Inline notice (info/success/warning/error) with an optional title. */
export function Callout({ id, tone = 'info', title, text, className }: CalloutProps) {
  return (
    <aside id={id} className={cx(s.callout, s[tone], className)}>
      <span className={s.icon} aria-hidden="true">
        {TONE_ICON[tone]}
      </span>
      <div className={s.body}>
        {title && <p className={s.title}>{title}</p>}
        <p className={s.text}>{text}</p>
      </div>
    </aside>
  );
}
