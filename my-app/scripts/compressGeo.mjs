// Brotli copies of the map's shapes (public/geo/*.json -> *.json.br), which
// server.mjs sends to browsers that take Brotli: about a quarter smaller
// than the gzip Next.js would send. Run by `yarn geo:build` after the
// shapes; compressed once here, at the strongest setting, not per request.
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { brotliCompressSync, constants } from "node:zlib";

const dir = path.resolve(import.meta.dirname, "../public/geo");

for (const file of readdirSync(dir).filter((name) => name.endsWith(".json"))) {
  const source = readFileSync(path.join(dir, file));
  const compressed = brotliCompressSync(source, {
    params: {
      [constants.BROTLI_PARAM_QUALITY]: constants.BROTLI_MAX_QUALITY,
      [constants.BROTLI_PARAM_SIZE_HINT]: source.length,
    },
  });

  writeFileSync(path.join(dir, `${file}.br`), compressed);
  console.log(
    `  ${file}: ${Math.round(source.length / 1024)} KB -> ${Math.round(compressed.length / 1024)} KB (br)`,
  );
}
