# RMSS-TBH

A dashboard for viewing and analyzing rubber raw material purchases, including purchase volume, quality, and vendor data.

## Setup

1. Install Node.js 22.18 or later (`yarn geo:build` imports TypeScript directly), Yarn 1 and [Git LFS](https://git-lfs.com) (`git lfs install` before cloning, or `git lfs pull` after). Git LFS holds `my-app/data/geo/subdistricts.geojson`, the map's source shapes.
2. Get access to the project's MySQL/MariaDB database. The app runs against the existing database, which must already have the tables listed in [Database](#database). The one table the app added later is in `my-app/db/`: run `db/tb_user_roles.sql` once if `tb_user_roles` is not there yet.
3. Install dependencies (the project uses Yarn; there is no `package-lock.json`). Installing also copies the map's worker into `public/maplibre/` (`scripts/copyMaplibreWorker.mjs`).

   ```bash
   cd my-app
   yarn install
   ```

4. Create `my-app/.env` with the settings in [Environment](#environment). Use `.env` rather than `.env.local`: the database tests (`yarn test:db`) read only `.env`.
5. Start the app and open `http://localhost:5000`:

   ```bash
   yarn dev
   ```

   In production (`yarn build` then `yarn start`), the server loads each dashboard page once at startup and after every import, deletion or data cleaning, so the cache is ready before anyone opens a page.

## Environment

| Variable | Required | What it does |
| --- | --- | --- |
| `DB_HOST`, `DB_USER`, `DB_PASSWORD`, `DB_NAME` | Yes | The database connection. |
| `DB_PORT` | No | Database port. Default `3306`. |
| `DB_CONNECTION_LIMIT` | No | Connections in the pool. Default `10`. |
| `AUTH_SECRET` | Yes | Signs the session cookie. A random value of at least 32 characters (for example `openssl rand -base64 48`); without it every page fails. Changing it signs everyone out. |
| `AUTH_COOKIE_SECURE` | In production | `true` sends the session cookie over HTTPS only. Set it whenever the site is served over HTTPS; leave it unset only for plain HTTP on an internal network. |
| `SUPER_ADMIN_IDS` | Yes, at first | Employee ids (`fs_id`), comma separated, who are always super admins; see [Roles](#roles). Without anyone here, no one can open the roles page to make the first admin. |
| `TRUSTED_PROXY_HOPS` | No | How many reverse proxies stand in front of the app (default `1`). The activity log takes the client's address from that many entries from the right of `X-Forwarded-For`, never the leftmost one a client can set itself. |
| `QUERY_CACHE_TTL_SECONDS` | No | How long query results stay cached. Default `43200` (12 hours). |
| `ALLOWED_DEV_ORIGINS` | No | Hosts other than localhost that may open `yarn dev`, comma separated, such as this machine's office network address. |

```env
DB_HOST=localhost
DB_USER=your_user
DB_PASSWORD=your_password
DB_NAME=your_database
AUTH_SECRET=a-random-value-of-at-least-32-characters
SUPER_ADMIN_IDS=1001
# ALLOWED_DEV_ORIGINS=10.0.0.5
```

## Database

The app expects these tables in the database. Who fills each one:

| Table | Filled by | Holds |
| --- | --- | --- |
| `db_tbh_user`, `tb_emp_email` | The company's own systems (read only) | Sign-in accounts, and employees' names and emails. |
| `tb_materials` | The import page (materials) | Purchase lines from SAP, plus the app's own columns: `rmss_record_id`, `rmss_import_batch_id`, `batch_key`, `drc_cancelled` and the `batch_*` area columns. |
| `tb_material_imports` | The import page | One row per imported file. |
| `tb_materials_batch` | The import page (material areas) | Each batch's area, copied into `tb_materials` (temporary; see `core/services/dashboard/sql.ts`). |
| `tb_storage_location` | The import page (stock balance) | What is stored where, for the storage page. |
| `tb_batch_merges`, `tb_merged_batch_tests` | The import page (merged batches) | Batches merged from closing a pond, and their lab tests. |
| `tb_material_summary`, `tb_material_document_summary`, `tb_material_summary_state` | The app, on its own | The dashboards' summaries; see below. |
| `tb_customer_grades`, `tb_customer_grade_factories` | The storage page | Customer grades and the factories that approve them. |
| `tb_analysis_views`, `tb_analysis_view_history` | The analysis page | Saved templates and their history. |
| `tb_activity_log` | The app, on its own | Who opened and did what; shown on the logs page. |
| `tb_user_roles` | The roles page | Who is an admin or a super admin (`db/tb_user_roles.sql`). |

The app creates no tables and adds no columns: a new database needs them made first, from an existing one (and `db/tb_user_roles.sql`).

## Roles

Every employee who can sign in is a **user**. Admins and super admins are set on the roles page (`/roles`) and kept in `tb_user_roles`; the employees in `SUPER_ADMIN_IDS` are super admins whatever the table says, and the page cannot change them.

| Role | May |
| --- | --- |
| User | Open every dashboard, export, use the storage page, make personal and shared templates and change their own. |
| Admin | Everything a user may, and the import page (import, delete, clean data), the storage page's customer grades, and changing or deleting other people's shared templates (which stay shared). |
| Super admin | Everything an admin may, and the logs page and the roles page. No one changes their own role. |

The rules are in `src/lib/auth/roles.ts`. Every page, server action and API route checks the role itself (`src/lib/auth/access.ts`); the menu only hides what a role cannot open. A role change shows at once on the server that made it, and within 30 seconds on any other.

### Summary tables

The dashboards do not read the purchase lines in `tb_materials` directly. They read two summaries built from them:

| Table | One row per | Used by |
| --- | --- | --- |
| `tb_material_summary` | day, factory, material, area and vendor | purchasing, %DRC, vendors, risk, filter options |
| `tb_material_document_summary` | the same, split by material document | quality (lab tests are averaged per document first) |

Both keep the raw column names, so the dashboard filters and SQL work on them unchanged. `tb_material_summary_state` records the import revision they were built from. When the imports change (an import, deletion or data cleaning, or an edit made directly in the database), the next dashboard query rebuilds both in one transaction, and marks the cancelled lines in `tb_materials.drc_cancelled` first. The storage page still reads the lines, looking batches up by the indexed `batch_key` column.

## Checks

| Command | What it does |
| --- | --- |
| `yarn test` | Unit tests; no database needed, a few seconds. |
| `yarn test:db` | `*.db.test.ts`: cross-checks the services against the live database (needs `.env`). |
| `yarn lint` | ESLint, with Prettier's formatting as lint warnings; changes nothing. |
| `yarn lint:fix` | The same, fixing what it can (formatting, import order, unused imports). |
| `yarn typecheck` | The TypeScript check alone. |
| `yarn build` | Production build, including the type check. |
| `yarn geo:build` | Rebuilds the map shapes in `public/geo/` from `data/geo/subdistricts.geojson`; only when that file changes. |

Run the tests from PowerShell or cmd on Windows; Git Bash breaks vitest.

## Project structure

```
my-app/
  db/           SQL for the tables the app added (run once; see Database).
  data/geo/     The map's source shapes (Git LFS); see `yarn geo:build`.
  public/       Fonts and the built map shapes (geo/); maplibre/ is copied in on install.
  scripts/      Install and build scripts run by package.json.
  src/
    app/          Routes only: page.tsx loads data, actions.ts holds server actions, api/ holds route handlers.
    components/   pages/<page>/ for each page's UI, plus shared ui/ (controls), layout/, dashboard/ and charts/.
    core/
      models/     Types shared by the server and the UI.
      domain/     Pure rules and catalogs (metrics, presets, thresholds).
      services/   Database access by area; dashboard/ services build on MaterialQueryService and its filter.
    i18n/         Thai and English text: sections/ for shared text, pages/ for each page.
    lib/          Small helpers (parsing, formatting, URL state, auth).
    test/         Tests by area; *.db.test.ts need the database.
```

## Conventions

- **Components are class components** (`extends Component`). Use a function component only where a React or Next hook is required, as in `app/providers.tsx`.
- **Pages stay thin.** A `page.tsx` loads data and renders one view from `components/pages/<page>/`. Server actions are passed to components as props, typed in `core/models` (see `ImportPageActions`).
- **Controls come from `components/ui/`**, not bare elements or the UI library: `Button`, `Input`, `Select`, `DatePicker`, `Modal`, and `Table` (or `DataTable` for a sortable one). A control whose custom shape is part of its job uses the escape hatch in the same module: `Button.Native`, `Input.Native`, `Input.NativeTextArea`.
- **No UI text in components.** Add it to `i18n/` in both languages; English is typed by the Thai text, so a missing key fails to compile.
- **Errors shown to users** are thrown as `UserError`; anything else reaches the browser only as a generic message.
