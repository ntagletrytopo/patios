# Workspace

## Overview

pnpm workspace monorepo using TypeScript. Each package manages its own dependencies.

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **API framework**: Express 5
- **Database**: PostgreSQL + Drizzle ORM
- **Validation**: Zod (`zod/v4`), `drizzle-zod`
- **API codegen**: Orval (from OpenAPI spec)
- **Build**: esbuild (CJS bundle)

## Structure

```text
artifacts-monorepo/
├── artifacts/              # Deployable applications
│   └── api-server/         # Express API server
├── lib/                    # Shared libraries
│   ├── api-spec/           # OpenAPI spec + Orval codegen config
│   ├── api-client-react/   # Generated React Query hooks
│   ├── api-zod/            # Generated Zod schemas from OpenAPI
│   └── db/                 # Drizzle ORM schema + DB connection
├── scripts/                # Utility scripts (single workspace package)
│   └── src/                # Individual .ts scripts, run via `pnpm --filter @workspace/scripts run <script>`
├── pnpm-workspace.yaml     # pnpm workspace (artifacts/*, lib/*, lib/integrations/*, scripts)
├── tsconfig.base.json      # Shared TS options (composite, bundler resolution, es2022)
├── tsconfig.json           # Root TS project references
└── package.json            # Root package with hoisted devDeps
```

## TypeScript & Composite Projects

Every package extends `tsconfig.base.json` which sets `composite: true`. The root `tsconfig.json` lists all packages as project references. This means:

- **Always typecheck from the root** — run `pnpm run typecheck` (which runs `tsc --build --emitDeclarationOnly`). This builds the full dependency graph so that cross-package imports resolve correctly. Running `tsc` inside a single package will fail if its dependencies haven't been built yet.
- **`emitDeclarationOnly`** — we only emit `.d.ts` files during typecheck; actual JS bundling is handled by esbuild/tsx/vite...etc, not `tsc`.
- **Project references** — when package A depends on package B, A's `tsconfig.json` must list B in its `references` array. `tsc --build` uses this to determine build order and skip up-to-date packages.

## Root Scripts

- `pnpm run build` — runs `typecheck` first, then recursively runs `build` in all packages that define it
- `pnpm run typecheck` — runs `tsc --build --emitDeclarationOnly` using project references

## Packages

### `artifacts/api-server` (`@workspace/api-server`)

Express 5 API server. Routes live in `src/routes/` and use `@workspace/api-zod` for request and response validation and `@workspace/db` for persistence.

- Entry: `src/index.ts` — reads `PORT`, starts Express
- App setup: `src/app.ts` — mounts CORS, JSON/urlencoded parsing, routes at `/api`
- Routes: `src/routes/index.ts` mounts sub-routers; `src/routes/health.ts` exposes `GET /health` (full path: `/api/health`)
- Depends on: `@workspace/db`, `@workspace/api-zod`
- `pnpm --filter @workspace/api-server run dev` — run the dev server
- `pnpm --filter @workspace/api-server run build` — production esbuild bundle (`dist/index.cjs`)
- Build bundles an allowlist of deps (express, cors, pg, drizzle-orm, zod, etc.) and externalizes the rest

### `lib/db` (`@workspace/db`)

Database layer using Drizzle ORM with PostgreSQL. Exports a Drizzle client instance and schema models.

- `src/index.ts` — creates a `Pool` + Drizzle instance, exports schema
- `src/schema/index.ts` — barrel re-export of all models
- `src/schema/<modelname>.ts` — table definitions with `drizzle-zod` insert schemas (no models definitions exist right now)
- `drizzle.config.ts` — Drizzle Kit config (requires `DATABASE_URL`, automatically provided by Replit)
- Exports: `.` (pool, db, schema), `./schema` (schema only)

Production migrations are handled by Replit when publishing. In development, we just use `pnpm --filter @workspace/db run push`, and we fallback to `pnpm --filter @workspace/db run push-force`.

### `lib/api-spec` (`@workspace/api-spec`)

