import type { DesignSpec } from '@designed/schema';

import type { ExportedFile } from './index';
import { slugify } from './static-files';

/**
 * Workspace extras: the exported project is not just the frontend — it ships
 * a layered backend scaffold (routers → controllers → services →
 * repositories) plus PROMPT.md, a ready-to-paste brief that tells an AI
 * assistant exactly where to implement the user's business logic.
 *
 * The backend is plain ESM JavaScript (no build step): `node` runs it on any
 * Node ≥ 22, and the AI never has to fight a toolchain to add features.
 */

/** Folder tree shown in PROMPT.md (mirrors the real generated layout). */
function architectureTree(slug: string): string {
  return `${slug}/
├── src/                     # FRONTEND (React + TS) — tu diseño, no lo toques
│   ├── App.tsx              # Elige la página según la ruta (/tienda)
│   ├── design.ts            # 👈 TODO tu contenido y estructura viven aquí
│   ├── components/          # Componentes reales (TSX + SCSS Modules)
│   ├── hooks/               # Motor de animación (useMotion)
│   ├── styles/              # tokens.scss (colores), global.scss, motion.scss
│   └── types/spec.ts        # Tipos del diseño
├── server/                  # BACKEND (Node + Express, JS ESM sin build)
│   ├── package.json         # Dependencias del API (express)
│   └── src/
│       ├── index.js         # Arranque + sirve dist/ en producción
│       ├── config/env.js    # Variables de entorno (PORT, DATABASE_URL…)
│       ├── routers/         # Rutas HTTP (/api/health, /api/contact)
│       ├── controllers/     # Entrada HTTP: parsea request, llama al service
│       ├── services/        # 👈 LÓGICA DE NEGOCIO (aquí trabaja la IA)
│       ├── repositories/    # Acceso a datos (hoy en memoria; luego tu BD)
│       ├── middleware/      # rateLimit.js (activo) + auth.js (Bearer API_KEY)
│       └── utils/errors.js  # Errores con código HTTP
├── scripts/dev.mjs          # \`pnpm dev:all\` arranca frontend + backend
├── PROMPT.md                # 👈 Este archivo: el prompt para tu IA
├── vite.config.ts           # Proxy /api → localhost:3001 en desarrollo
├── .env.example             # Plantilla de variables de entorno
└── package.json             # Workspaces: raíz (frontend) + server`;
}

/** The copy-paste prompt the user gives to their AI assistant. */
function promptBlock(): string {
  return `Actúa como desarrollador senior full-stack. Este workspace ya está montado:
frontend React + TypeScript en src/ y backend Node + Express en server/src con
la arquitectura routers → controllers → services → repositories.

MI NEGOCIO: [descríbeme en 3-4 frases qué vendo, a quién, precios y zona].
LO QUE NECESITO: [ejemplo: catálogo con stock, pedidos con envío, reservas de
cita con recordatorios, área de clientes…]

REGLAS:
1. Antes de implementar, pregúntame lo que necesites saber (base de datos,
   usuarios y contraseñas, pagos, correos transaccionales, despliegue). No
   asumes nada de mi negocio.
2. Escribe la lógica de negocio SOLO en server/src/services, el HTTP en
   server/src/controllers, las rutas en server/src/routers y el acceso a datos
   en server/src/repository[ies]. Si necesitas más carpetas dentro de server/,
   créalas sin mover las existentes.
3. NO toques el frontend (src/), no renombres carpetas ni cambies la
   arquitectura. No añadas frameworks ni dependencias sin preguntarme.
4. Sustituye el repositorio en memoria por [SQLite / PostgreSQL / MongoDB —
   lo que elijamos] leyendo la conexión SOLO de variables de entorno
   (server/src/config/env.js) y añadiendo un .env.local nunca subido a git.
5. Valida y sanitiza todas las entradas, devuelve códigos HTTP correctos
   (400, 401, 404, 409…) y nunca filtres stack traces ni datos sensibles.
6. Cuando termines, ejecuta \`pnpm dev:all\` y comprueba con curl:
   curl http://localhost:3001/api/health
   curl -X POST http://localhost:3001/api/contact -H "Content-Type: application/json" -d "{\\"name\\":\\"Ana\\",\\"email\\":\\"ana@ejemplo.com\\",\\"message\\":\\"Hola\\"}"
7. Explica al final, en español y sin jerga, qué has cambiado, qué has
   supuesto de mi negocio y qué decisiones siguen pendientes.`;
}

