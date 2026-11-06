# RMSS-TBH

A dashboard for viewing and analyzing rubber raw material purchases, including purchase volume, quality, and vendor data.

## Setup

1. Install Node.js and Yarn 1, and prepare the project MySQL/MariaDB database with the `tb_materials`, `tb_material_imports`, `tb_analysis_views`, and `tb_storage_location` tables, then run the scripts in `my-app/db/` in order (they add the summary tables described below and the customer grade tables for the storage page).
2. Install dependencies (the project uses Yarn; there is no `package-lock.json`):

   ```bash
   cd my-app
   yarn install
   ```

3. Create `my-app/.env.local` with your database connection settings:

   ```env
   DB_HOST=localhost
   DB_USER=your_user
   DB_PASSWORD=your_password
   DB_NAME=your_database
   DB_PORT=3306
   # Optional: how long query results stay cached (default 12 hours).
   # QUERY_CACHE_TTL_SECONDS=43200
   ```

   In production (`yarn build` then `yarn start`), the server loads each dashboard page once at startup and after every import, deletion or data cleaning, so the cache is ready before anyone opens a page.

## Summary tables

The dashboards do not read the purchase lines in `tb_materials` directly. They read two summaries built from them:

| Table | One row per | Used by |
| --- | --- | --- |
| `tb_material_summary` | day, factory, material, area and vendor | purchasing, %DRC, vendors, risk, filter options |
| `tb_material_document_summary` | the same, split by material document | quality (lab tests are averaged per document first) |

Both keep the raw column names, so the dashboard filters and SQL work on them unchanged. `tb_material_summary_state` records the import revision they were built from. When the imports change (an import, deletion or data cleaning, or an edit made directly in the database), the next dashboard query rebuilds both in one transaction, and marks the cancelled lines in `tb_materials.drc_cancelled` first. The storage page still reads the lines, looking batches up by the indexed `batch_key` column.

4. Start the app and open `http://localhost:5000`:

   ```bash
   yarn dev
   ```

## Checks

| Command        | What it does                                                     |
| -------------- | ---------------------------------------------------------------- |
| `yarn test`    | Unit tests; no database needed, a few seconds.                   |
| `yarn test:db` | `*.db.test.ts`: cross-checks the services against the live database (needs `.env`). |
| `yarn lint`    | ESLint and Prettier, fixing what they can.                       |
| `yarn build`   | Production build, including the type check.                     |

## Project structure

```
my-app/db/      SQL scripts that change the database schema, run in order.
my-app/src/
  app/          Routes only: page.tsx loads data, actions.ts holds server actions, api/ holds route handlers.
  components/   UI, one folder per page (import/, storage/, analysis/ ...) plus shared layout/, ui/, charts/.
  core/
    models/     Types shared by the server and the UI.
    domain/     Pure rules and catalogs (metrics, presets, thresholds).
    services/   Database access; summary/ services build on MaterialQueryService and its filter.
  i18n/         Thai and English text: sections/ for shared text, pages/ for each page.
  lib/          Small helpers (parsing, formatting, URL state).
  test/         Tests by area; *.db.test.ts need the database.
```

## Conventions

- **Components are class components** (`extends Component`). Use a function component only where a React or Next hook is required, as in `app/providers.tsx`.
- **Pages stay thin.** A `page.tsx` loads data and renders one view from `components/<page>/`. Server actions are passed to components as props, typed in `core/models` (see `ImportPageActions`).
- **No UI text in components.** Add it to `i18n/` in both languages; English is typed by the Thai text, so a missing key fails to compile.
- **Errors shown to users** are thrown as `UserError`; anything else reaches the browser only as a generic message.
