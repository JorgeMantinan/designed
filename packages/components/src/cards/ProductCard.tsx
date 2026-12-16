import type { ButtonInput } from '@designed/schema';

import { cx } from '../cx';

import { Button } from '../primitives/Button';

import s from './ProductCard.module.scss';

export interface ProductCardProps {
  id?: string;
  image: string;
  name: string;
  price: string;
  currency?: string;
  badge?: string;
  button?: ButtonInput;
  href?: string;
  className?: string;
}

/** Ecommerce card: photo, name, price, optional badge and buy button. */
export function ProductCard({
  id,
  image,
  name,
  price,
  currency = '€',
  badge,
  button,
  href,
  className,
}: ProductCardProps) {
  const title = href ? (
    <a className={s.name} href={href}>
      {name}
    </a>
  ) : (
    <h3 className={s.name}>{name}</h3>
  );

  return (
    <article id={id} className={cx(s.card, className)}>
      <span className={s.media}>
        <img src={image} alt={name} loading="lazy" />
        {badge && <span className={s.badge}>{badge}</span>}
      </span>
      <div className={s.body}>
        {title}
        <p className={s.price}>
          <span className={s.amount}>
            {currency}
            {price}
          </span>
        </p>
        {button && <Button {...button} />}
      </div>
    </article>
  );
}
