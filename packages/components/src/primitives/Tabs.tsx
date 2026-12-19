import { cx } from '../cx';

import s from './Tabs.module.scss';

export interface TabsItem {
  label: string;
  title?: string;
  text: string;
}

export interface TabsProps {
  id: string;
  items: TabsItem[];
  className?: string;
}

/**
 * Content tabs with ZERO JavaScript: native radios drive the panels with
 * the CSS `:checked ~` sibling selector. The visually-hidden radios stay
 * focusable, so the arrow keys switch tabs natively (WCAG keyboard path).
 */
export function Tabs({ id, items, className }: TabsProps) {
  return (
    <div className={cx(s.tabs, className)}>
      {items.map((_, index) => (
        <input
          key={`${id}-input-${index}`}
          type="radio"
          name={`${id}-tabs`}
          id={`${id}-tab-${index}`}
          defaultChecked={index === 0}
          className={s.radio}
        />
      ))}

      <div className={s.tabList} role="presentation">
        {items.map((item, index) => (
          <label key={`${id}-label-${index}`} htmlFor={`${id}-tab-${index}`} className={s.label}>
            {item.label}
          </label>
        ))}
      </div>

      <div className={s.panels}>
        {items.map((item, index) => (
          <div key={`${id}-panel-${index}`} className={s.panel}>
            {item.title && <h3 className={s.panelTitle}>{item.title}</h3>}
            <p className={s.panelText}>{item.text}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
