// maplibre-gl loads its tile worker from a file beside its own module, which
// is gone once Next bundles the library. This copies the worker into
// public/, where the source map points maplibre at it (see
// src/components/pages/purchase/sourceMap/renderer.tsx). Runs after every install.
import { copyFileSync, mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";

const require = createRequire(import.meta.url);
const packageDir = dirname(require.resolve("maplibre-gl/package.json"));
const target = join(import.meta.dirname, "..", "public", "maplibre");

mkdirSync(target, { recursive: true });
copyFileSync(
  join(packageDir, "dist", "maplibre-gl-worker.mjs"),
  join(target, "maplibre-gl-worker.mjs"),
);
