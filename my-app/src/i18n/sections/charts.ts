// Text inside the shared chart components. English is typed by the Thai text, so a missing key fails to compile.
const th = {
  charts: {
    selectAllSeries: "แสดงทุกเส้น",
    deselectAllSeries: "ซ่อนทุกเส้น",
    selectAllStacks: "แสดงทั้งหมด",
    deselectAllStacks: "ซ่อนทั้งหมด",
    shareLabel: "สัดส่วน",
    tonUnit: "ตัน",
    tonSuffix: " ตัน",
    total: "รวม:",
    noData: "ไม่มีข้อมูล",
  },
  drcBreakdown: {
    pieScaleHint:
      "ชิ้นกราฟเรียงตามสัดส่วนปริมาณสุทธิจากมากไปน้อย รายการด้านล่างเรียงตาม %DRC เฉลี่ยถ่วงน้ำหนัก",
    noData: "ไม่มีข้อมูล %DRC",
    defaultBreakdownLabel: "%DRC เฉลี่ยตามประเภทยาง",
    barSeriesName: "%DRC เฉลี่ย",
    barScaleHint:
      "ความยาวแถบแสดง %DRC บนสเกล 0–100 ปริมาณสุทธิอยู่ในรายละเอียดเมื่อนำเมาส์ชี้",
  },
  trendChartCard: {
    metricSelectLabel: "ตัวชี้วัด",
    noData: "ไม่มีข้อมูลรายเดือนตามตัวกรองนี้",
  },
  topRanking: {
    rankSelectLabel: "จำนวนอันดับ",
    rankOption: (count: number) => `Top ${count}`,
    modeVendor: "ผู้ขาย",
    modeProvince: "จังหวัด",
    modeDistrict: "อำเภอ",
    modeSubdistrict: "ตำบล",
    ariaLabel: "โหมดการจัดอันดับ",
    description: "เรียงตามปริมาณการรับยางรวม แยกสีตามประเภทยาง (ตัน)",
    title: (mode: string, count: number) => `${count} อันดับ${mode}สูงสุด`,
  },
  topByFactory: {
    tonSuffix: " ตัน",
  },
};

const en: typeof th = {
  charts: {
    selectAllSeries: "Show all lines",
    deselectAllSeries: "Hide all lines",
    selectAllStacks: "Show all",
    deselectAllStacks: "Hide all",
    shareLabel: "Share",
    tonUnit: "tons",
    tonSuffix: " tons",
    total: "Total:",
    noData: "No data",
  },
  drcBreakdown: {
    pieScaleHint:
      "Pie slices are ordered by net volume share, largest first. The list below is ranked by volume-weighted average %DRC",
    noData: "No %DRC data",
    defaultBreakdownLabel: "Average %DRC by rubber type",
    barSeriesName: "Average %DRC",
    barScaleHint:
      "Bar length shows %DRC on a 0–100 scale. Hover to see net volume.",
  },
  trendChartCard: {
    metricSelectLabel: "Metric",
    noData: "No monthly data for this filter",
  },
  topRanking: {
    rankSelectLabel: "Number of ranks",
    rankOption: (count) => `Top ${count}`,
    modeVendor: "Vendors",
    modeProvince: "Provinces",
    modeDistrict: "Districts",
    modeSubdistrict: "Subdistricts",
    ariaLabel: "Ranking mode",
    description:
      "Sorted by total purchase volume, colored by rubber type (tons)",
    title: (mode, count) => `Top ${count} ${mode} by volume`,
  },
  topByFactory: {
    tonSuffix: " tons",
  },
};

export const charts = { th, en };
