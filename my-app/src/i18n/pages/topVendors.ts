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
  pieVendorDescription: (count: number) =>
    `สัดส่วนปริมาณการรับยางของ Top ${count} เทียบกับผู้ขายรายอื่นทั้งหมด`,
  pieVendorOthers: "ผู้ขายรายอื่น",
  pieProvinceTitle: (count: number) => `ส่วนแบ่ง Top ${count} จังหวัด`,
  pieProvinceDescription: (count: number) =>
    `สัดส่วนปริมาณการรับยางจาก ${count} จังหวัดแรก เทียบกับจังหวัดอื่นทั้งหมด`,
  pieProvinceOthers: "จังหวัดอื่น",
  byFactoryTitle: (count: number) => `Top ${count} ผู้ขายรายโรงงาน`,
  byFactoryDescription: (count: number) =>
    `ผู้ขาย ${count} อันดับแรกของแต่ละโรงงาน ความยาวแถบเทียบกับอันดับ 1 ของโรงงานนั้น`,
  drilldownTitle: (name: string) => `เจาะลึก: ${name}`,
  drilldownDescription:
    "คลิกชิ้นในกราฟส่วนแบ่งด้านบน หรือเลือกจากรายการ เพื่อดูว่ามาจากไหนและส่งกี่เที่ยว",
  drilldownModeLabel: "ดูตาม",
  drilldownModeVendor: "ผู้ขาย",
  drilldownModeProvince: "จังหวัด",
  drilldownSelectLabel: "เลือก",
  drilldownVolume: "ปริมาณรวม",
  drilldownTrips: "จำนวนเที่ยวส่ง",
  drilldownTripsHint: "นับจาก Material Document ไม่รวมเที่ยวที่ถูกยกเลิก",
  drilldownAvgPerTrip: "เฉลี่ยต่อเที่ยว",
  drilldownProvinceCount: "จำนวนจังหวัดต้นทาง",
  drilldownVendorCount: "จำนวนผู้ขายในจังหวัด",
  drilldownByProvince: "ปริมาณแยกตามจังหวัดต้นทาง",
  drilldownByVendor: (count: number) => `ผู้ขาย ${count} อันดับแรกในจังหวัดนี้`,
  drilldownTripsByMonth: "จำนวนเที่ยวส่งรายเดือน",
  drilldownNoData: "ไม่มีข้อมูล",
  tripUnit: "เที่ยว",
  tripSuffix: " เที่ยว",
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
  drilldownTitle: (name) => `Drilldown: ${name}`,
  drilldownDescription:
    "Click a slice in the share charts above, or pick one from the list, to see where it comes from and how many deliveries it made",
  drilldownModeLabel: "View by",
  drilldownModeVendor: "Vendor",
  drilldownModeProvince: "Province",
  drilldownSelectLabel: "Select",
  drilldownVolume: "Total volume",
  drilldownTrips: "Deliveries",
  drilldownTripsHint: "Counted by Material Document, excluding cancelled ones",
  drilldownAvgPerTrip: "Average per delivery",
  drilldownProvinceCount: "Source provinces",
  drilldownVendorCount: "Vendors in province",
  drilldownByProvince: "Volume by source province",
  drilldownByVendor: (count) => `Top ${count} vendors in this province`,
  drilldownTripsByMonth: "Deliveries by month",
  drilldownNoData: "No data",
  tripUnit: "deliveries",
  tripSuffix: " deliveries",
};

export const topVendorsPage = { th, en };
