// The analysis page: the ready-made metrics and the page's presets.
// English is typed by the Thai text, so a missing key fails to compile.
const th = {
  metrics: {
    custom: { label: "กราฟที่สร้างเอง", description: "" },
    "volume-monthly": {
      label: "ปริมาณการรับยางตามช่วงเวลา",
      description: "ปริมาณการรับยางแต่ละช่วงเวลา",
    },
    "volume-by-factory": {
      label: "ปริมาณการรับยางรายโรงงาน",
      description: "ปริมาณการรับยางรวมของแต่ละโรงงาน",
    },
    "volume-by-material": {
      label: "ปริมาณการรับยางตามประเภทยาง",
      description: "ปริมาณการรับยางของแต่ละประเภทยาง",
    },
    "volume-by-region": {
      label: "ปริมาณการรับยางตามภาค",
      description: "แหล่งที่มาวัตถุดิบ ตามภาค",
    },
    "volume-by-province": {
      label: "ปริมาณการรับยางตามจังหวัด",
      description: "แหล่งที่มาวัตถุดิบ ตามจังหวัด",
    },
    "volume-by-district": {
      label: "ปริมาณการรับยางตามอำเภอ",
      description: "แหล่งที่มาวัตถุดิบ ตามอำเภอ",
    },
    "volume-by-vendor": {
      label: "ปริมาณการรับยางตามผู้ขาย",
      description: "ปริมาณการรับยางของแต่ละผู้ขาย",
    },
    "drc-monthly": {
      label: "%DRC ตามช่วงเวลา",
      description: "%DRC เฉลี่ยถ่วงน้ำหนักตามปริมาณ แต่ละช่วงเวลา",
    },
    "drc-by-factory": {
      label: "%DRC รายโรงงาน",
      description: "%DRC เฉลี่ยถ่วงน้ำหนักตามปริมาณของแต่ละโรงงาน",
    },
    "drc-by-material": {
      label: "%DRC ตามประเภทยาง",
      description: "%DRC เฉลี่ยถ่วงน้ำหนักตามปริมาณของแต่ละประเภทยาง",
    },
    "drc-by-region": {
      label: "%DRC ตามภาค",
      description: "%DRC เฉลี่ยถ่วงน้ำหนักตามปริมาณของแต่ละภาค",
    },
    "drc-by-province": {
      label: "%DRC ตามจังหวัด",
      description:
        "%DRC เฉลี่ยถ่วงน้ำหนัก เฉพาะจังหวัดที่มีปริมาณการรับยางสูงสุดตามจำนวนที่เลือก",
    },
    "drc-by-district": {
      label: "%DRC ตามอำเภอ",
      description:
        "%DRC เฉลี่ยถ่วงน้ำหนัก เฉพาะอำเภอที่มีปริมาณการรับยางสูงสุดตามจำนวนที่เลือก",
    },
    "drc-by-vendor": {
      label: "%DRC ตามผู้ขาย",
      description:
        "%DRC เฉลี่ยถ่วงน้ำหนัก เฉพาะผู้ขายที่มีปริมาณการรับยางสูงสุดตามจำนวนที่เลือก",
    },
    "vendor-dependency-monthly": {
      label: "สัดส่วนผู้ขายอันดับ 1 ตามช่วงเวลา",
      description: "แนวโน้มการพึ่งพาผู้ขายรายใหญ่สุดของแต่ละโรงงาน",
    },
    "vendor-dependency": {
      label: "สัดส่วนผู้ขายอันดับ 1 รายโรงงาน",
      description:
        "สัดส่วนปริมาณการรับยางที่มาจากผู้ขายรายใหญ่สุดของแต่ละโรงงาน",
    },
    "test-coverage-monthly": {
      label: "ความครอบคลุมการตรวจตามช่วงเวลา",
      description: "สัดส่วนเที่ยวที่มีผลตรวจ แต่ละรายการตรวจ ตามช่วงเวลา",
    },
    "test-coverage": {
      label: "ความครอบคลุมการตรวจตามรายการตรวจ",
      description: "สัดส่วนเที่ยวที่มีผลตรวจ แยกตามรายการตรวจ",
    },
    "test-coverage-by-factory": {
      label: "ความครอบคลุมการตรวจรายโรงงาน",
      description: "สัดส่วนเที่ยวที่มีผลตรวจ DRC และรายการอื่น ของแต่ละโรงงาน",
    },
    "test-coverage-by-vendor": {
      label: "ความครอบคลุมการตรวจตามผู้ขาย",
      description:
        "สัดส่วนเที่ยวที่มีผลตรวจ DRC และรายการอื่น เฉพาะผู้ขายที่มีปริมาณสูงสุดตามจำนวนที่เลือก",
    },
    "test-average": {
      label: "ค่าเฉลี่ยผลตรวจ",
      description: "ค่าเฉลี่ยของแต่ละรายการตรวจ (แต่ละรายการใช้หน่วยต่างกัน)",
    },
    "report-intake-chart": {
      label: "RM Intake Volume (MT)",
      description:
        "ปริมาณรับยางรายเดือนของทุกปี และเส้นค่าเฉลี่ยของปีก่อนหน้า (ไม่ใช้ช่วงวันที่)",
    },
    "report-intake-history": {
      label: "Intake / Received Volume History",
      description:
        "ตันรายเดือนของแต่ละปี พร้อมค่าเฉลี่ยและ Median ของปีก่อนหน้า (ไม่ใช้ช่วงวันที่)",
    },
    "report-intake-types": {
      label: "ปีปัจจุบันแยกประเภทยาง",
      description:
        "Non-TNR / TNR / FSC รายเดือนของปีปัจจุบัน และ % เทียบค่าเฉลี่ยกับปีก่อน",
    },
    "report-intake-weeks": {
      label: "รายสัปดาห์ (ปีปัจจุบัน)",
      description: "ตันเฉลี่ยต่อวัน ยอดรวม และวันที่รับยาง ของแต่ละสัปดาห์",
    },
    "report-sourcing-summary": {
      label: "Quantity และ DRC",
      description: "ปริมาณรวม (ตัน) และ %DRC รวม และของแต่ละภาค",
    },
    "report-sourcing-regions": {
      label: "ปริมาณและ %DRC ตามภาค",
      description: "แท่งคือปริมาณ (ตัน) เส้นคือ %DRC ของแต่ละภาค",
    },
    "report-sourcing-suppliers": {
      label: "Top 10 Suppliers",
      description: "ผู้ขาย 10 อันดับแรกตามปริมาณ (กก.) พร้อม %DRC",
    },
    "report-sourcing-provinces": {
      label: "Top 10 Sourcing",
      description: "จังหวัด 10 อันดับแรกตามปริมาณ (กก.) พร้อม %DRC",
    },
  },
  presets: {
    "purchasing-overview": {
      label: "ภาพรวมการรับยาง",
      description: "ปริมาณการรับยางตามช่วงเวลา รายโรงงาน และสัดส่วนประเภทยาง",
    },
    "year-compare": {
      label: "เทียบเดือนต่อเดือน แต่ละปี",
      description:
        "ปริมาณรายเดือนและรายไตรมาส กับ %DRC หนึ่งเส้นต่อหนึ่งปี เทียบเดือนเดียวกันข้ามปี",
    },
    "quality-overview": {
      label: "คุณภาพ และ %DRC",
      description: "%DRC ตามช่วงเวลา รายโรงงาน และความครอบคลุมการตรวจ",
    },
    "vendor-overview": {
      label: "ผู้ขาย และความเสี่ยง",
      description:
        "ผู้ขายรายใหญ่ และการพึ่งพาผู้ขายอันดับ 1 พร้อมเส้นเกณฑ์ 50%",
    },
    "area-overview": {
      label: "แหล่งที่มาวัตถุดิบ",
      description: "ปริมาณและ %DRC ตามจังหวัดและอำเภอ",
    },
    "report-intake": {
      label: "รายงาน: RM Intake",
      description:
        "แบบรายงาน RM Intake: ปริมาณรายเดือนเทียบทุกปี (กราฟและตาราง) แยกประเภทยาง และยอดรวม",
    },
    "report-sourcing": {
      label: "รายงาน: Sourcing & DRC",
      description:
        "แบบรายงาน Sourcing & DRC: ปริมาณ สัดส่วน และ %DRC ตามภาค Top Supplier Top จังหวัด และแผนที่",
    },
    "report-branches": {
      label: "รายงาน: ปริมาณรายสาขา × รายเดือน",
      description:
        "แบบรายงานรายสาขา: ปริมาณแต่ละสาขารายเดือน (กราฟและตาราง) และสัดส่วนสาขา",
    },
    "report-drc": {
      label: "รายงาน: %DRC รายเดือน",
      description:
        "แบบรายงาน %DRC: รายเดือนแยกสาขา (กราฟและตาราง) รายสาขา และแผนที่ตามภาค",
    },
    "report-quality": {
      label: "รายงาน: คุณภาพจากแล็บ",
      description:
        "แบบรายงานคุณภาพ: ค่าเฉลี่ยผลตรวจ ความครอบคลุมการตรวจ และ %DRC ราย Supplier",
    },
  },
};

