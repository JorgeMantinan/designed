import { cx } from '../cx';

import s from './Avatar.module.scss';

export interface AvatarProps {
  id?: string;
  src: string;
  alt?: string;
  size?: 'sm' | 'md' | 'lg';
  name?: string;
  role?: string;
  className?: string;
}

/** Circular avatar with an optional name/role caption underneath. */
export function Avatar({ id, src, alt = '', size = 'md', name, role, className }: AvatarProps) {
  return (
    <div id={id} className={cx(s.wrap, className)}>
      <img className={cx(s.img, s[size])} src={src} alt={alt || name || ''} loading="lazy" />
      {name && <span className={s.name}>{name}</span>}
      {role && <span className={s.role}>{role}</span>}
    </div>
  );
}
