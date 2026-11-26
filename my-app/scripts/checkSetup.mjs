// Checks that this machine is ready to run the app (`yarn setup:check`):
// Node.js, the settings in .env, the database and its tables, and the files
// installing makes. It only reads; each problem says how to fix it.
//
// Tables are looked up by name in INFORMATION_SCHEMA; no data is read.
import { existsSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const require = createRequire(path.join(root, "package.json"));
let failures = 0;
let warnings = 0;

const pass = (text) => console.log(`  ✓ ${text}`);
const fail = (text, fix) => {
  failures += 1;
  console.log(`  ✗ ${text}\n      → ${fix}`);
};
const warn = (text, fix) => {
  warnings += 1;
  console.log(`  ! ${text}\n      → ${fix}`);
};
const section = (title) => console.log(`\n${title}`);

// The tables the app reads and writes (see README, Database).
const tables = [
  "db_tbh_user",
  "tb_employee_list",
  "tb_emp_email",
  "tb_materials",
  "tb_material_imports",
  "tb_materials_batch",
  "tb_storage_location",
  "tb_batch_merges",
  "tb_merged_batch_tests",
  "tb_material_summary",
  "tb_material_document_summary",
  "tb_material_summary_state",
  "tb_customer_grades",
  "tb_customer_grade_factories",
  "tb_analysis_views",
  "tb_analysis_view_history",
  "tb_activity_log",
  "tb_user_roles",
  "tb_rate_limits",
];

section("Node.js");
{
  const [major, minor] = process.versions.node.split(".").map(Number);

  if (major > 22 || (major === 22 && minor >= 18)) {
    pass(`Node.js ${process.versions.node}`);
  } else {
    fail(
      `Node.js ${process.versions.node} is too old`,
      "install Node.js 22.18 or later",
    );
  }
}

section("Settings (.env)");
const envFile = path.join(root, ".env");

if (existsSync(envFile)) {
  process.loadEnvFile(envFile);
  pass(".env found");
} else {
  fail(".env is missing", "copy .env.example to .env and fill it in");
}
for (const name of ["DB_HOST", "DB_USER", "DB_PASSWORD", "DB_NAME"]) {
  if (process.env[name]) pass(`${name} is set`);
  else fail(`${name} is not set`, `set ${name} in .env`);
}
if ((process.env.AUTH_SECRET ?? "").length >= 32) {
  pass("AUTH_SECRET is set (32 characters or more)");
} else {
  fail(
    "AUTH_SECRET is missing or shorter than 32 characters; no page works without it",
    "set AUTH_SECRET in .env, such as the output of `openssl rand -base64 48`",
  );
}
if ((process.env.SUPER_ADMIN_IDS ?? "").trim()) {
  pass("SUPER_ADMIN_IDS is set");
} else {
  warn(
    "SUPER_ADMIN_IDS is empty: no one can open the roles page to make the first admin",
    "set your employee id (fs_id) in SUPER_ADMIN_IDS",
  );
}
if (process.env.AUTH_COOKIE_SECURE !== "true") {
  warn(
    "AUTH_COOKIE_SECURE is not true: the session cookie is sent over plain HTTP too",
    "set AUTH_COOKIE_SECURE=true wherever the site is served over HTTPS",
  );
}

section("Database");
if (process.env.DB_HOST && process.env.DB_USER && process.env.DB_NAME) {
  const mysql = require("mysql2/promise");
  let connection;

  try {
    connection = await mysql.createConnection({
      host: process.env.DB_HOST,
      user: process.env.DB_USER,
      password: process.env.DB_PASSWORD,
      database: process.env.DB_NAME,
      port: Number(process.env.DB_PORT ?? 3306),
      connectTimeout: 10_000,
    });
    pass(`connected to ${process.env.DB_NAME}`);
    const [rows] = await connection.query(
      `SELECT TABLE_NAME AS name FROM INFORMATION_SCHEMA.TABLES
       WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME IN (?)`,
      [tables],
    );
    const found = new Set(rows.map((row) => row.name));

    for (const table of tables) {
      if (found.has(table)) pass(table);
      else {
        fail(
          `${table} is missing`,
          "create it as in the existing database; README, Database, says what each holds",
        );
      }
    }
  } catch (error) {
    fail(
      `cannot connect to the database: ${error.message}`,
      "check DB_HOST, DB_PORT, DB_USER, DB_PASSWORD and DB_NAME in .env",
    );
  } finally {
    await connection?.end();
  }
} else {
  fail("the database is not set", "set DB_HOST, DB_USER and DB_NAME in .env");
}

section("Files");
if (existsSync(path.join(root, "public/maplibre/maplibre-gl-worker.mjs"))) {
  pass("the map's worker (public/maplibre)");
} else {
  fail(
    "the map's worker is missing; the source map will not draw",
    "run `yarn install`",
  );
}
{
  const missing = ["regions", "provinces", "districts", "subdistricts"].filter(
    (level) => !existsSync(path.join(root, `public/geo/${level}.json`)),
  );

  if (missing.length) {
    fail(`map shapes missing: ${missing.join(", ")}`, "run `yarn geo:build`");
  } else {
    pass("the map's shapes (public/geo)");
  }
}
{
  const source = path.join(root, "data/geo/subdistricts.geojson");
  const head = existsSync(source)
    ? readFileSync(source, { encoding: "utf8" }).slice(0, 40)
    : "";

  if (!head) {
    warn("data/geo/subdistricts.geojson is missing", "run `git lfs pull`");
  } else if (head.startsWith("version https://git-lfs")) {
    warn(
      "data/geo/subdistricts.geojson is a Git LFS pointer (`yarn geo:build` needs the file)",
      "install Git LFS, then run `git lfs pull`",
    );
  } else {
    pass("the map's source shapes (Git LFS)");
  }
}

section("End-to-end tests (only for `yarn test:e2e`)");
try {
  const { chromium } = require("@playwright/test");

  if (existsSync(chromium.executablePath())) pass("Playwright's Chromium");
  else
    warn(
      "Playwright's Chromium is not installed",
      "run `npx playwright install chromium`",
    );
} catch {
  warn("Playwright is not installed", "run `yarn install`");
}

console.log(
  `\n${failures ? `${failures} to fix` : "Ready"}${warnings ? `, ${warnings} to look at` : ""}.`,
);
process.exit(failures ? 1 : 0);
