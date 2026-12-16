'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import { parseDesignSpec } from '@designed/schema';

import { getSavedGistId, setSavedGistId } from '../lib/savedDesign';
import { useBuilder } from '../lib/store';

import s from './builder.module.scss';

interface AuthStatus {
  user: { login: string; name: string; avatar: string } | null;
  configured: boolean;
}

interface DesignSummary {
  id: string;
  name: string;
  updatedAt: string;
}

/**
 * Diseños en la nube vía Gists de GitHub (OAuth con scope `gist`):
 * conectar la cuenta, guardar el diseño actual, abrir y borrar los
 * guardados. La sesión vive en una cookie httpOnly cifrada en servidor.
 */
export function GitHubDesigns() {
  const { state, dispatch } = useBuilder();
  const [status, setStatus] = useState<AuthStatus | null>(null);
  const [open, setOpen] = useState(false);
  const [designs, setDesigns] = useState<DesignSummary[]>([]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const wrapRef = useRef<HTMLDivElement>(null);

  // Estado de la sesión al montar + aviso de un OAuth fallido
  // (?aviso=github-… en la URL de vuelta: se lee dentro del callback async).
  useEffect(() => {
    void (async () => {
      try {
        const response = await fetch('/api/auth/status');
        setStatus((await response.json()) as AuthStatus);
      } catch {
        setStatus({ user: null, configured: false });
      }
      const aviso = new URLSearchParams(window.location.search).get('aviso');
      if (aviso?.startsWith('github-')) {
        setMessage(
          `La conexión con GitHub falló (${aviso.slice('github-'.length)}). Inténtalo otra vez.`,
        );
      }
    })();
  }, []);

  // Cerrar el panel al pulsar fuera.
  useEffect(() => {
    if (!open) return;
    const onDown = (event: MouseEvent): void => {
      if (!wrapRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [open]);

  const loadList = useCallback(async (): Promise<void> => {
    try {
      const response = await fetch('/api/designs');
      const data = (await response.json()) as { designs?: DesignSummary[]; errors?: string[] };
      if (response.ok) setDesigns(data.designs ?? []);
      else setMessage(data.errors?.[0] ?? 'No se pudo cargar la lista.');
    } catch {
      setMessage('Sin respuesta del servidor.');
    }
  }, []);

  const toggle = (): void => {
    const next = !open;
    setOpen(next);
    if (next && status?.user) {
      setMessage('');
      void loadList();
    }
  };

  const connect = (): void => {
    window.location.href = '/api/auth/login';
  };

  /** Guarda el diseño actual: actualiza su gist o crea uno nuevo. */
  const save = async (): Promise<void> => {
    if (!status?.user) return;
    setBusy(true);
    setMessage('');
    try {
      const existing = getSavedGistId();
      const response = await fetch(existing ? `/api/designs/${existing}` : '/api/designs', {
        method: existing ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(state.source),
      });
      const data = (await response.json()) as { id?: string; errors?: string[] };
      if (!response.ok) {
        setMessage(data.errors?.[0] ?? 'No se pudo guardar.');
        return;
      }
      if (!existing && data.id) setSavedGistId(data.id);
      setMessage('✓ Guardado en GitHub.');
      await loadList();
    } catch {
      setMessage('Sin respuesta del servidor.');
    } finally {
      setBusy(false);
    }
  };

  /** Carga un diseño del gist en el builder. */
  const openDesign = async (id: string): Promise<void> => {
    setBusy(true);
    setMessage('');
    try {
      const response = await fetch(`/api/designs/${id}`);
      const data = (await response.json()) as { spec?: unknown; errors?: string[] };
      if (!response.ok) {
        setMessage(data.errors?.[0] ?? 'No se pudo abrir el diseño.');
        return;
      }
      const parsed = parseDesignSpec(data.spec);
      if (!parsed.success) {
        setMessage('El diseño del gist no es un spec válido.');
        return;
      }
      dispatch({ type: 'load', spec: parsed.data });
      setSavedGistId(id);
      setOpen(false);
    } catch {
      setMessage('Sin respuesta del servidor.');
    } finally {
      setBusy(false);
    }
  };

  const remove = async (id: string): Promise<void> => {
    if (!window.confirm('¿Eliminar este diseño de GitHub?')) return;
    setBusy(true);
    setMessage('');
    try {
      const response = await fetch(`/api/designs/${id}`, { method: 'DELETE' });
      if (response.ok) {
        if (getSavedGistId() === id) setSavedGistId(null);
        await loadList();
      } else {
        const data = (await response.json()) as { errors?: string[] };
        setMessage(data.errors?.[0] ?? 'No se pudo eliminar.');
      }
    } finally {
      setBusy(false);
    }
  };

  const logout = async (): Promise<void> => {
    await fetch('/api/auth/logout', { method: 'POST' });
    setStatus((prev) => (prev ? { ...prev, user: null } : prev));
    setDesigns([]);
    setOpen(false);
  };

  // Cargando el estado: aún sin botón (evita parpadeos).
  if (!status) return null;

  if (!status.configured) {
    return (
      <button
        type="button"
        className={s.ghostButton}
        disabled
        title="GitHub sin configurar: añade GITHUB_CLIENT_ID, GITHUB_CLIENT_SECRET y SESSION_SECRET al .env (OAuth App con callback /api/auth/callback)."
      >
        ☁ GitHub
      </button>
    );
  }

  if (!status.user) {
    return (
      <button
        type="button"
        className={s.ghostButton}
        onClick={connect}
        title="Conectar tu cuenta de GitHub para guardar los diseños como gists privados"
      >
        🔗 Conectar GitHub
      </button>
    );
  }

  return (
    <div className={s.githubWrap} ref={wrapRef}>
      <button
        type="button"
        className={s.ghostButton}
        onClick={toggle}
        aria-expanded={open}
        title="Tus diseños guardados en GitHub"
      >
        ☁ {status.user.login}
      </button>

      {open && (
        <div className={s.githubPanel} role="dialog" aria-label="Mis diseños en GitHub">
          <div className={s.githubHead}>
            <strong>Mis diseños</strong>
            <button
              type="button"
              className={s.ghostButton}
              onClick={() => void logout()}
              title="Cerrar sesión de GitHub"
            >
              Salir
            </button>
          </div>

          <button
            type="button"
            className={s.primaryButton}
            onClick={() => void save()}
            disabled={busy}
          >
            {busy ? 'Trabajando…' : 'Guardar diseño actual'}
          </button>

          {message && <p className={s.hint}>{message}</p>}

          <ul className={s.githubList}>
            {designs.length === 0 && (
              <li className={s.hint}>Todavía no has guardado ningún diseño.</li>
            )}
            {designs.map((design) => (
              <li key={design.id}>
                <button
                  type="button"
                  className={s.githubItem}
                  onClick={() => void openDesign(design.id)}
                  disabled={busy}
                  title={new Date(design.updatedAt).toLocaleString()}
                >
                  {design.name}
                </button>
                <button
                  type="button"
                  className={s.treeMiniDanger}
                  onClick={() => void remove(design.id)}
                  title="Eliminar de GitHub"
                  aria-label={`Eliminar ${design.name}`}
                  disabled={busy}
                >
                  ✕
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
