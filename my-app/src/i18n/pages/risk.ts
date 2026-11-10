// The risk page. English is typed by the Thai text, so a missing key fails to compile.
const th = {
  title: "ความเสี่ยงการพึ่งพาผู้ขาย",
  description: "สัดส่วนปริมาณการรับยางของผู้ขายอันดับ 1 ในแต่ละโรงงาน",
  kpiHigh: "ความเสี่ยงสูง",
  kpiMedium: "ความเสี่ยงปานกลาง",
  kpiLow: "ความเสี่ยงต่ำ",
  kpiTopShare: "สัดส่วนผู้ขาย #1 สูงสุด",
  factoryUnit: "โรงงาน",
  trendTitle: "แนวโน้มการพึ่งพาผู้ขายอันดับ 1",
  trendDescription:
    "สัดส่วนปริมาณการรับยางของผู้ขายอันดับ 1 ของแต่ละโรงงานในแต่ละเดือน",
  trendSeriesLabel: "สัดส่วนผู้ขาย #1",
  trendYAxis: "% ของปริมาณโรงงาน",
  plotLineHigh: "สูง 50%",
  plotLineMedium: "ปานกลาง 30%",
  tableTitle: "ความเสี่ยงการพึ่งพาผู้ขายรายใหญ่ระดับโรงงาน",
  tableDescription:
    "ภาพรวมทั้งช่วงข้อมูล: ผู้ขายอันดับ 1 และสัดส่วนปริมาณการรับยางของแต่ละโรงงาน",
  tableFactory: "โรงงาน",
  tableTopVendor: "ผู้ขายอันดับ 1",
  tableTopVendorShare: "สัดส่วนผู้ขาย #1",
  tableRiskLevel: "ระดับความเสี่ยง",
  riskLow: "ต่ำ",
  riskMedium: "ปานกลาง",
  riskHigh: "สูง",
  footnote:
    "โรงงานที่มีสัดส่วนผู้ขาย Top-1 ตั้งแต่ 50% ขึ้นไป มีความเสี่ยงสูง เพราะพึ่งพาผู้ขายรายใหญ่เกินครึ่งหนึ่งของปริมาณการรับยางโรงงาน",
};

const en: typeof th = {
  title: "Vendor Dependency Risk",
  description: "Share of purchase volume from each factory's #1 vendor",
  kpiHigh: "High risk",
  kpiMedium: "Medium risk",
  kpiLow: "Low risk",
  kpiTopShare: "Highest #1 vendor share",
  factoryUnit: "factories",
  trendTitle: "#1 vendor dependency trend",
  trendDescription: "Monthly purchase volume share of each factory's #1 vendor",
  trendSeriesLabel: "#1 vendor share",
  trendYAxis: "% of factory volume",
  plotLineHigh: "High 50%",
  plotLineMedium: "Medium 30%",
  tableTitle: "Major-vendor dependency risk by factory",
  tableDescription:
    "Full period overview: the #1 vendor and its purchase volume share for each factory",
  tableFactory: "Factory",
  tableTopVendor: "#1 vendor",
  tableTopVendorShare: "#1 vendor share",
  tableRiskLevel: "Risk level",
  riskLow: "Low",
  riskMedium: "Medium",
  riskHigh: "High",
  footnote:
    "A factory whose #1 vendor holds a 50% share or more is high risk, since it depends on that one vendor for over half its purchase volume.",
};

export const riskPage = { th, en };
