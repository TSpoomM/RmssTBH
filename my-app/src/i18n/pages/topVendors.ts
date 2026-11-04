// The topVendors page. English is typed by the Thai text, so a missing key fails to compile.
const th = {
  title: "Top Rank",
  description:
    "จัดอันดับผู้ขายหรือจังหวัดตามปริมาณรับซื้อสุทธิหลังหักรายการคืน แยกตามประเภทยาง",
  kpiTopVendor: "ผู้ขายอันดับ 1",
  kpiTopVendorShare: (count: number) => `ส่วนแบ่ง Top ${count} ผู้ขาย`,
  kpiTopProvince: "จังหวัดอันดับ 1",
  kpiTopProvinceShare: (count: number) => `ส่วนแบ่ง Top ${count} จังหวัด`,
  kpiShareHint: (part: string, total: string) =>
    `รวม ${part} ตัน จาก ${total} ตัน`,
  pieVendorTitle: (count: number) => `ส่วนแบ่ง Top ${count} ผู้ขาย`,
  pieVendorDescription: (count: number) =>
    `สัดส่วนปริมาณรับซื้อของ Top ${count} เทียบกับผู้ขายรายอื่นทั้งหมด`,
  pieVendorOthers: "ผู้ขายรายอื่น",
  pieProvinceTitle: (count: number) => `ส่วนแบ่ง Top ${count} จังหวัด`,
  pieProvinceDescription: (count: number) =>
    `สัดส่วนปริมาณรับซื้อจาก ${count} จังหวัดแรก เทียบกับจังหวัดอื่นทั้งหมด`,
  pieProvinceOthers: "จังหวัดอื่น",
  byFactoryTitle: (count: number) => `Top ${count} ผู้ขายรายโรงงาน`,
  byFactoryDescription: (count: number) =>
    `ผู้ขาย ${count} อันดับแรกของแต่ละโรงงาน ความยาวแถบเทียบกับอันดับ 1 ของโรงงานนั้น`,
};

const en: typeof th = {
  title: "Top Rank",
  description:
    "Rank vendors or provinces by net purchase volume after returns, broken down by rubber type",
  kpiTopVendor: "#1 vendor",
  kpiTopVendorShare: (count) => `Top ${count} vendor share`,
  kpiTopProvince: "#1 province",
  kpiTopProvinceShare: (count) => `Top ${count} province share`,
  kpiShareHint: (part, total) => `${part} tons of ${total} tons total`,
  pieVendorTitle: (count) => `Top ${count} vendor share`,
  pieVendorDescription: (count) =>
    `Purchase volume share of the top ${count} vendors vs. everyone else`,
  pieVendorOthers: "Other vendors",
  pieProvinceTitle: (count) => `Top ${count} province share`,
  pieProvinceDescription: (count) =>
    `Purchase volume share of the top ${count} provinces vs. everyone else`,
  pieProvinceOthers: "Other",
  byFactoryTitle: (count) => `Top ${count} vendors by factory`,
  byFactoryDescription: (count) =>
    `The top ${count} vendors of each factory; bar length is relative to that factory's #1 vendor`,
};

export const topVendorsPage = { th, en };
