import { cx } from '../cx';

import s from './Steps.module.scss';

export interface StepsItem {
  title: string;
  text?: string;
}

export interface StepsProps {
  id?: string;
  items: StepsItem[];
  numbered?: boolean;
  className?: string;
}

/** Numbered process: wraps into columns on wide screens, stacks on mobile. */
export function Steps({ id, items, numbered = true, className }: StepsProps) {
  return (
    <ol id={id} className={cx(s.steps, className)}>
      {items.map((item, index) => (
        <li key={`${item.title}-${index}`} className={s.step}>
          {numbered && (
            <span className={s.num} aria-hidden="true">
              {index + 1}
            </span>
          )}
          <div className={s.body}>
            <h3 className={s.title}>{item.title}</h3>
            {item.text && <p className={s.text}>{item.text}</p>}
          </div>
        </li>
      ))}
    </ol>
  );
}