/** PROMPT.md: the generated brief (architecture + prompt + safety rules). */
export function promptMd(spec: DesignSpec): string {
  const slug = slugify(spec.meta.name);
  const pageRows = [
    '| `/` | Portada |',
    ...spec.pages.map((page) => `| \`${page.path}\` | ${page.name} |`),
  ].join('\n');

  return `# 🤖 Prompt para tu IA — lógica de negocio de «${spec.meta.name}»

Este archivo lo ha generado **designed** junto a tu workspace. Contiene todo lo
que le tienes que decir a una inteligencia artificial (Cursor, Claude, ChatGPT,
Copilot…) para que implemente la lógica de negocio de tu web **sin que tengas
que programar**.

1. Rellena los huecos del prompt de abajo (qué vendes, qué necesitas).
2. Copia el bloque entero y pégalo en tu IA.
3. Verifica el resultado con el checklist del final.

## 📁 Arquitectura del workspace

~~~
${architectureTree(slug)}
~~~

- **Frontend** (\`src/\`): React + TypeScript + Vite. Es tu diseño; la IA no lo toca.
- **Backend** (\`server/\`): Node + Express en JavaScript ESM (sin paso de
  build: \`node\` lo ejecuta tal cual). Capas en un solo sentido:
  \`routers\` → \`controllers\` → \`services\` → \`repositories\`.

## ▶️ Cómo se ejecuta

~~~bash
pnpm install        # también vale npm install
pnpm dev:all        # frontend (:5173) + backend (:3001) a la vez
pnpm build          # compila el frontend (tsc + vite)
pnpm start          # producción: el backend sirve dist/ en :3001
~~~

## 🌐 Páginas del sitio (frontend)

| Ruta | Página |
| --- | --- |
${pageRows}

El frontend sirve cada página en su ruta (\`/tienda\`) con su **propio
\`<title>\` y meta description** (más \`sitemap.xml\`): el backend solo
sirve los estáticos y la API.

## 🔌 Endpoints del backend

| Método | Ruta | Archivo | Estado |
| --- | --- | --- | --- |
| GET | \`/api/health\` | \`server/src/routers/health.js\` | ✅ funciona |
| POST | \`/api/contact\` | \`server/src/routers/contact.js\` | 🟡 guarda en memoria + rate-limit10/min: sustitúyelo por tu lógica |
| GET | \`/api/private\` | \`server/src/routers/private.js\` | 🔑 ejemplo protegido con \`Authorization: Bearer <API_KEY>\` |

El formulario de contacto del frontend ya envía \`POST /api/contact\`.

## 🗄️ Antes de empezar: elige tu base de datos

Pregunta al usuario (o pregúntate en voz alta si es un ejercicio) **qué motor
de datos** quiere antes de escribir nada de persistencia:

1. **SQLite** (cero instalación, ideal para empezar) — \`better-sqlite3\`.
2. **PostgreSQL** (producción de verdad) — \`pg\`.
3. **MongoDB** — \`mongodb\`.

Cuando elija: instala SOLO ese driver, crea \`server/src/db/\` con la conexión
(leerá \`DATABASE_URL\` de \`server/src/config/env.js\`), define el esquema y
migra \`repositories/\` para hablar con la BD **sin cambiar sus firmas**. Añade
también las variables que falten a \`.env.example\` (nunca a \`.env\`, que ya
está en \`.gitignore\`).

## ✨ El prompt — cópialo tal cual

~~~text
${promptBlock()}
~~~

## 🔒 Seguridad (la IA debe cumplirlo)

- Valida y sanitiza **toda** entrada del servidor antes de tocar datos.
- Secrets solo en \`.env\` (ya está en \`.gitignore\`); léelos en
  \`server/src/config/env.js\` y jamás los devuelvas al cliente.
- **Ya hay rate-limit** en \`POST /api/contact\` (\`middleware/rateLimit.js\`)
  y **auth Bearer** listo en \`middleware/auth.js\`: actívalo en cada endpoint
  de escritura antes de exponerlo; cambia \`API_KEY\` en \`.env\`.
- Sin stack traces ni \`NODE_ENV=production\` con errores detallados al cliente.

## ✅ Checklist antes de darlo por terminado

- [ ] \`pnpm dev:all\` arranca sin errores.
- [ ] \`curl http://localhost:3001/api/health\` responde \`{"status":"ok"}\`.
- [ ] El formulario de contacto guarda y lo ves en tus datos.
- [ ] \`curl -H "Authorization: Bearer TU_API_KEY" http://localhost:3001/api/private\`
      responde \`{"ok":true}\` (y \`401\` sin la cabecera).
- [ ] La IA **no** ha tocado \`src/\` ni renombrado carpetas.
- [ ] Tus secrets solo están en \`.env\` y no se han subido a git.
- [ ] Has probado el flujo principal de tu negocio de principio a fin.
`;
}

