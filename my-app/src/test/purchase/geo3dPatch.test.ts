import { describe, expect, it } from "vitest";

// components/purchase/sourceMap/echarts.ts patches Geo3D.prototype.dataToPoint (an echarts-gl
// internal) so 3D pins stand on top of their area, raising the point by
// temporarily adding to `regionHeight`. These fail when an echarts-gl
// upgrade changes either, so the patch is revisited before pins sink.
describe("echarts-gl internals the source map patches", () => {
  it("is the version the patch was written for", async () => {
    const { version } = (await import("echarts-gl/package.json", {
      with: { type: "json" },
    })) as { version: string };
    const { devDependencies = {}, dependencies = {} } = (
      await import("@/package.json", { with: { type: "json" } })
    ).default as {
      dependencies?: Record<string, string>;
      devDependencies?: Record<string, string>;
    };

    // Pinned exactly, so an install never moves it silently.
    expect(dependencies["echarts-gl"] ?? devDependencies["echarts-gl"]).toBe(
      version,
    );
    expect(version).toBe("2.0.9");
  });

  it("still places points through dataToPoint, using regionHeight", async () => {
    const { readFile } = await import("node:fs/promises");
    const source = await readFile(
      "node_modules/echarts-gl/lib/coord/geo3D/Geo3D.js",
      "utf8",
    );

    expect(source).toMatch(/dataToPoint\s*:\s*function|dataToPoint\s*\(/);
    expect(source).toMatch(/this\.regionHeight/);
  });
});
