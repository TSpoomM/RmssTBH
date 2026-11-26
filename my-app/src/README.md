# Where code goes

Each folder has one job. A file belongs where its job is, whatever page uses it.

| Folder | Holds | Must not |
|---|---|---|
| `app/` | Next.js routes. A page reads the filter and language, calls services, and hands their results to a view; nothing else. API routes and server actions. | hold SQL, business rules or display logic |
| `components/` | React views, by page (`purchase/`, `drc/`, …) plus shared `charts/`, `layout/`, `ui/`. A view names and formats what it shows (for example areas in the page language). A large view is split into a folder of its parts (`purchase/sourceMap/`). | query the database |
| `core/domain/` | Business rules as plain functions and types, with no database, network or React, by topic: `analysis/`, `areas/` (regions, area names, source areas), `storage/`, `drc.ts`, `materialLabel.ts`. | import from `components/`, `app/` or `core/services/` |
| `core/services/` | Database access, by area: `dashboard/` (the dashboard pages' queries; shared SQL pieces in `dashboard/sql.ts`), `analysis/`, `import/`, `storage/`. Queries are built from the shared pieces rather than writing columns out again. | render anything |
| `core/models/` | The shapes services return and views receive, one file per topic. | hold logic |
| `lib/` | Infrastructure and general helpers: the database pool, the query cache, language (`language/`), URLs and filters (`dashboard/`, `analysisQuery.ts`, `storageQuery.ts`), import file parsing (`import/`), chart data shaping, number formats, and the exports (`export/`: workbook styling, native charts, the analysis page's Excel and the raw purchase lines in `export/workbooks/`, and its 16:9 slides). | hold business rules |
| `i18n/` | Every piece of text, Thai and English (English is typed by the Thai, so a missing key fails to compile). | |
| `test/` | Tests, by page. `*.db.test.ts` check the services against the live database (`yarn test:db`); the rest need nothing (`yarn test`). | |

## Names

The folder says what area a file is about; the file name says only what it
is. So `components/storage/pageView.tsx`, not `storagePageView.tsx`, and
`core/services/dashboard/drc.ts`, not `drc.service.ts`. Small files of one
topic are one file (`core/models/purchasing.ts`) or one folder
(`lib/import/`).

## Shared values

Values the query cache returns are shared by every request: copy before
sorting or editing them (outside production they are frozen, so a change
throws).
