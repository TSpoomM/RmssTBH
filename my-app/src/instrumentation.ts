// Runs once when the server starts.
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { warmDashboardCache } = await import("@/src/lib/cacheWarmup");

  // Waits for the server to start listening on its port.
  setTimeout(warmDashboardCache, 2000);
}
