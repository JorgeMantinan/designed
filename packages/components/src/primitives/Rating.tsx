import { cx } from '../cx';

import s from './Rating.module.scss';

export interface RatingProps {
  id?: string;
  /** Stars0-5 (rounded to whole stars). */
  value?: number;
  /** Extra text next to the stars ("120 reseñas"). */
  label?: string;
  className?: string;
}

/** Star rating with an accessible "N de5 estrellas" label. */
export function Rating({ id, value = 5, label, className }: RatingProps) {
  const stars = Math.round(Math.min(5, Math.max(0, value)));
  return (
    <div id={id} className={cx(s.wrap, className)}>
      <span className={s.stars} role="img" aria-label={`${stars} de 5 estrellas`}>
        {'★'.repeat(stars)}
        {'☆'.repeat(5 - stars)}
      </span>
      {label && <span className={s.label}>{label}</span>}
    </div>
  );
}
