# PlanFlow

PlanFlow is a `uni-app + Vue 3` cross-device workspace for planning, notes, hot-topic tracking and sync.

The H5 build is the current primary product surface. Android and WeChat Mini Program still reuse the same app structure, but product-grade storage and sync are being stabilized on H5 first.

## Run

```bash
npm install
npm run dev:h5
```

## Common Commands

```bash
npm run dev:h5
npm run build:h5
npm run dev:app
npm run build:app
npm run dev:wx
npm run build:wx
```

## Product Storage Model

The app no longer treats local data as a single raw workspace blob only.

Current local persistence is a versioned repository:

- storage key: `planflow-repository`
- schema version: `2`
- entities: `tasks`, `notes`, `hotBoards`
- settings: product profile, focus blocks, roadmap
- sync state: device status, activity log, CloudBase connection info

Legacy local data under `planflow-workspace` is migrated automatically on first read.

Key files:

- [src/services/repository.js](src/services/repository.js)
- [src/services/storage.js](src/services/storage.js)
- [src/services/workspace.js](src/services/workspace.js)
- [src/services/cloudbase.js](src/services/cloudbase.js)

## CloudBase

Create a `.env` file from `.env.example`:

```bash
VITE_CLOUDBASE_ENV_ID=your-cloudbase-env-id
VITE_CLOUDBASE_COLLECTION=planflow_workspaces
VITE_CLOUDFUNCTION_HOT_PROXY=hotProxy
VITE_TIANAPI_KEY=your-tianapi-key
VITE_TIANAPI_LIMIT=8
```

Current CloudBase behavior:

- H5 can connect by anonymous auth
- repository payloads are pushed to `planflow_workspaces`
- cloud records now carry a versioned `repository`
- legacy workspace payload is still included for compatibility
- old remote records with only `workspace` can still be pulled

## Deploy

Login:

```bash
npm run cloud:login
```

Check environments:

```bash
npm run deploy:check
```

Deploy hot board proxy:

```bash
npm run deploy:hotfn -- --env-id your-env-id
```

Build and deploy H5:

```bash
npm run build:h5
npm run deploy:h5 -- --env-id your-env-id
```

## Hot Boards

Hot-board fetch strategy:

- prefer CloudBase cloud function proxy
- fallback to direct TianAPI when configured
- fallback to local sample data when neither is available

Cloud function:

- name: `hotProxy`
- runtime: `Node.js 20.19`
- env var: `TIANAPI_KEY`

## Current Product Direction

The app already supports:

- task creation, edit, archive, batch actions, reminder fields and ordering
- note creation, edit, archive, batch actions and pinning
- hot-board refresh, reading queue, status flow and save-to-note flow
- PWA install shell on H5
- CloudBase connect, push and pull
- workspace settings, JSON backup export, import and local reset

The next product-grade steps after this repository refactor are:

1. split task and note sync into dedicated server-side CRUD endpoints
2. replace manual push/pull with incremental sync
3. add real reminder delivery and notification permissions
4. strengthen mobile interaction and offline caching
