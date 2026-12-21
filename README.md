# designed

> 🇬🇧 [English](README.en.md) · 🇪🇸 Español

[![CI](https://github.com/JorgeMantinan/designed/actions/workflows/ci.yml/badge.svg)](https://github.com/JorgeMantinan/designed/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![pnpm](https://img.shields.io/badge/pnpm-11-orange.svg)](https://pnpm.io)
[![TypeScript](https://img.shields.io/badge/TypeScript-6-blue.svg)](https://www.typescriptlang.org)

> Constructor visual de webs estilo WordPress **que exporta proyectos React + TypeScript reales y modulares**.
> El usuario diseña en el navegador (plantillas, paletas, animaciones, sombreados) y descarga un ZIP
> con una estructura de proyecto profesional lista para `pnpm install && pnpm dev`.

## ✨ Visión

- **Galería de plantillas** al entrar, filtradas por preferencias (4×2, 1 columna ×3 filas, menú superior,
  menú esquinado ampliable con hover...): **12 diseños**, **8 tipos de sitio** multi-página,
  **19 plantillas de página** y **43 de sección**.
- **Panel de propiedades completo**: botones por sección, columnas, spacing, padding, radios, sombras,
  bordes, gradientes, breakpoints.
- **Catálogo de animaciones** con preview en vivo (entradas —incluido el titular _typewriter_—, hovers
  magnéticos y parallax...) y **22 fondos interactivos** (spotlight, seguidor de cursor, constelación,
  matrix, blobs...).
- **Paletas de 5 colores** (115) con etiquetas y validación de contraste **WCAG AA/AAA**.
- **Sombreados de imágenes/carousel**: lateral, vertical, diagonal, radial, duotone.
- **Multi-página e i18n**: páginas ilimitadas (renombrar, duplicar, mover), menú con la página activa
  resaltada y traducción de contenidos es/en (IA opcional).
- **Export en4 formatos**: React + TypeScript (ZIP), **HTML plano sin JavaScript**, **Astro** y
  **Angular standalone** — todos nacen del mismo `design-spec.json`, con SCSS + CSS custom properties.
- **PWA instalable**: manifest + service worker (en producción, assets con hash en caché y
  páginas visitadas como respaldo offline; en local, passthrough puro para no enturbiar el dev).

## 🧠 Concepto clave: "el diseño es un archivo de datos"

Todo lo que el usuario configura se serializa en un **`design-spec.json` validado con Zod**
(`packages/schema`). De esa única fuente de verdad salen:

1. el **preview en vivo** dentro del builder,
2. el **proyecto exportado** (`packages/codegen`),
3. los **cuatro exports**: React + TS (ZIP), HTML plano, Astro y Angular standalone.

> **Nota:** "design tokens" = variables de diseño centralizadas (colores, espaciados, sombras...).
> No tiene relación con IA. Este proyecto **no incluye ninguna función de IA**.

## 🛠 Stack

| Capa     | Tecnología                                                                     |
| -------- | ------------------------------------------------------------------------------ |
| Monorepo | pnpm workspaces + Turborepo                                                    |
| App      | Next.js 16 (App Router) + React 19                                             |
| Lenguaje | TypeScript (estricto)                                                          |
| Estilos  | SCSS + CSS custom properties                                                   |
| Schema   | Zod                                                                            |
| Tests    | Vitest (414) + Playwright (4 specs /46 E2E con verificación visual del export) |
| Calidad  | ESLint 10 (flat config) + Prettier + CommitLint                                |
| CI       | GitHub Actions (lint, typecheck, test, build, audit)                           |

## 📁 Estructura

```
designed/
├── apps/web/               # Next.js: landing (SEO) + builder + API de export
├── packages/
│   ├── schema/             # DesignSpec (Zod): layout, tokens, animaciones, overlays
│   ├── tokens/             # Pipeline de design tokens → SCSS + CSS vars + TS
│   ├── palettes/           # Catálogo de paletas de 5 colores + validador WCAG
│   ├── animations/         # Catálogo de animaciones y fondos interactivos
│   ├── components/         # Primitivas headless (Button, Card, Header, Section...)
│   └── codegen/            # DesignSpec → exports (React+TS, HTML plano, Astro, Angular)
├── .github/workflows/      # CI
└── turbo.json · pnpm-workspace.yaml · tsconfig.base.json
```

## 🚀 Comandos

```bash
pnpm install        # instalar dependencias
pnpm dev            # desarrollo (Turbo)
pnpm build          # build de producción
pnpm lint           # ESLint en todos los paquetes
pnpm typecheck      # tsc --noEmit en todos los paquetes
pnpm test           # Vitest en todos los paquetes
pnpm e2e            # Playwright (4 specs /46 tests en apps/web/e2e)
pnpm check          # format:check + lint + typecheck + test
pnpm format         # formatear todo con Prettier
```

> **Despliegue:** aún no hay nada configurado: no existe `vercel.json`
> ni `Dockerfile` en el repo.

## ☁ Diseños en GitHub (opcional)

Guarda y abre tus diseños desde el builder como **gists privados de
GitHub** — sin base de datos propia, con el OAuth oficial:

1. En GitHub: **Settings → Developer settings → OAuth Apps → New OAuth App**
   - _Authorization callback URL_: `http://localhost:3100/api/auth/callback`
     (en producción, `<tu-dominio>/api/auth/callback`).
2. Añade al `.env` (ver `.env.example`):

   ```bash
   GITHUB_CLIENT_ID=...
   GITHUB_CLIENT_SECRET=...
   SESSION_SECRET=...   # ≥32 caracteres aleatorios (cifra la cookie)
   ```

3. Reinicia el dev server: en el TopBar aparece **"🔗 Conectar GitHub"**.
   El scope pedido es solo `gist` (leer/escribir tus diseños): sin acceso
   a repos, emails ni datos personales. La sesión vive en una cookie
   httpOnly **cifrada** (JWE) y el token de GitHub nunca se guarda en
   localStorage ni se envía al navegador.

Sin configurar, el botón queda deshabilitado con la guía en su tooltip y
el resto del builder sigue funcionando100% local.

## ⚙️ Variables de entorno

Copia `.env.example` a `.env` en `apps/web/`:

| Variable                   | Descripción                                                                                                           |
| -------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| `NEXT_PUBLIC_SITE_URL`     | URL canónica del sitio (sitemap, robots, JSON-LD, OpenGraph); `localhost:3000` en local                               |
| `GITHUB_CLIENT_ID`         | Client ID del OAuth App de GitHub (opcional; para guardar diseños en gists)                                           |
| `GITHUB_CLIENT_SECRET`     | Client secret correspondiente (opcional)                                                                              |
| `SESSION_SECRET`           | Cifra la cookie de sesión (JWE); ≥32 caracteres aleatorios                                                            |
| `UPSTASH_REDIS_REST_URL`   | URL REST de Upstash Redis (opcional; rate limit compartido entre instancias)                                          |
| `UPSTASH_REDIS_REST_TOKEN` | Token REST correspondiente (opcional; también acepta `KV_REST_URL`/`KV_REST_TOKEN`)                                   |
| `BLOB_READ_WRITE_TOKEN`    | Token de Vercel Blob para las subidas de imágenes (Vercel lo inyecta solo; sin él, en local se usa `public/uploads/`) |

## 🔌 API

Rutas en `apps/web/app/api/` (todas bajo `runtime = 'nodejs'`):

- **`POST /api/export`** — genera el ZIP del proyecto a partir del `design-spec.json`.
- **`POST /api/install`** — instala una plantilla compartida: descarga el JSON de un enlace raw de GitHub (lista blanca de hosts, tope de 512 KB) y lo valida antes de devolverlo.
- **`GET /api/designs`** · **`GET/PUT/DELETE /api/designs/[id]`** — CRUD de diseños guardados (gists de GitHub).
- **`POST /api/auth/login`** · **`GET /api/auth/callback`** · **`POST /api/auth/logout`** · **`GET /api/auth/status`** — sesión OAuth de GitHub (cookie httpOnly cifrada).
- **`POST /api/upload`** — subida de imágenes para los campos de imagen del builder (rate limit, MIME con firma mágica, 5 MB máx.): a **Vercel Blob** cuando hay token (URL estable, gratis en Hobby) o a `public/uploads/` en local.
- **`POST /api/translate`** — traducción de textos del builder (opcional, con `TRANSLATE_API_KEY` en servidor; responde 503 si no está configurada).

## 🛣 Roadmap

- [x] **Fase 0** — Repo + monorepo + CI + hooks de Git
- [x] **Fase 1** — `schema`: DesignSpec (el corazón)
- [x] **Fase 2** — `tokens` + `palettes` (SCSS/CSS vars + WCAG)
- [x] **Fase 3** — `components`: primitivas ★★★
- [x] **Fase 4** — `animations`: catálogo + fondos interactivos
- [x] **Fase 5** — Builder UI (galería, paneles, preview en vivo)
- [x] **Fase 6** — `codegen` + export ZIP
- [x] **Fase 7** — SEO/LLMO + tests E2E (`llms.txt`, `sitemap`, `robots`, OpenGraph, axe)
- [x] **Fase 8** — Security audit completo (7 hallazgos corregidos + E2E de headers)
- [x] **Post-MVP** — catálogo completo, diseños en GitHub, i18n es/en, exports HTML/Astro/Angular
- [ ] **Despliegue** — pendiente de decisión (hoy sin `vercel.json` ni `Dockerfile`)

## 🤝 Contribuir

Lee [CONTRIBUTING.md](CONTRIBUTING.md). Resumen: convencional commits, ramas `feat/*` + PRs,
`pnpm check` en verde antes de mergear.

## 📄 Licencia

[MIT](LICENSE) © 2026 Jorge Mantinán Montero
