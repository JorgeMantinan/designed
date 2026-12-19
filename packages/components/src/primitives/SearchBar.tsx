import { cx } from '../cx';

import s from './SearchBar.module.scss';

export interface SearchBarProps {
  id?: string;
  placeholder?: string;
  buttonText?: string;
  action?: string;
  className?: string;
}

/**
 * Search form that really works with ZERO JavaScript: a plain `GET`
 * submit to `action` with `?q=…` — any server or static search index
 * can consume it. The landmark `role="search"` + a visible label keep
 * it accessible.
 */
export function SearchBar({
  id,
  placeholder = 'Buscar…',
  buttonText = 'Buscar',
  action = '/',
  className,
}: SearchBarProps) {
  const inputId = id ? `${id}-q` : 'dsg-search-q';

  return (
    <form className={cx(s.form, className)} role="search" method="get" action={action}>
      <label className={s.label} htmlFor={inputId}>
        {placeholder}
      </label>
      <span className={s.row}>
        <input id={inputId} className={s.input} type="search" name="q" placeholder={placeholder} />
        <button className={s.button} type="submit">
          {buttonText}
        </button>
      </span>
    </form>
  );
}