// ── Backend scaffold (plain ESM JavaScript, no build step) ───────────────────

function serverPackageJson(slug: string): string {
  return `${JSON.stringify(
    {
      name: `${slug}-api`,
      version: '0.1.0',
      private: true,
      type: 'module',
      description: 'Backend por capas (routers → controllers → services → repositories).',
      scripts: {
        dev: 'node --watch src/index.js',
        start: 'node src/index.js',
      },
      dependencies: {
        express: '^4.21.2',
      },
      engines: {
        node: '>=22',
      },
    },
    null,
    2,
  )}\n`;
}

const SERVER_INDEX = `import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import express from 'express';

import { env } from './config/env.js';
import { apiRouter } from './routers/index.js';

const app = express();
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

// Endurecimiento básico: sin huella del framework y con cabeceras duras
// para el frontend estático que se sirve más abajo.
app.disable('x-powered-by');
app.use((request, response, next) => {
  response.set({
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  });
  next();
});

app.use(express.json({ limit: '1mb' }));
app.use('/api', apiRouter);

// Producción: sirve el frontend construido (pnpm build). Las rutas
// inexistentes caen en la404.html (si existe) en lugar de la portada.
const dist = path.join(root, 'dist');
app.use(express.static(dist));
app.use((request, response, next) => {
  if (request.method !== 'GET' || request.path.startsWith('/api/')) return next();
  const notFound = path.join(dist, '404.html');
  const target = fs.existsSync(notFound) ? notFound : path.join(dist, 'index.html');
  response.sendFile(target, (error) => (error ? next() : undefined));
});

// Errores → JSON con su código HTTP (nunca stack traces al cliente).
// eslint-disable-next-line no-unused-vars
app.use((error, request, response, next) => {
  const status = Number.isInteger(error?.status) ? error.status : 500;
  if (status >= 500) console.error(error);
  response.status(status).json({
    error: status >= 500 && env.isProduction ? 'Error interno' : error.message ?? 'Error',
  });
});

app.listen(env.port, () => {
  console.log(\`✅ API escuchando en http://localhost:\${env.port}/api/health\`);
});
`;

const SERVER_ENV = `/** Variables de entorno (usa .env o el shell; ver .env.example). */
export const env = {
  port: Number(process.env.PORT ?? 3001),
  isProduction: process.env.NODE_ENV === 'production',
  /** Clave del endpoint protegido /api/private (Authorization: Bearer …). */
  apiKey: process.env.API_KEY ?? '',
  /** Añade tu cadena de conexión cuando la IA instale la base de datos. */
  databaseUrl: process.env.DATABASE_URL ?? '',
};
`;

const RATE_LIMIT = `/**
 * Rate limit en memoria por IP (ventana deslizante, sin dependencias).
 * Para producción con varios procesos/instancias, sustitúyelo por Redis o
 * por una tabla en tu base de datos manteniendo la MISMA interfaz.
 */
export function rateLimit({ windowMs = 60000, max = 10, message } = {}) {
  const hits = new Map();
  const text = message ?? 'Demasiadas peticiones. Inténtalo en unos segundos.';

  return (request, response, next) => {
    const now = Date.now();
    const ip = request.ip || 'desconocida';
    const stamps = (hits.get(ip) ?? []).filter((stamp) => now - stamp < windowMs);

    if (stamps.length >= max) {
      const retryAfter = Math.max(1, Math.ceil((windowMs - (now - stamps[0])) / 1000));
      response.set('Retry-After', String(retryAfter));
      return response.status(429).json({ error: text });
    }

    stamps.push(now);
    hits.set(ip, stamps);

    // Limpieza perezosa: borra ventanas caducadas cuando el mapa crece.
    if (hits.size > 1000) {
      for (const [key, values] of hits) {
        if (values.every((stamp) => now - stamp >= windowMs)) hits.delete(key);
      }
    }
    return next();
  };
}
`;

