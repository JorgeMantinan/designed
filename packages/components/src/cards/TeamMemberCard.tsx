import type { SocialPlatform } from '@designed/schema';

import { cx } from '../cx';
import { Icon } from '../icons';

import s from './TeamMemberCard.module.scss';

export interface TeamMemberCardProps {
  id?: string;
  avatar: string;
  name: string;
  role?: string;
  social?: { platform: SocialPlatform; href: string }[];
  className?: string;
}

/** Team member: avatar, name, role and up to4 social links. */
export function TeamMemberCard({
  id,
  avatar,
  name,
  role,
  social = [],
  className,
}: TeamMemberCardProps) {
  return (
    <article id={id} className={cx(s.card, className)}>
      <img className={s.avatar} src={avatar} alt={name} loading="lazy" />
      <h3 className={s.name}>{name}</h3>
      {role && <p className={s.role}>{role}</p>}
      {social.length > 0 && (
        <ul className={s.social}>
          {social.map((link) => (
            <li key={link.platform}>
              <a
                className={s.socialLink}
                href={link.href}
                aria-label={link.platform}
                rel="noopener noreferrer"
              >
                <Icon name={link.platform === 'x' ? 'x_social' : link.platform} size={16} />
              </a>
            </li>
          ))}
        </ul>
      )}
    </article>
  );
}
