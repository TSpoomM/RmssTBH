// Builds the source map's shapes from data/geo/subdistricts.geojson (every
// subdistrict of Thailand with its district and province, 23 MB) into the
// smaller files the browser loads, each covering the whole country:
//
//   public/geo/regions.json       every region (ภาค), grouped as the region
//                                 filter groups provinces (domain/areas/regions)
//   public/geo/provinces.json     every province, with its region
//   public/geo/districts.json     every district, with its province
//   public/geo/subdistricts.json  every subdistrict, with its district and
//                                 province
//
// Run it again whenever the source file changes: `yarn geo:build`.
//
// The source is stored with Git LFS (see /.gitattributes), so the repository
// keeps a small pointer instead of 23 MB. Install Git LFS (`git lfs install`)
// before cloning, or run `git lfs pull` after, to get the file itself. The
// built files in public/geo are ordinary files the app serves as they are.
import fs from "node:fs";
import path from "node:path";
import mapshaper from "mapshaper";

import {
  getThaiRegionForProvince,
  thaiRegions,
} from "../src/core/domain/areas/regions.ts";

const root = path.resolve(
  path.dirname(new URL(import.meta.url).pathname.replace(/^\/(\w:)/, "$1")),
  "..",
);
const source = path.join(root, "data/geo/subdistricts.geojson");
const outDir = path.join(root, "public/geo");

// How much detail to keep: the finer the areas, the less, so each file
// stays small enough to load quickly.
const detail = {
  regions: "3%",
  provinces: "3%",
  districts: "4%",
  subdistricts: "5%",
};
const precision = "0.0001";

const sourceText = fs.readFileSync(source, "utf8");

// Without Git LFS a clone holds only the pointer to the file.
if (sourceText.startsWith("version https://git-lfs")) {
  console.error(
    `${source} is a Git LFS pointer; run \`git lfs pull\` to fetch the file.`,
  );
  process.exit(1);
}
const geo = JSON.parse(sourceText);

// Some English district names in the source belong to another district (six
// districts of Phayao are all "Mueang Phayao"), while the Thai names are
// right. A district usually has a subdistrict of the same Thai name, whose
// English name is right, so that one is used where there is one.
// The few without one are set here.
const districtEnglish = new Map([
  ["5603", "Chiang Kham"],
  ["5609", "Phu Kamyao"],
  ["8419", "Vibhavadi"],
  ["9001", "Mueang Songkhla"],
]);
const fixedDistricts = new Set(districtEnglish.keys());
for (const { properties: p } of geo.features) {
  const own = p.amp_th.replace(/^เมือง/, "");

  if (
    !fixedDistricts.has(p.amp_code) &&
    (p.tam_th === p.amp_th || p.tam_th === own)
  ) {
    districtEnglish.set(
      p.amp_code,
      p.amp_th.startsWith("เมือง") && !p.tam_th.startsWith("เมือง")
        ? `Mueang ${p.tam_en.trim()}`
        : p.tam_en.trim(),
    );
  }
}

// Regions follow the app's own grouping (the region filter's), not the
// source file's. Two provinces are spelt differently there.
const provinceSpelling = new Map([
  ["Samut Prakarn", "Samut Prakan"],
  ["Phang-nga", "Phang Nga"],
]);
const regionOf = (provinceEn) => {
  const name = provinceSpelling.get(provinceEn.trim()) ?? provinceEn.trim();
  const region = getThaiRegionForProvince(name);

  if (!region) throw new Error(`No region for province ${provinceEn}`);

  return thaiRegions.find((item) => item.value === region);
};

const subdistricts = {
  type: "FeatureCollection",
  features: geo.features.map(({ properties: p, geometry }) => ({
    type: "Feature",
    geometry,
    properties: {
      region: regionOf(p.pro_en).value,
      regionTh: regionOf(p.pro_en).localLabel,
      regionEn: regionOf(p.pro_en).label,
      code: p.tam_code,
      th: p.tam_th.trim(),
      en: p.tam_en.trim(),
      district: p.amp_code,
      districtTh: p.amp_th.trim(),
      districtEn: districtEnglish.get(p.amp_code) ?? p.amp_en.trim(),
      province: p.pro_code,
      provinceTh: p.pro_th.trim(),
      provinceEn: p.pro_en.trim(),
    },
  })),
};

const run = async (commands, input) =>
  mapshaper.applyCommands(commands, { "in.json": input });

const read = (output, name) => JSON.parse(output[name]);

const kb = (bytes) => `${Math.round(bytes / 1024)} KB`;

// Each level is simplified from the subdistricts and dissolved from them,
// so the borders of all three levels line up.
const build = async (level, commands) => {
  const output = await mapshaper.applyCommands(
    `-i in.json -simplify ${detail[level]} keep-shapes ${commands} ` +
      `-o ${level}.json format=geojson precision=${precision}`,
    { "in.json": subdistricts },
  );
  const text = output[`${level}.json`].toString();

  fs.writeFileSync(path.join(outDir, `${level}.json`), text);
  console.log(
    `${level}.json: ${JSON.parse(text).features.length} areas, ${kb(text.length)}`,
  );
};

await build(
  "regions",
  `-dissolve region copy-fields=regionTh,regionEn ` +
    `-each "name = region, code = region, th = regionTh, en = regionEn, delete region, delete regionTh, delete regionEn"`,
);
await build(
  "provinces",
  `-dissolve province copy-fields=provinceTh,provinceEn,region ` +
    `-each "name = province, code = province, th = provinceTh, en = provinceEn, delete province, delete provinceTh, delete provinceEn"`,
);
await build(
  "districts",
  `-dissolve district copy-fields=districtTh,districtEn,province ` +
    `-each "name = district, code = district, th = districtTh, en = districtEn, delete district, delete districtTh, delete districtEn"`,
);
await build(
  "subdistricts",
  `-each "name = code, delete districtTh, delete districtEn, delete provinceTh, delete provinceEn, delete region, delete regionTh, delete regionEn"`,
);