const AUTH_MIDDLEWARE = `import { env } from '../config/env.js';

/**
 * Protege un endpoint con Authorization: Bearer <API_KEY>.
 * Si API_KEY no está configurada responde503 (nunca deja todo abierto).
 * Ejemplo de uso: router.get('/', requireApiKey, controller.getDatos).
 */
export function requireApiKey(request, response, next) {
  if (!env.apiKey) {
    return response.status(503).json({
      error: 'API_KEY no configurada: añádela a .env (ver .env.example) y reinicia.',
    });
  }

  const header = request.get('authorization') || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
  if (token !== env.apiKey) {
    return response
      .status(401)
      .json({ error: 'Falta o no es válida la cabecera Authorization: Bearer <API_KEY>.' });
  }
  return next();
}
`;

const PRIVATE_ROUTER = `import { Router } from 'express';

import { requireApiKey } from '../middleware/auth.js';

export const privateRouter = Router();

/**
 * Ejemplo de endpoint PROTEGIDO: pide Authorization: Bearer <API_KEY>.
 * Úsalo como plantilla para tus rutas privadas (panel, pedidos, admin…).
 */
privateRouter.get('/', requireApiKey, (request, response) => {
  response.json({
    ok: true,
    message: 'Endpoint protegido funcionando. Añade aquí tu lógica de negocio.',
  });
});
`;

const SERVER_ROUTER_INDEX = `import { Router } from 'express';

import { contactRouter } from './contact.js';
import { healthRouter } from './health.js';
import { privateRouter } from './private.js';

/** Monta todos los endpoints bajo /api. */
export const apiRouter = Router();

apiRouter.use('/health', healthRouter);
apiRouter.use('/contact', contactRouter);
// Ejemplo de rutas protegidas con API_KEY (ver middleware/auth.js).
apiRouter.use('/private', privateRouter);
`;

const HEALTH_ROUTER = `import { Router } from 'express';

import { healthController } from '../controllers/healthController.js';

export const healthRouter = Router();

healthRouter.get('/', healthController.getHealth);
`;

const CONTACT_ROUTER = `import { Router } from 'express';

import { contactController } from '../controllers/contactController.js';
import { rateLimit } from '../middleware/rateLimit.js';

export const contactRouter = Router();

/**
 * Recibe el envío del formulario de contacto del frontend.
 * Rate limit:10 envíos por minuto por IP (ajusta en rateLimit({ max })).
 */
contactRouter.post('/', rateLimit({ windowMs: 60000, max: 10 }), contactController.create);
`;

const HEALTH_CONTROLLER = `import { uptime } from 'node:process';

export const healthController = {
  getHealth(request, response) {
    response.json({ status: 'ok', uptimeSeconds: Math.round(uptime()), time: new Date() });
  },
};
`;

const CONTACT_CONTROLLER = `import { contactService } from '../services/contactService.js';

/**
 * Capa HTTP del contacto: solo parsea la request, delega en el service y
 * formatea la respuesta. Aquí NO va lógica de negocio.
 */
export const contactController = {
  async create(request, response, next) {
    try {
      const entry = await contactService.submit(request.body ?? {});
      response.status(201).json({ ok: true, id: entry.id });
    } catch (error) {
      next(error);
    }
  },
};
`;

const CONTACT_SERVICE = `import { contactRepository } from '../repositories/contactRepository.js';
import { ValidationError } from '../utils/errors.js';

const EMAIL = /^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/;

/**
 * LÓGICA DE NEGOCIO del contacto. Hoy valida y guarda en memoria:
 * sustituye el repository por tu base de datos y añade aquí lo que tu
 * negocio necesite (notificaciones, CRM, clasificación…).
 */
export const contactService = {
  async submit(payload) {
    const name = String(payload.name ?? '').trim().slice(0, 80);
    const email = String(payload.email ?? '').trim().slice(0, 120);
    const message = String(payload.message ?? '').trim().slice(0, 2000);

    if (!name || !email || !message) {
      throw new ValidationError('Faltan campos: name, email y message son obligatorios.');
    }
    if (!EMAIL.test(email)) {
      throw new ValidationError('El email no tiene un formato válido.');
    }

    return contactRepository.save({ name, email, message, receivedAt: new Date() });
  },
};
`;

