// Provincial grouping follows the National Statistical Office's statistical
// regions. Bangkok and its vicinity are included in Central for a six-region
// filter. Source: https://www.nso.go.th/public/e-book/Statistical-Yearbook/SYB-2023/53/
export const thaiRegions = [
  {
    value: "north",
    label: "North",
    localLabel: "ภาคเหนือ",
    provinces: [
      "Chiang Mai",
      "Lamphun",
      "Lampang",
      "Uttaradit",
      "Phrae",
      "Nan",
      "Phayao",
      "Chiang Rai",
      "Mae Hong Son",
      "Nakhon Sawan",
      "Uthai Thani",
      "Kamphaeng Phet",
      "Tak",
      "Sukhothai",
      "Phitsanulok",
      "Phichit",
      "Phetchabun",
    ],
  },
  {
    value: "northeast",
    label: "Northeast",
    localLabel: "ภาคตะวันออกเฉียงเหนือ",
    provinces: [
      "Nakhon Ratchasima",
      "Buriram",
      "Surin",
      "Si Sa Ket",
      "Ubon Ratchathani",
      "Yasothon",
      "Chaiyaphum",
      "Amnat Charoen",
      "Nong Bua Lam Phu",
      "Khon Kaen",
      "Udon Thani",
      "Loei",
      "Nong Khai",
      "Maha Sarakham",
      "Roi Et",
      "Kalasin",
      "Sakon Nakhon",
      "Nakhon Phanom",
      "Mukdahan",
      "Bueng Kan",
    ],
  },
  {
    value: "central",
    label: "Central",
    localLabel: "ภาคกลาง",
    provinces: [
      "Bangkok",
      "Samut Prakan",
      "Nonthaburi",
      "Pathum Thani",
      "Nakhon Pathom",
      "Samut Sakhon",
      "Phra Nakhon Si Ayutthaya",
      "Ang Thong",
      "Lop Buri",
      "Sing Buri",
      "Chai Nat",
      "Saraburi",
    ],
  },
  {
    value: "east",
    label: "East",
    localLabel: "ภาคตะวันออก",
    provinces: [
      "Chon Buri",
      "Rayong",
      "Chanthaburi",
      "Trat",
      "Chachoengsao",
      "Prachin Buri",
      "Nakhon Nayok",
      "Sa Kaeo",
    ],
  },
  {
    value: "west",
    label: "West",
    localLabel: "ภาคตะวันตก",
    provinces: [
      "Ratchaburi",
      "Kanchanaburi",
      "Suphan Buri",
      "Samut Songkhram",
      "Phetchaburi",
      "Prachuap Khiri Khan",
    ],
  },
  {
    value: "south",
    label: "South",
    localLabel: "ภาคใต้",
    provinces: [
      "Nakhon Si Thammarat",
      "Krabi",
      "Phang Nga",
      "Phuket",
      "Surat Thani",
      "Ranong",
      "Chumphon",
      "Songkhla",
      "Satun",
      "Trang",
      "Phatthalung",
      "Pattani",
      "Yala",
      "Narathiwat",
    ],
  },
] as const;

export type ThaiRegionId = (typeof thaiRegions)[number]["value"];

// Spacing varies between romanisations ("Chon Buri" / "Chonburi"), so names
// are compared without it. SQL must match with the same rule; see
// `provinceMatchExpression`.
export const normalizeProvinceName = (province: string) =>
  province.replace(/\s+/g, "").toLocaleLowerCase("en-US");

/** `normalizeProvinceName` in SQL, for an expression that yields a province. */
export const provinceMatchExpression = (expression: string) =>
  `LOWER(REPLACE(${expression}, ' ', ''))`;

const provinceRegion = new Map<string, ThaiRegionId>(
  thaiRegions.flatMap((region) =>
    region.provinces.map(
      (province) => [normalizeProvinceName(province), region.value] as const,
    ),
  ),
);

export const isThaiRegionId = (value: string): value is ThaiRegionId =>
  thaiRegions.some((region) => region.value === value);

export const getThaiRegionForProvince = (province: string) =>
  provinceRegion.get(normalizeProvinceName(province));

export const getProvincesForRegions = (regions: readonly string[]) =>
  thaiRegions
    .filter((region) => regions.includes(region.value))
    .flatMap((region) => [...region.provinces]);
