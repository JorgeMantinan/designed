'use client';

import { hoverAttribute, motionStyle } from '@designed/animations';
import type { FooterSpec } from '@designed/schema';

import { backgroundToStyle } from '../background-style';
import { cx } from '../cx';
import { Icon } from '../icons';
import { useDesignLang } from '../lang';

import s from './Footer.module.scss';

export interface FooterProps extends FooterSpec {
  className?: string;
}

/** Multi-column footer with optional newsletter form and social links. */
export function Footer({
  columns,
  brandText,
  social,
  newsletter,
  copyright,
  layout = 'classic',
  titleColor,
  linkColor,
  itemAnimation,
  background,
  columnsPerRow = 'auto',
  className,
}: FooterProps) {
  const hasTop = columns.length > 0 || Boolean(brandText) || newsletter;
  const linkHover = hoverAttribute({ hover: itemAnimation ?? undefined });
  const linkStyle = motionStyle({ hover: itemAnimation ?? undefined });
  // Textos de la newsletter según el idioma del sitio (meta.lang).
  const lang = useDesignLang();
  const newsLabel = lang === 'en' ? 'Get updates' : 'Recibe novedades';
  const newsPlaceholder = lang === 'en' ? 'you@email.com' : 'tu@email.com';
  const newsSubmit = lang === 'en' ? 'Subscribe' : 'Suscribirme';
  // 'auto' = flex clásico; un número fuerza filas de N columnas (grid).
  const rowsClass = columnsPerRow === 'auto' ? undefined : s[`rows${columnsPerRow}`];

  return (
    <footer
      className={cx(
        s.footer,
        layout === 'centered' && s.layoutCentered,
        layout === 'minimal' && s.layoutMinimal,
        className,
      )}
      style={backgroundToStyle(background)}
      data-node="footer"
    >
      <div className={s.inner}>
        {hasTop && (
          <div className={s.top}>
            {brandText && <p className={s.brandText}>{brandText}</p>}

            {columns.length > 0 && (
              <div className={cx(s.columns, rowsClass)}>
                {columns.map((column) => (
                  <nav
                    key={column.id}
                    className={cx(
                      s.column,
                      column.contentAlign === 'center' && s.columnCenter,
                      column.contentAlign === 'end' && s.columnEnd,
                    )}
                    aria-label={column.title}
                  >
                    <h3 className={s.columnTitle} style={{ color: titleColor || undefined }}>
                      {column.title}
                    </h3>
                    <ul className={s.linkList}>
                      {column.links.map((link) => (
                        <li key={link.label}>
                          <a
                            className={s.link}
                            href={link.href}
                            data-hover={linkHover ?? 'underline'}
                            style={{ color: linkColor || undefined, ...linkStyle }}
                          >
                            {link.label}
                          </a>
                        </li>
                      ))}
                    </ul>
                  </nav>
                ))}
              </div>
            )}

            {newsletter && (
              <form
                className={s.newsletter}
                onSubmit={(event) => {
                  event.preventDefault();
                }}
              >
                <label className={s.newsletterLabel} htmlFor="dsg-newsletter">
                  {newsLabel}
                </label>
                <div className={s.newsletterRow}>
                  <input
                    id="dsg-newsletter"
                    className={s.input}
                    type="email"
                    placeholder={newsPlaceholder}
                    required
                  />
                  <button className={s.submit} type="submit">
                    {newsSubmit}
                  </button>
                </div>
              </form>
            )}
          </div>
        )}

        <div className={s.bottom}>
          {social.length > 0 && (
            <ul className={s.social}>
              {social.map((link) => (
                <li key={link.platform}>
                  <a
                    className={s.socialLink}
                    href={link.href}
                    aria-label={link.platform}
                    data-hover={linkHover ?? 'scale'}
                    style={linkStyle}
                  >
                    <Icon name={link.platform === 'x' ? 'x_social' : link.platform} size={18} />
                  </a>
                </li>
              ))}
            </ul>
          )}
          {copyright && <p className={s.copyright}>{copyright}</p>}
        </div>
      </div>
    </footer>
  );
}
