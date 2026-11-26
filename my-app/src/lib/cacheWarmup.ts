import { forgetMaterialRevision } from "@/src/core/services/dashboard/revisionMemo";

// Pages loaded once, with no filter, so their queries are cached before
// anyone opens them. A cold page fires many full-table scans at once and can
// take tens of seconds on the database server.
const warmPaths = [
  "/purchasing",
  "/top-vendors",
  "/drc",
  "/quality",
  "/risk",
  "/storage",
  "/analysis",
];

let running: Promise<void> | null = null;
let queued = false;

const loadPages = async () => {
  const origin = `http://127.0.0.1:${process.env.PORT ?? 3000}`;

  // One page at a time, so the warm-up shares the database with real users.
  for (const path of warmPaths) {
    try {
      const response = await fetch(`${origin}${path}`, { cache: "no-store" });

      await response.arrayBuffer();
    } catch (error) {
      console.warn(`Cache warm-up of ${path} failed`, error);
    }
  }
};

// Runs in the background in production only; the dev server compiles each
// page on demand instead. A call during a warm-up queues one more pass, since
// the data may have changed after that pass read it.
export const warmDashboardCache = () => {
  // The imports changed: every page reads the new revision.
  forgetMaterialRevision();
  if (process.env.NODE_ENV !== "production") return;
  if (running) {
    queued = true;

    return;
  }
  running = loadPages().finally(() => {
    running = null;
    if (queued) {
      queued = false;
      warmDashboardCache();
    }
  });
};