const en: typeof th = {
  metrics: {
    custom: { label: "Custom chart", description: "" },
    "volume-monthly": {
      label: "Purchase volume over time",
      description: "Purchase volume in each period",
    },
    "volume-by-factory": {
      label: "Purchase volume by factory",
      description: "Total purchase volume of each factory",
    },
    "volume-by-material": {
      label: "Purchase volume by rubber type",
      description: "Purchase volume of each rubber type",
    },
    "volume-by-region": {
      label: "Purchase volume by region",
      description: "Where raw material comes from, by region",
    },
    "volume-by-province": {
      label: "Purchase volume by province",
      description: "Where raw material comes from, by province",
    },
    "volume-by-district": {
      label: "Purchase volume by district",
      description: "Where raw material comes from, by district",
    },
    "volume-by-vendor": {
      label: "Purchase volume by vendor",
      description: "Purchase volume of each vendor",
    },
    "drc-monthly": {
      label: "%DRC over time",
      description: "Volume-weighted average %DRC in each period",
    },
    "drc-by-factory": {
      label: "%DRC by factory",
      description: "Volume-weighted average %DRC of each factory",
    },
    "drc-by-material": {
      label: "%DRC by rubber type",
      description: "Volume-weighted average %DRC of each rubber type",
    },
    "drc-by-region": {
      label: "%DRC by region",
      description: "Volume-weighted %DRC of each region",
    },
    "drc-by-province": {
      label: "%DRC by province",
      description:
        "Volume-weighted %DRC of the highest-volume provinces, as many as chosen",
    },
    "drc-by-district": {
      label: "%DRC by district",
      description:
        "Volume-weighted %DRC of the highest-volume districts, as many as chosen",
    },
    "drc-by-vendor": {
      label: "%DRC by vendor",
      description:
        "Volume-weighted %DRC of the highest-volume vendors, as many as chosen",
    },
    "vendor-dependency-monthly": {
      label: "Top vendor share over time",
      description: "How much each factory depends on its largest vendor",
    },
    "vendor-dependency": {
      label: "Top vendor share by factory",
      description: "Share of each factory's volume from its largest vendor",
    },
    "test-coverage-monthly": {
      label: "Test coverage over time",
      description: "Share of documents with a result, per test, in each period",
    },
    "test-coverage": {
      label: "Test coverage by test",
      description: "Share of documents with a result, by test",
    },
    "test-coverage-by-factory": {
      label: "Test coverage by factory",
      description:
        "Share of each factory's documents tested for DRC and another test",
    },
    "test-coverage-by-vendor": {
      label: "Test coverage by vendor",
      description:
        "Share of documents tested for DRC and another test, for the highest-volume vendors",
    },
    "test-average": {
      label: "Average test results",
      description: "Average of each test (each test uses its own unit)",
    },
    "report-intake-chart": {
      label: "RM Intake Volume (MT)",
      description:
        "Monthly intake of every year, with the earlier years' average (dates not applied)",
    },
    "report-intake-history": {
      label: "Intake / Received Volume History",
      description:
        "Each year's tons by month, with the earlier years' average and median (dates not applied)",
    },
    "report-intake-types": {
      label: "This year by rubber type",
      description:
        "Non-TNR / TNR / FSC by month this year, and % from the average and last year",
    },
    "report-intake-weeks": {
      label: "Weekly (this year)",
      description: "Each week's average tons a day, total and purchase days",
    },
    "report-sourcing-summary": {
      label: "Quantity and DRC",
      description: "Total quantity (tons) and %DRC, overall and by region",
    },
    "report-sourcing-regions": {
      label: "Volume and %DRC by region",
      description: "Bars are tons, the line is each region's %DRC",
    },
    "report-sourcing-suppliers": {
      label: "Top 10 Suppliers",
      description: "The 10 largest suppliers by quantity (kg), with %DRC",
    },
    "report-sourcing-provinces": {
      label: "Top 10 Sourcing",
      description: "The 10 largest provinces by quantity (kg), with %DRC",
    },
  },
  presets: {
    "purchasing-overview": {
      label: "Purchasing overview",
      description: "Volume over time, by factory, and rubber type mix",
    },
    "year-compare": {
      label: "Month by month, each year",
      description:
        "Monthly and quarterly volume and %DRC, one line per year, comparing the same month across years",
    },
    "quality-overview": {
      label: "Quality and %DRC",
      description: "%DRC over time, by factory, and test coverage",
    },
    "vendor-overview": {
      label: "Vendors and risk",
      description:
        "Largest vendors and #1 vendor dependency, with a 50% threshold line",
    },
    "area-overview": {
      label: "Raw material sources",
      description: "Volume and %DRC by province and district",
    },
    "report-intake": {
      label: "Report: RM Intake",
      description:
        "As the RM Intake report: monthly volume across years (chart and table), by rubber type, and the total",
    },
    "report-sourcing": {
      label: "Report: Sourcing & DRC",
      description:
        "As the Sourcing & DRC report: volume, share and %DRC by region, top suppliers, top provinces, and a map",
    },
    "report-branches": {
      label: "Report: Branch volume × month",
      description:
        "As the branch report: each branch's volume by month (chart and table) and branch share",
    },
    "report-drc": {
      label: "Report: Monthly %DRC",
      description:
        "As the %DRC report: monthly by branch (chart and table), by branch, and a map by region",
    },
    "report-quality": {
      label: "Report: Lab quality",
      description:
        "As the quality report: test averages, test coverage, and %DRC by supplier",
    },
  },
};

export const metrics = { th, en };
