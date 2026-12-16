import { cx } from '../cx';

import s from './FlipCard.module.scss';

export interface FlipCardProps {
  id?: string;
  frontTitle: string;
  frontIcon?: string;
  backText: string;
  backLabel?: string;
  className?: string;
}

/**
 * Card that flips on hover/focus (pure CSS3D): front with icon + title,
 * back with the description. Keyboard accessible via `tabIndex=0`.
 */
export function FlipCard({
  id,
  frontTitle,
  frontIcon,
  backText,
  backLabel,
  className,
}: FlipCardProps) {
  return (
    <article
      id={id}
      className={cx(s.flip, className)}
      tabIndex={0}
      aria-label={`${frontTitle}. Gira para ver la descripción.`}
    >
      <div className={s.inner}>
        <div className={cx(s.face, s.front)}>
          {frontIcon && (
            <span className={s.icon} aria-hidden="true">
              {frontIcon}
            </span>
          )}
          <h3 className={s.title}>{frontTitle}</h3>
          <span className={s.hint} aria-hidden="true">
            ⇄
          </span>
        </div>
        <div className={cx(s.face, s.back)}>
          {backLabel && <span className={s.backLabel}>{backLabel}</span>}
          <p className={s.backText}>{backText}</p>
        </div>
      </div>
    </article>
  );
}
