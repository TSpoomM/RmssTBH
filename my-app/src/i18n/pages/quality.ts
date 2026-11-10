// The quality page. English is typed by the Thai text, so a missing key fails to compile.
const th = {
  title: "ความครอบคลุมการทดสอบ และ คุณภาพ",
  description:
    "ความครอบคลุมของรายการทดสอบ และค่าเฉลี่ยตัวชี้วัดคุณภาพ แยกตามโรงงาน จังหวัด อำเภอ และผู้ขาย",
  kpiTotalDocuments: "เที่ยวการรับยางทั้งหมด",
  kpiTested: "เที่ยวที่ทดสอบ",
  kpiTestedHint: "มี DRC ที่ใช้ได้ และผลตรวจอื่นที่ไม่ใช่ 0 อย่างน้อย 1 รายการ",
  kpiDrcCoverage: "เที่ยวที่มีผล DRC",
  kpiDrcCoverageHint:
    "เที่ยวที่มีผล DRC ที่ใช้ได้ เทียบกับเที่ยวการรับยางทั้งหมด",
  kpiLowestCoverage: "ครอบคลุมต่ำสุด",
  testingTitle: "ความครอบคลุมการทดสอบ",
  testingTrendTitle: "แนวโน้มความครอบคลุมการทดสอบรายเดือน",
  testingTrendDescription:
    "สัดส่วนเที่ยวที่มีผลทดสอบแต่ละรายการในแต่ละเดือน (%)",
  trendModeLabel: "มุมมอง",
  trendAllTests: "รวมผลทดสอบทุกค่า",
  trendByMaterial: "แยกตามประเภทยาง",
  trendTestLabel: "ค่าทดสอบ",
  qualityTrendTitle: "แนวโน้มค่าคุณภาพเฉลี่ยรายเดือน",
  qualityTrendDescription: "ค่าเฉลี่ยของผลทดสอบทั้ง 8 รายการในแต่ละเดือน",
  testingDescription:
    "ความครอบคลุมของแต่ละรายการทดสอบเทียบกับเที่ยวการรับยางทั้งหมด ภาพรวม รายโรงงาน และรายผู้ขาย",
  riskTitle: "คุณภาพวัตถุดิบ",
  riskDescription: "คุณภาพวัตถุดิบเฉลี่ย แยกตามจังหวัด อำเภอ ตำบล และผู้ขาย",
};

const en: typeof th = {
  title: "Test Coverage & Quality",
  description:
    "Test coverage and average quality metrics, by factory, province, district, and vendor",
  kpiTotalDocuments: "Total purchase documents",
  kpiTested: "Tested documents",
  kpiTestedHint: "Has valid DRC and at least one nonzero other test result",
  kpiDrcCoverage: "Documents with DRC results",
  kpiDrcCoverageHint:
    "Documents with valid DRC results out of all purchase documents",
  kpiLowestCoverage: "Lowest coverage",
  testingTitle: "Test coverage",
  testingTrendTitle: "Monthly test coverage trend",
  testingTrendDescription:
    "Share of purchase documents with each test result by month (%)",
  trendModeLabel: "View",
  trendAllTests: "All test results",
  trendByMaterial: "By rubber type",
  trendTestLabel: "Test",
  qualityTrendTitle: "Monthly average quality trend",
  qualityTrendDescription:
    "Monthly averages for all 8 tests across purchase documents",
  testingDescription:
    "Coverage of each test against all purchase documents, overall, by factory, and by vendor",
  riskTitle: "Raw material quality",
  riskDescription:
    "Average raw material quality, by province, district, subdistrict, and vendor",
};

export const qualityPage = { th, en };
