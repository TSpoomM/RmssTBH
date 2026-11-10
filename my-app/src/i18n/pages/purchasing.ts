// The purchasing page. English is typed by the Thai text, so a missing key fails to compile.
const th = {
  title: "การรับยาง",
  description:
    "แนวโน้มปริมาณการรับยางรายเดือน สัดส่วนโรงงาน และแหล่งที่มาวัตถุดิบ",
  kpiTotalVolume: {
    label: "ปริมาณตัน",
    description: "ปริมาณการรับยางรวม",
    unit: "ตัน",
  },
  kpiVendorCount: {
    label: "ผู้ขาย",
    description: "ผู้ขาย (Vendors)",
    unit: "ราย",
  },
  kpiProvinceCount: {
    label: "จังหวัด",
    description: "แหล่งที่มาวัตถุดิบ",
    unit: "จังหวัด",
  },
  kpiFactoryCount: {
    label: "โรงงาน",
    description: "พื้นที่ดำเนินงาน",
    unit: "โรงงาน",
  },
  trendTitle: "แนวโน้มปริมาณการรับยาง",
  trendDescription: "ปริมาณการรับยางรวมรายเดือน หน่วย: ตัน",
  trendByFactory: "แยกโรงงาน",
  trendByMaterial: "แยกตามประเภทยาง",
  trendTotal: "รวมทั้งหมด",
  trendTotalSeriesName: "รวมทุกโรงงาน",
  trendExcludingThungsong: "รวมทุกสาขา ยกเว้น ทุ่งสง",
  tonAxis: "ตัน",
  shareByFactoryTitle: "สัดส่วนตามสาขา",
  shareByFactoryDescription: "สัดส่วนปริมาณการรับยางรวมของแต่ละสาขา",
  byMaterialTitle: "ปริมาณตามประเภทยาง",
  byMaterialDescription: "ปริมาณการรับยางรวมของยางแต่ละประเภท (ตัน)",
  provinceTitle: "แหล่งที่มาวัตถุดิบตามจังหวัด",
  provinceDescription: (count: number) =>
    `${count} จังหวัดที่มีปริมาณการรับยางสูงสุด แยกสีตามประเภทยาง (ตัน)`,
  districtTitle: "แหล่งที่มาวัตถุดิบตามอำเภอ",
  districtDescription: (count: number) =>
    `${count} อำเภอที่มีปริมาณการรับยางสูงสุด แยกสีตามประเภทยาง (ตัน)`,
  subdistrictTitle: "แหล่งที่มาวัตถุดิบตามตำบล",
  subdistrictDescription: (count: number) =>
    `${count} ตำบลที่มีปริมาณการรับยางสูงสุด แยกสีตามประเภทยาง (ตัน)`,
};

const en: typeof th = {
  title: "Purchasing",
  description:
    "Monthly purchase volume trend, factory share, and raw material sources",
  kpiTotalVolume: {
    label: "Tons",
    description: "Total purchase volume",
    unit: "tons",
  },
  kpiVendorCount: {
    label: "Vendors",
    description: "Vendors",
    unit: "vendors",
  },
  kpiProvinceCount: {
    label: "Provinces",
    description: "Raw material sources",
    unit: "provinces",
  },
  kpiFactoryCount: {
    label: "Factories",
    description: "Operating sites",
    unit: "factories",
  },
  trendTitle: "Purchase volume trend",
  trendDescription: "Total monthly purchase volume, in tons",
  trendByFactory: "By factory",
  trendByMaterial: "By rubber type",
  trendTotal: "Total",
  trendTotalSeriesName: "All factories",
  trendExcludingThungsong: "All branches except Thungsong",
  tonAxis: "Tons",
  shareByFactoryTitle: "Share by factory",
  shareByFactoryDescription: "Share of total purchase volume by factory",
  byMaterialTitle: "Volume by rubber type",
  byMaterialDescription: "Total purchase volume by rubber type (tons)",
  provinceTitle: "Raw material sources by province",
  provinceDescription: (count) =>
    `Top ${count} provinces by purchase volume, colored by rubber type (tons)`,
  districtTitle: "Raw material sources by district",
  districtDescription: (count) =>
    `Top ${count} districts by purchase volume, colored by rubber type (tons)`,
  subdistrictTitle: "Raw material sources by subdistrict",
  subdistrictDescription: (count) =>
    `Top ${count} subdistricts by purchase volume, colored by rubber type (tons)`,
};

export const purchasingPage = { th, en };
