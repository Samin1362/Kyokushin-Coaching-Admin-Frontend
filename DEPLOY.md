# Deploying to Vercel

The repository root (`Kyokushin-Coaching-Admin-Frontend`) is this `frontend/`
folder, so Vercel's defaults line up and no "Root Directory" needs setting.

---

## Why the first build failed

`node_modules/` was committed — **35,926 of the 36,097 tracked files**. Two
things followed from that:

1. The tree carried **macOS arm64 native binaries**: `rolldown-binding.darwin-arm64.node`,
   `tailwindcss-oxide.darwin-arm64.node`, `lightningcss-darwin-arm64`. Vercel builds
   on Linux x64, where those cannot load.
2. npm saw a populated `node_modules` after the clone and installed almost
   nothing — the log's `added 3 packages, and removed 6 packages in 2s`. The
   Linux binaries it should have fetched were never fetched.

`npm run build` then reached for a binary that was not there.

A `.gitignore` now exists (the repo had none — the one in the parent folder is
outside this repository and never applied). **`.gitignore` does not untrack what
is already committed**, so step 1 below is required once.

---

## 1. Untrack `node_modules` — once

```bash
cd frontend
git rm -r --cached node_modules
git add .gitignore .env.production vercel.json DEPLOY.md
git commit -m "Ignore node_modules; add Vercel config and production env"
git push
```

`git rm --cached` removes them from the index only; your local `node_modules/`
is untouched and you do not need to reinstall.

Confirm before pushing — this should print a small number, not ~36,000:

```bash
git ls-files | wc -l
```

The `.git` directory stays around 82 MB because the old objects remain in
history. That costs clone time but does not break the build. To remove them you
would have to rewrite history (`git filter-repo`) and force-push; for a fresh
repository it is simpler to leave it.

---

## 2. Import the repository on Vercel

Vercel detects Vite and reads `vercel.json`, so the defaults are already right:

| Setting          | Value           |
| ---------------- | --------------- |
| Framework        | Vite            |
| Build command    | `npm run build` |
| Output directory | `dist`          |
| Install command  | `npm ci`        |

`npm ci` is deliberate: it installs exactly what `package-lock.json` pins and
fails loudly if the lock file and `package.json` disagree.

### Environment variables

**None need setting in the dashboard.** `.env.production` is committed, and
every value in it is browser-safe by the schema in `src/env.schema.ts` — which
admits nothing but a URL, an environment label and a boolean. Secrets (SMTP,
payment keys, the database URL) belong to the backend and can never be put here.

Anything you _do_ set in the Vercel dashboard overrides the file, because Vite's
`loadEnv` reads `process.env` as well.

---

## 3. What actually gets deployed

**The mock backend, on purpose.** There is no API yet — plan.md Phases 6–12 —
so `VITE_USE_MOCKS=true`. The deployed site runs MSW in a service worker
against the seeded demo data in `src/mocks/seed.ts`. With mocks off, every
screen would read "Something went wrong".

So the deploy is a **working demo**, not a production system:

- The badge reads **STAGING**, not production, because the students are invented.
- Sign in with any of the seeded accounts and any non-empty password:

  | Role        | Identifier                  |
  | ----------- | --------------------------- |
  | Super Admin | `admin@kyokushin.test`      |
  | Fee Officer | `fees@kyokushin.test`       |
  | Instructor  | `instructor@kyokushin.test` |
  | Parent      | `rahman@example.test`       |

- Data is in memory. Verifying a payment works and persists for the session;
  a reload resets everything to the seed.
- The session lives in `sessionStorage`, so closing the tab signs you out.

`vercel.json` rewrites every path to `index.html`. Without that, loading
`/admin/students` directly — or refreshing on it — would 404, because only
`/` exists as a file.

---

## 4. Before going live for real (Phase 12)

1. Set `VITE_USE_MOCKS=false` and point `VITE_API_BASE_URL` at the real API.
2. Set `VITE_ENV_LABEL=production`.
3. The build then swaps `src/mocks/browser.ts` for a stub and deletes
   `dist/mockServiceWorker.js`, so MSW and the seed data leave the bundle
   entirely (`vite.config.ts`).
4. Add the Vercel domain to the backend's CORS allowlist.

---

## Known issue, not a blocker

The main chunk is **1.27 MB (376 kB gzipped)**, over Vite's 700 kB warning, and
a parent on mobile data downloads the whole admin console to look at one child's
fees. Lazy-splitting the two shells is roughly ten lines of route changes and is
queued for Phase 5.
