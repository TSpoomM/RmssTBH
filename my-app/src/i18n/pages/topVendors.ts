// The topVendors page. English is typed by the Thai text, so a missing key fails to compile.
const th = {
  title: "Top Rank",
  description:
    "จัดอันดับผู้ขายหรือจังหวัดตามปริมาณการรับยางสุทธิหลังหักรายการคืน แยกตามประเภทยาง",
  kpiTopVendor: "ผู้ขายอันดับ 1",
  kpiTopVendorShare: (count: number) => `ส่วนแบ่ง Top ${count} ผู้ขาย`,
  kpiTopProvince: "จังหวัดอันดับ 1",
  kpiTopProvinceShare: (count: number) => `ส่วนแบ่ง Top ${count} จังหวัด`,
  kpiShareHint: (part: string, total: string) =>
    `รวม ${part} ตัน จาก ${total} ตัน`,
  pieVendorTitle: (count: number) => `ส่วนแบ่ง Top ${count} ผู้ขาย`,
  pieVendorOthers: "ผู้ขายรายอื่น",
  pieProvinceTitle: (count: number) => `ส่วนแบ่ง Top ${count} จังหวัด`,
  pieProvinceOthers: "จังหวัดอื่น",
  pieFactoryTitle: "ส่วนแบ่งรายโรงงาน",
  pieFactoryOthers: "ไม่ระบุโรงงาน",
  pieMaterialTitle: "ส่วนแบ่งรายประเภทยาง",
  pieMaterialOthers: "ประเภทยางอื่น",
  drilldownDescription:
    "% คือส่วนแบ่งจากปริมาณการรับยางทั้งหมด คลิกรายชื่อเพื่อดูว่ามาจากจังหวัดไหน ส่งโรงงานไหน เป็นยางประเภทใด และใครขาย",
  drilldownShare: (percent: string) => `${percent}% ของปริมาณทั้งหมด`,
  drilldownModeLabel: "ดูตาม",
  drilldownModeVendor: "ผู้ขาย",
  drilldownModeProvince: "จังหวัด",
  drilldownModeFactory: "โรงงาน",
  drilldownModeMaterial: "ประเภทยาง",
  drilldownVolume: "ปริมาณรวม",
  drilldownPartCount: {
    vendor: "จำนวนผู้ขาย",
    province: "จำนวนจังหวัดต้นทาง",
    factory: "จำนวนโรงงานที่ส่ง",
    material: "จำนวนประเภทยาง",
  },
  drilldownPartTitle: {
    vendor: "ปริมาณแยกตามผู้ขาย",
    province: "ปริมาณแยกตามจังหวัดต้นทาง",
    factory: "ปริมาณแยกตามโรงงาน",
    material: "ปริมาณแยกตามประเภทยาง",
  },
  drilldownPartTop: (count: number) => ` (${count} อันดับแรก)`,
  drilldownNoData: "ไม่มีข้อมูล",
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
  pieVendorOthers: "Other vendors",
  pieProvinceTitle: (count) => `Top ${count} province share`,
  pieProvinceOthers: "Other",
  pieFactoryTitle: "Share by factory",
  pieFactoryOthers: "No factory",
  pieMaterialTitle: "Share by rubber type",
  pieMaterialOthers: "Other rubber types",
  drilldownDescription:
    "% is the share of all purchase volume. Pick one from the list to see its source provinces, factories, rubber types and vendors",
  drilldownShare: (percent) => `${percent}% of all volume`,
  drilldownModeLabel: "View by",
  drilldownModeVendor: "Vendor",
  drilldownModeProvince: "Province",
  drilldownModeFactory: "Factory",
  drilldownModeMaterial: "Rubber type",
  drilldownVolume: "Total volume",
  drilldownPartCount: {
    vendor: "Vendors",
    province: "Source provinces",
    factory: "Factories delivered to",
    material: "Rubber types",
  },
  drilldownPartTitle: {
    vendor: "Volume by vendor",
    province: "Volume by source province",
    factory: "Volume by factory",
    material: "Volume by rubber type",
  },
  drilldownPartTop: (count) => ` (top ${count})`,
  drilldownNoData: "No data",
};

export const topVendorsPage = { th, en };
