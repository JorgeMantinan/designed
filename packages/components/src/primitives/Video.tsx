import { cx } from '../cx';

import s from './Video.module.scss';

export interface VideoProps {
  id?: string;
  src: string;
  poster?: string;
  controls?: boolean;
  label?: string;
  className?: string;
}

/**
 * Native HTML5 video player: no JavaScript, no third-party embeds — the
 * exported site plays a self-hosted MP4/WebM with the browser controls.
 */
export function Video({ id, src, poster, controls = true, label, className }: VideoProps) {
  return (
    <figure id={id} className={cx(s.wrap, className)}>
      <video className={s.video} src={src} poster={poster} controls={controls} preload="metadata">
        Tu navegador no soporta vídeo HTML5.
      </video>
      {label && <figcaption className={s.caption}>{label}</figcaption>}
    </figure>
  );
}
