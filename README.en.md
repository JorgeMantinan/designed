# designed

> 🇬🇧 English · 🇪🇸 [Español](README.md)

[![CI](https://github.com/JorgeMantinan/designed/actions/workflows/ci.yml/badge.svg)](https://github.com/JorgeMantinan/designed/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![pnpm](https://img.shields.io/badge/pnpm-11-orange.svg)](https://pnpm.io)
[![TypeScript](https://img.shields.io/badge/TypeScript-6-blue.svg)](https://www.typescriptlang.org)

> WordPress-style visual website builder **that exports real, modular React + TypeScript projects**.
> The user designs in the browser (templates, palettes, animations, shading) and downloads a ZIP
> with a professional project structure ready for `pnpm install && pnpm dev`.

## ✨ Vision

- **Template gallery** on entry, filtered by preferences (4×2, 1 column ×3 rows, top menu,
  expandable corner menu on hover...): **12 designs**, **8 multi-page site types**,
  **19 page templates** and **43 section templates**.
- **Complete properties panel**: buttons per section, columns, spacing, padding, radii, shadows,
  borders, gradients, breakpoints.
- **Animation catalog** with live preview (entrances —including the _typewriter_ headline—,
  magnetic and parallax hovers...) and **22 interactive backgrounds** (spotlight, cursor follower,
  constellation, matrix, blobs...).
- **5-color palettes** (115) with labels and **WCAG AA/AAA** contrast validation.
- **Image/carousel shading**: side, vertical, diagonal, radial, duotone.
- **Multi-page and i18n**: unlimited pages (rename, duplicate, reorder), menu with the active page
  highlighted and es/en content translation (optional AI).
- **4 export formats**: React + TypeScript (ZIP), **plain HTML with no JavaScript**, **Astro** and
  **Angular standalone** — all born from the same `design-spec.json`, with SCSS + CSS custom properties.
- **Installable PWA**: manifest + service worker (in production, hashed assets cached and visited
  pages as an offline fallback; locally, a pure passthrough so dev is never polluted).

## 🧠 Key concept: "a design is a data file"

Everything the user configures is serialized into a **`design-spec.json` validated with Zod**
(`packages/schema`). From that single source of truth come:

1. the **live preview** inside the builder,
2. the **exported project** (`packages/codegen`),
3. the **four exports**: React + TS (ZIP), plain HTML, Astro and Angular standalone.

> **Note:** "design tokens" = centralized design variables (colors, spacing, shadows...).
> It has nothing to do with AI. This project **includes no AI features whatsoever**.

## 🛠 Stack

| Layer    | Technology                                                                  |
| -------- | --------------------------------------------------------------------------- |
| Monorepo | pnpm workspaces + Turborepo                                                 |
| App      | Next.js 16 (App Router) + React 19                                          |
| Language | TypeScript (strict)                                                         |
| Styles   | SCSS + CSS custom properties                                                |
| Schema   | Zod                                                                         |
| Tests    | Vitest (414) + Playwright (4 specs /46 E2E with visual export verification) |
| Quality  | ESLint 10 (flat config) + Prettier + CommitLint                             |
| CI       | GitHub Actions (lint, typecheck, test, build, audit)                        |

## 📁 Structure

```
designed/
├── apps/web/               # Next.js: landing (SEO) + builder + API de export
├── packages/
│   ├── schema/             # DesignSpec (Zod): layout, tokens, animaciones, overlays
│   ├── tokens/             # Pipeline de design tokens → SCSS + CSS vars + TS
│   ├── palettes/           # Catálogo de paletas de 5 colores + validador WCAG
│   ├── animations/         # Catálogo de animaciones y fondos interactivos
│   ├── components/         # Primitivas headless (Button, Card, Header, Section...)
│   └── codegen/            # DesignSpec → exports (React+TS, plain HTML, Astro, Angular)
├── .github/workflows/      # CI
└── turbo.json · pnpm-workspace.yaml · tsconfig.base.json
```

## 🚀 Commands

```bash
pnpm install        # instalar dependencias
pnpm dev            # desarrollo (Turbo)
pnpm build          # build de producción
pnpm lint           # ESLint en todos los paquetes
pnpm typecheck      # tsc --noEmit en todos los paquetes
pnpm test           # Vitest en todos los paquetes
pnpm e2e            # Playwright (4 specs /46 tests in apps/web/e2e)
pnpm check          # format:check + lint + typecheck + test
pnpm format         # formatear todo con Prettier
```

> **Deployment:** nothing is configured yet: there's no `vercel.json`
> or `Dockerfile` in the repo.

## ☁ Designs on GitHub (optional)

Save and open your designs from the builder as **private GitHub
gists** — no own database, using official OAuth:

1. On GitHub: **Settings → Developer settings → OAuth Apps → New OAuth App**
   - _Authorization callback URL_: `http://localhost:3100/api/auth/callback`
     (in production, `<your-domain>/api/auth/callback`).
2. Add to `.env` (see `.env.example`):

   ```bash
   GITHUB_CLIENT_ID=...
   GITHUB_CLIENT_SECRET=...
   SESSION_SECRET=...   # ≥32 caracteres aleatorios (cifra la cookie)
   ```

3. Restart the dev server: **"🔗 Connect GitHub"** appears in the TopBar.
   The requested scope is just `gist` (read/write your designs): no access
   to repos, emails or personal data. The session lives in an **encrypted**
   httpOnly cookie (JWE) and the GitHub token is never stored in
   localStorage nor sent to the browser.

When not configured, the button is disabled with the guide in its tooltip and
the rest of the builder keeps working 100% locally.

## ⚙️ Environment variables

Copy `.env.example` to `.env` in `apps/web/`:

| Variable                   | Description                                                                                                     |
| -------------------------- | --------------------------------------------------------------------------------------------------------------- |
| `NEXT_PUBLIC_SITE_URL`     | Canonical URL of the site (sitemap, robots, JSON-LD, OpenGraph); `localhost:3000` locally                       |
| `GITHUB_CLIENT_ID`         | GitHub OAuth App Client ID (optional; to save designs as gists)                                                 |
| `GITHUB_CLIENT_SECRET`     | Corresponding OAuth client secret (optional)                                                                    |
| `SESSION_SECRET`           | Encrypts the session cookie (JWE); ≥32 random characters                                                        |
| `UPSTASH_REDIS_REST_URL`   | Upstash Redis REST URL (optional; rate limit shared across instances)                                           |
| `UPSTASH_REDIS_REST_TOKEN` | Corresponding REST token (optional; `KV_REST_URL`/`KV_REST_TOKEN` also work)                                    |
| `BLOB_READ_WRITE_TOKEN`    | Vercel Blob token for image uploads (Vercel injects it automatically; without it, local uses `public/uploads/`) |

## 🔌 API

Routes in `apps/web/app/api/` (all under `runtime = 'nodejs'`):

- **`POST /api/export`** — generates the project ZIP from the `design-spec.json`.
- **`POST /api/install`** — installs a shared template: downloads the JSON from a GitHub raw link (host allow-list, 512 KB cap) and validates it before returning it.
- **`GET /api/designs`** · **`GET/PUT/DELETE /api/designs/[id]`** — CRUD for saved designs (GitHub gists).
- **`POST /api/auth/login`** · **`GET /api/auth/callback`** · **`POST /api/auth/logout`** · **`GET /api/auth/status`** — GitHub OAuth session (encrypted httpOnly cookie).
- **`POST /api/upload`** — image upload for the builder's image fields (rate limit, MIME with magic signature, 5 MB max): **Vercel Blob** when a token is present (stable URL, free on Hobby) or `public/uploads/` locally.
- **`POST /api/translate`** — translation of builder texts (optional, with `TRANSLATE_API_KEY` on the server; responds 503 if it isn't configured).

## 🛣 Roadmap

- [x] **Phase 0** — Repo + monorepo + CI + Git hooks
- [x] **Phase 1** — `schema`: DesignSpec (the heart)
- [x] **Phase 2** — `tokens` + `palettes` (SCSS/CSS vars + WCAG)
- [x] **Phase 3** — `components`: primitives ★★★
- [x] **Phase 4** — `animations`: catalog + interactive backgrounds
- [x] **Phase 5** — Builder UI (gallery, panels, live preview)
- [x] **Phase 6** — `codegen` + ZIP export
- [x] **Phase 7** — SEO/LLMO + E2E tests (`llms.txt`, `sitemap`, `robots`, OpenGraph, axe)
- [x] **Phase 8** — Full security audit (7 findings fixed + header E2E)
- [x] **Post-MVP** — full catalog, designs on GitHub, es/en i18n, HTML/Astro/Angular exports
- [ ] **Deployment** — pending decision (no `vercel.json` or `Dockerfile` today)

## 🤝 Contributing

Read [CONTRIBUTING.md](CONTRIBUTING.md). Summary: conventional commits, `feat/*` branches + PRs,
`pnpm check` green before merging.

## 📄 License

[MIT](LICENSE) © 2026 Jorge Mantinán Montero
