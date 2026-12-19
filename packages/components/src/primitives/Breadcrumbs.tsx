import { cx } from '../cx';

import s from './Breadcrumbs.module.scss';

export interface BreadcrumbItem {
  label: string;
  href: string;
}

export interface BreadcrumbsProps {
  id?: string;
  items: BreadcrumbItem[];
  className?: string;
}

/**
 * Semantic breadcrumb (`nav` > `ol`): every item links home until the
 * LAST one, which is the current page and carries `aria-current="page"`.
 */
export function Breadcrumbs({ id, items, className }: BreadcrumbsProps) {
  return (
    <nav id={id} className={cx(s.crumbs, className)} aria-label="Miga de pan">
      <ol className={s.list}>
        {items.map((item, index) => {
          const current = index === items.length - 1;
          return (
            <li key={`${item.label}-${index}`} className={s.item}>
              {current ? (
                <span className={s.current} aria-current="page">
                  {item.label}
                </span>
              ) : (
                <a className={s.link} href={item.href}>
                  {item.label}
                </a>
              )}
              {!current && (
                <span className={s.sep} aria-hidden="true">
                  ›
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