const CONTACT_REPOSITORY = `/**
 * Acceso a datos del contacto. HOY es una lista en memoria (se pierde al
 * reiniciar): cuando la IA instale la base de datos, sustituye estas
 * funciones por consultas reales manteniendo la MISMA interfaz
 * (save / findAll) para no tocar el service.
 */
const entries = [];
let sequence = 0;

export const contactRepository = {
  save(entry) {
    sequence += 1;
    const stored = { id: \`msg-\${sequence}\`, ...entry };
    entries.push(stored);
    console.log(\`📩 Contacto guardado en memoria: \${stored.id}\`);
    return stored;
  },

  findAll() {
    return [...entries];
  },
};
`;

const SERVER_ERRORS = `/** Error con código HTTP: los controllers lo propagan al middleware. */
export class ValidationError extends Error {
  constructor(message) {
    super(message);
    this.name = 'ValidationError';
    this.status = 400;
  }
}
`;

const DEV_SCRIPT = `import { spawn } from 'node:child_process';

/**
 * pnpm dev:all — arranca backend (node --watch) y frontend (vite) juntos.
 * Si uno muere, se apaga el otro para no dejar procesos huérfanos.
 */
const isWindows = process.platform === 'win32';
const children = [
  spawn('node', ['--watch', 'server/src/index.js'], { stdio: 'inherit', shell: isWindows }),
  spawn('npx', ['vite'], { stdio: 'inherit', shell: isWindows }),
];

console.log('\\n🚀 Workspace: frontend http://localhost:5173 · API http://localhost:3001/api/health\\n');

const shutdown = (code = 0) => {
  for (const child of children) {
    if (!child.killed) child.kill();
  }
  process.exit(code);
};

for (const child of children) {
  child.on('exit', (code) => shutdown(code ?? 0));
}
process.on('SIGINT', () => shutdown(0));
process.on('SIGTERM', () => shutdown(0));
`;

const ENV_EXAMPLE = `# Copia a .env y ajusta. NUNCA subas .env a git (ya está en .gitignore).
PORT=3001
NODE_ENV=development

# Clave del endpoint protegido /api/private (cámbiala por una larga y única).
API_KEY=cambia-esta-clave-por-una-segura

# Cuando la IA instale la base de datos:
DATABASE_URL=postgresql://usuario:contraseña@localhost:5432/mi_web
`;

/** Backend + prompt files of the exported workspace. */
export function workspaceFiles(spec: DesignSpec): ExportedFile[] {
  const slug = slugify(spec.meta.name);

  return [
    { path: 'PROMPT.md', content: promptMd(spec) },
    { path: '.env.example', content: ENV_EXAMPLE },
    { path: 'scripts/dev.mjs', content: DEV_SCRIPT },
    { path: 'server/package.json', content: serverPackageJson(slug) },
    { path: 'server/src/index.js', content: SERVER_INDEX },
    { path: 'server/src/config/env.js', content: SERVER_ENV },
    { path: 'server/src/routers/index.js', content: SERVER_ROUTER_INDEX },
    { path: 'server/src/routers/health.js', content: HEALTH_ROUTER },
    { path: 'server/src/routers/contact.js', content: CONTACT_ROUTER },
    { path: 'server/src/routers/private.js', content: PRIVATE_ROUTER },
    { path: 'server/src/controllers/healthController.js', content: HEALTH_CONTROLLER },
    { path: 'server/src/controllers/contactController.js', content: CONTACT_CONTROLLER },
    { path: 'server/src/services/contactService.js', content: CONTACT_SERVICE },
    { path: 'server/src/repositories/contactRepository.js', content: CONTACT_REPOSITORY },
    { path: 'server/src/middleware/rateLimit.js', content: RATE_LIMIT },
    { path: 'server/src/middleware/auth.js', content: AUTH_MIDDLEWARE },
    { path: 'server/src/utils/errors.js', content: SERVER_ERRORS },
  ];
}
