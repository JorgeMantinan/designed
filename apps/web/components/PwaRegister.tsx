'use client';

import { useEffect } from 'react';

/**
 * Registra el service worker de la PWA (`/sw.js`, alcance `/`).
 *
 * El registro es el mismo en todos los entornos; el propio worker decide el
 * comportamiento (en local es passthrough, en producción cachea assets con
 * hash y ofrece las páginas visitadas offline). Los fallos de registro se
 * ignoran: nunca deben romper la app.
 */
export function PwaRegister() {
  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;

    const register = (): void => {
      navigator.serviceWorker.register('/sw.js').catch(() => undefined);
    };

    if (document.readyState === 'complete') {
      register();
    } else {
      window.addEventListener('load', register, { once: true });
      return () => window.removeEventListener('load', register);
    }
  }, []);

  return null;
}
