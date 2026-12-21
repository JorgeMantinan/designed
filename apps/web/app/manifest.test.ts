import { describe, expect, it } from 'vitest';

import manifest from './manifest';

describe('manifest PWA', () => {
  it('describe una app instalable que abre el editor', () => {
    const data = manifest();

    expect(data.name).toContain('designed');
    expect(data.short_name).toBe('designed');
    expect(data.display).toBe('standalone');
    expect(data.start_url).toBe('/builder');
    expect(data.scope).toBe('/');
    expect(data.background_color).toBe('#0B0B10');
    expect(data.theme_color).toBe('#6C5CE7');
  });

  it('apunta a un icono SVG real con tipo y propósito', () => {
    const icons = manifest().icons ?? [];

    expect(icons).toHaveLength(1);
    expect(icons[0]).toMatchObject({
      src: '/icon.svg',
      type: 'image/svg+xml',
      purpose: 'any',
    });
  });
});
