// The storage page. English is typed by the Thai text, so a missing key fails to compile.
const th = {
  title: "หาบ่อตามคุณภาพยาง",
  description:
    "ใส่ค่าคุณภาพขั้นต่ำที่ต้องการ แล้วดูว่าบ่อไหนเก็บ Batch ที่ผ่านเกณฑ์มากที่สุด คุณภาพของแต่ละ Batch มาจากข้อมูลรับซื้อตามตัวกรองด้านบน",
  rangesTitle: "ค่าขั้นต่ำที่ต้องการ",
  rangesHint: "Batch ต้องมีค่าตั้งแต่ค่าที่ใส่ขึ้นไป เว้นว่างช่องที่ไม่สนใจ",
  min: "ขั้นต่ำ",
  search: "ค้นหาบ่อ",
  clear: "ล้างเงื่อนไข",
  noStock: "ยังไม่มีข้อมูลบ่อเก็บ นำเข้าได้ที่หน้านำเข้าข้อมูล โหมดบ่อเก็บ",
  noMatch: "ไม่มีบ่อที่มี Batch ตรงเงื่อนไขนี้",
  locations: (count: string) => `${count} บ่อ`,
  matched: (matched: string, total: string) =>
    `ตรงเงื่อนไข ${matched} จาก ${total} Batch`,
  noQuality: (count: string) => `ไม่มีข้อมูลคุณภาพ ${count} Batch`,
  volume: "ปริมาณรับซื้อ",
  average: "เฉลี่ย",
  batch: "Batch",
  material: "ประเภทยาง",
  lastDate: "รับซื้อล่าสุด",
  showMore: (shown: string, total: string) => `แสดงเพิ่ม (${shown} / ${total})`,
};

const en: typeof th = {
  title: "Find storage by rubber quality",
  description:
    "Enter the minimum quality you need to see which storage locations hold the most batches that reach it. Each batch's quality comes from the purchase lines under the filter above.",
  rangesTitle: "Minimum quality",
  rangesHint:
    "A batch must reach every value entered; leave a field empty to ignore it.",
  min: "Min",
  search: "Find locations",
  clear: "Clear",
  noStock:
    "No storage location data yet. Import it on the Import page, Storage locations mode.",
  noMatch: "No storage location holds a batch matching this",
  locations: (count) => `${count} locations`,
  matched: (matched, total) => `${matched} of ${total} batches match`,
  noQuality: (count) => `${count} batches without quality data`,
  volume: "Purchased",
  average: "Avg",
  batch: "Batch",
  material: "Rubber type",
  lastDate: "Last purchase",
  showMore: (shown, total) => `Show more (${shown} / ${total})`,
};

export const storagePage = { th, en };
