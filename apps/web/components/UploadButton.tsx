'use client';

import { useRef, useState } from 'react';

import s from './builder.module.scss';

export interface UploadButtonProps {
  /** Recibe la URL pública del archivo subido (`/uploads/…`). */
  onUploaded: (url: string) => void;
  label?: string;
}

/**
 * Botón "⬆ Subir imagen" con input de archivo oculto: sube a `/api/upload`
 * (MIME + firma mágica validados en el servidor) y entrega la URL para el
 * campo de imagen correspondiente.
 */
export function UploadButton({ onUploaded, label = '⬆ Subir imagen' }: UploadButtonProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const upload = async (file: File): Promise<void> => {
    setBusy(true);
    setError('');
    try {
      const form = new FormData();
      form.append('file', file);
      const response = await fetch('/api/upload', { method: 'POST', body: form });
      const data = (await response.json().catch(() => null)) as {
        url?: string;
        errors?: string[];
      };
      if (!response.ok || !data.url) {
        setError(data?.errors?.[0] ?? `Error HTTP ${response.status}`);
        return;
      }
      onUploaded(data.url);
    } catch {
      setError('Sin respuesta del servidor. Inténtalo de nuevo.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <span className={s.uploadRow}>
      <input
        ref={inputRef}
        type="file"
        accept="image/png,image/jpeg,image/gif,image/webp,image/avif"
        hidden
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) void upload(file);
          event.target.value = '';
        }}
      />
      <button
        type="button"
        className={s.uploadBtn}
        disabled={busy}
        onClick={() => inputRef.current?.click()}
      >
        {busy ? 'Subiendo…' : label}
      </button>
      {error && <small className={s.aiError}>{error}</small>}
    </span>
  );
}
