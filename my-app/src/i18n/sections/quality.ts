// Lab test names and the testing overview tables. English is typed by the Thai text, so a missing key fails to compile.
const th = {
  qualityMetrics: {
    document: "เอกสาร",
    tested: "ตรวจ",
    province: "จังหวัด",
    district: "อำเภอ",
    subdistrict: "ตำบล",
    vendor: "ผู้ขาย",
    footnoteVendor:
      "แสดง 10 ผู้ขายแรกตามคอลัมน์ที่เรียง (ค่าเริ่มต้น: ยอดซื้อสูงสุด)",
    footnoteArea:
      "แสดง 10 พื้นที่แรกตามคอลัมน์ที่เรียง (ค่าเริ่มต้น: DRC สูงสุด)",
    footnoteRiskColor:
      "สีในตารางเป็นเกณฑ์เฝ้าระวังเบื้องต้นของค่าเฉลี่ยแต่ละตัวชี้วัด",
    riskTable: {
      title: "คุณภาพวัตถุดิบ",
      description: "ตารางความเสี่ยงคุณภาพเฉลี่ย แยกตามจังหวัด อำเภอ และตำบล",
    },
  },
  testingOverview: {
    title: "การทดสอบ",
    description: "ความครอบคลุมของแต่ละรายการทดสอบเทียบกับเอกสารรับซื้อทั้งหมด",
    modeOverview: "ภาพรวมทุกรายการ",
    modeFactory: "แยกตามโรงงาน",
    modeVendor: "ผู้ขาย",
    testName: "รายการทดสอบ",
    coverage: "ความครอบคลุม",
    inspectedCount: "จำนวนที่ตรวจ",
    average: "เฉลี่ยต่อเอกสาร",
    tested: "ตรวจ",
    totalDocuments: "ทั้งหมด",
    documentsUnit: "เอกสาร",
    itemsUnit: "รายการ",
  },
};

const en: typeof th = {
  qualityMetrics: {
    document: "Documents",
    tested: "Tested",
    province: "Province",
    district: "District",
    subdistrict: "Subdistrict",
    vendor: "Vendor",
    footnoteVendor:
      "Showing the first 10 vendors by the sorted column (default: highest purchase volume)",
    footnoteArea:
      "Showing the first 10 areas by the sorted column (default: highest DRC)",
    footnoteRiskColor:
      "Table colors are an initial watch threshold for each metric's average.",
    riskTable: {
      title: "Raw material quality",
      description:
        "Average quality risk table, by province, district, and subdistrict",
    },
  },
  testingOverview: {
    title: "Testing",
    description: "Coverage of each test against all purchase documents",
    modeOverview: "All tests",
    modeFactory: "By factory",
    modeVendor: "By vendor",
    testName: "Test",
    coverage: "Coverage",
    inspectedCount: "Inspected",
    average: "Average per document",
    tested: "Tested",
    totalDocuments: "Total",
    documentsUnit: "documents",
    itemsUnit: "items",
  },
};

export const quality = { th, en };