Owns the OpenAPI 3.1 spec (`openapi.yaml`) and the Orval config (`orval.config.ts`). Running codegen produces output into two sibling packages:

1. `lib/api-client-react/src/generated/` — React Query hooks + fetch client
2. `lib/api-zod/src/generated/` — Zod schemas

Run codegen: `pnpm --filter @workspace/api-spec run codegen`

### `lib/api-zod` (`@workspace/api-zod`)

Generated Zod schemas from the OpenAPI spec (e.g. `HealthCheckResponse`). Used by `api-server` for response validation.

### `lib/api-client-react` (`@workspace/api-client-react`)

Generated React Query hooks and fetch client from the OpenAPI spec (e.g. `useHealthCheck`, `healthCheck`).

### `artifacts/mobile` (`@workspace/mobile`)

Expo React Native app for field workers at Minera Los Pelambres — "Patios App". Cross-platform (iOS, Android, Web).

**Purpose**: Manage drilling yard operations (patios de perforación). Full workflow: create patios → assign tasks → complete checklists → upload photo evidence → submit for approval → close.

**Roles**: `admin` (full access, approve) | `ejecucion` (field execution worker — formerly `terreno`)

**Demo credentials**:
- Admin: `ntagle@pelambres.cl` / `admin123`
- Ejecución: `pedro@lospelambres.cl` / `terreno123`

**Workflow**:
1. Admin creates patio → tasks auto-created from `catalogo_actividades` table (25 activities)
2. Admin sets durations per task
3. Ejecución user opens patio → Iniciar → toggle Proceso/Detenido → Finalizar (requires photo evidence)
4. All tasks completed → patio auto-submits to "en_revision" + approval record created
5. Admin approves → patio becomes Finalizado

**Key directories**:
- `app/login.tsx` — login screen (token-based auth, AsyncStorage persistence, "Ejecución" demo button)
- `app/(tabs)/` — bottom tab navigation (admin: Inicio, Patios, Tareas, Revisión, Perfil | ejecucion: Inicio, Patios, Perfil)
- `app/patio/[id].tsx` — patio detail; `PatioDetailScreen` wrapper routes to `AdminPatioDetailScreen` or `EjecucionPatioView` based on role
- `app/patio/new.tsx` + `edit.tsx` — create/edit patio forms (admin)
- `app/task/[id].tsx` — task detail (start task, submit for review, evidence upload)
- `app/task/new.tsx` + `edit.tsx` — create/edit task forms (admin)
- `app/admin/users.tsx` — user management (admin)
- `components/` — StatusChip, ProgressBar, PatioCard, TaskCard, ActivityItem, ErrorBoundary
- `context/AuthContext.tsx` — auth state + token persistence
- `lib/api.ts` — typed API client; Task type has execution fields (fechaInicioReal, fechaFinReal, estadoEjecucion, comentarioEjecucion); tasksApi.startTask/setEstado/finishTask
- `constants/colors.ts` — theme palette (Navy #0F1A2E, Golden Yellow #EAAB20, Teal #00778B) + status chip configs

**API routes**:
- `POST /patios` — creates patio + auto-creates tasks from catalogo_actividades + checklist items
- `PATCH /tasks/:id` — supports execution fields; when status=completada and all tasks done → auto-submits patio to en_revision
- `GET /catalogo` — list catalog activities; `POST /catalogo` — add; `DELETE /catalogo/:id` — remove; `GET /catalogo/export` — xlsx; `POST /catalogo/import` — upload xlsx

**Packages**: expo-image-picker (camera/gallery evidence), expo-haptics, expo-blur, @tanstack/react-query, expo-router, xlsx, multer (server-side file upload for catalog import)

### `scripts` (`@workspace/scripts`)

Utility scripts package. Each script is a `.ts` file in `src/` with a corresponding npm script in `package.json`. Run scripts via `pnpm --filter @workspace/scripts run <script>`. Scripts can import any workspace package (e.g., `@workspace/db`) by adding it as a dependency in `scripts/package.json`.
