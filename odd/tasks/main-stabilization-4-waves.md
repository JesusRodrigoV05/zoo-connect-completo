# Main Stabilization — 4 Waves

- Objective: 4-wave stabilization of Quality track `main` (from `5ad0ec9`).
- Branch: `fix/main-stabilization` | Delivery strategy: `ask-on-risk` (forecast ~1,600 authored changed lines across 4 waves).
- Test runners: `pytest` (external Python 3.12 venv `/tmp/zoo-test-venv`) + `bun run test:unit` (Vitest) + `bun run build` (Angular).

## Specs

- **S1** (Wave 1 — Backports, CI/Docker, Tests & `.pem` cleanup): User request verbatim: `"ya dale entonces ponlo las 4 olas a ver"`. Untrack `zooconnect-ssh.pem` and ignore `*.pem`/`*.key`; clean `alembic.ini`, `alembic/env.py`, `docker-compose.yml`, `requirements.txt`/`requirements-dev.txt`, `Dockerfile` (Python 3.12 multi-stage `build`/`runtime`/`test`), `.dockerignore`, cross-platform `Jenkinsfile`; deduplicate and fix backend/frontend test suites with green local runners; apply 4 selective non-security backports (`7ad4031`, `f21d857`, `a899070`, `ad6f341`).
- **S2** (Wave 2 — 13 BLOCKING runtime & security bugs): Fix scheduler `db.add(nueva_tarea)` and timezone-aware `today`; fix `animals.py` `role.name` and optional anonymous read (`get_optional_current_user`); fix `crud/dieta.py` `_validate_dieta_fks` for dict/model items; fix `completar_tarea_tratamiento` `habitat_id` mutual exclusion; make `create_vet.py` and `seeds.py` idempotent without password reset or phantom stock re-injection; protect `/admin` with `requiredRoles`, harden `authGuard` and `cuidadorGuard`; fix `unsavedChangesGuard` (`key: "confirm-dialog"` + public `inject`); fix `authInterceptor` per-injector state and non-deadlocking 401 refresh; split `environment.development.ts` and prevent SSR/duplicate `initializeAuth()`; replace deterministic password formula in `crear-usuario.ts` with `crypto.getRandomValues`; harden `server.ts` (`/api/weather` public HTTPS + validated/rate-limited, `/api/generate-quiz` bounded/rate-limited/no error leak) and `api/index.js` (no raw error reflection, `index.csr.html` fallback).
- **S3** (Wave 3 — HIGH contracts, forms, routing 404s & security): To be detailed by planner at Wave 2 checkpoint.
- **S4** (Wave 4 — MEDIUM/LOW performance, Kardex `--`, RxJS `catchError`, schema/code hygiene): To be detailed by planner at Wave 2 checkpoint.

## Tasks

- [x] T1 | S1 | inline | Infra, Docker, CI, .gitignore & untrack zooconnect-ssh.pem | done (27bc734)
- [x] T2 | S1 | inline | Clean & stabilize backend/frontend test suites + local test runners GREEN | done (4b261fc; pytest 25/25, vitest 25/25, ng build ok)
- [x] T3 | S1 | inline | Selective non-security backports (7ad4031, f21d857, a899070, ad6f341) + tests | done (8dc8a8e; pytest 28/28, vitest 28/28, ng build ok)
- [x] T4 | S2 | inline | Backend BLOCKING runtime & seed fixes + regression tests | done (9f7f801; pytest 34/34)
- [x] T5 | S2 | inline | Frontend BLOCKING guards, auth-interceptor, SSR init & crear-usuario + tests | done (4d2a7f9; vitest 35/35, ng build ok)
- [x] T6 | S2 | inline | SSR BFF (server.ts) & Vercel fallback (api/index.js) hardening + tests | done (8f00683; vitest 40/40, ng build ok)
- [x] T7 | S3 | inline | Backend HIGH security, RBAC/IDOR, slowapi, WeasyPrint, tareas & SQLAlchemy 2.0 | done (79d8f31; pytest 44/44)
- [x] T8 | S3 | inline | Frontend HIGH broken URLs/404s, ejecucion-tarea store, forms, 2FA & SSR globals | done (70d2256; pytest 44/44, vitest 46/46, ng build ok)
- [x] T9 | S4 | inline | Backend MEDIUM/LOW survey stats, Kardex --, N+1, StockLote & schema hygiene | done (commit pending; pytest 50/50)
- [x] T10 | S4 | inline | Frontend MEDIUM/LOW RxJS catchError, stores, title strategy & cleanup | done (59a4c75; vitest 51/51, ng build ok)

## Log

- **L1**: User original request verbatim: `"ya dale entonces ponlo las 4 olas a ver"` (following `"quiero que vayamos a main solo analizar los bugs que hay en main que cosas pueden ir merge a mian y bugs para corregirlos a ver"`).
- **L2**: Created branch `fix/main-stabilization` from `main` (`5ad0ec9`). Phase 1 executes T1-T6 and hands back to plan mode for Wave 3-4 specs.
