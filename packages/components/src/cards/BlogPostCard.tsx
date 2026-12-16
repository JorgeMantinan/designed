import { cx } from '../cx';

import s from './BlogPostCard.module.scss';

export interface BlogPostCardProps {
  id?: string;
  image: string;
  date: string;
  title: string;
  excerpt?: string;
  href?: string;
  className?: string;
}

/** Blog card: cover, date, title and excerpt linking to the article. */
export function BlogPostCard({
  id,
  image,
  date,
  title,
  excerpt,
  href,
  className,
}: BlogPostCardProps) {
  return (
    <article id={id} className={cx(s.card, className)}>
      <span className={s.media}>
        <img src={image} alt="" loading="lazy" />
      </span>
      <div className={s.body}>
        <time className={s.date}>{date}</time>
        <h3 className={s.title}>
          {href ? (
            <a href={href} className={s.titleLink}>
              {title}
            </a>
          ) : (
            title
          )}
        </h3>
        {excerpt && <p className={s.excerpt}>{excerpt}</p>}
      </div>
    </article>
  );
}
