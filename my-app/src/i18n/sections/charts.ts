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
    chartType: {
      label: "รูปแบบกราฟ",
      line: "กราฟเส้น",
      spline: "กราฟเส้นโค้ง",
      area: "กราฟพื้นที่",
      stackedArea: "กราฟพื้นที่ซ้อน (ดูยอดรวม)",
      column: "กราฟแท่งตั้ง",
      stackedColumn: "กราฟแท่งตั้งซ้อน (ดูยอดรวม)",
      bar: "กราฟแท่งนอน",
      dot: "จุดเทียบค่าเฉลี่ย (ซูมช่วงค่า)",
      pie: "กราฟวงกลม",
      donut: "กราฟโดนัท",
      stacked: "แท่งซ้อน",
      percent: "แท่งซ้อน 100% (ดูสัดส่วน)",
      grouped: "แท่งเรียงคู่",
    },
  },
  drcBreakdown: {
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
    modeRegion: "ภาค",
    modeProvince: "จังหวัด",
    modeDistrict: "อำเภอ",
    modeSubdistrict: "ตำบล",
    ariaLabel: "โหมดการจัดอันดับ",
    description: "เรียงตามปริมาณการรับยางรวม แยกสีตามประเภทยาง (ตัน)",
    title: (mode: string, count: number) => `${count} อันดับ${mode}สูงสุด`,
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
    chartType: {
      label: "Chart type",
      line: "Line",
      spline: "Smooth line",
      area: "Area",
      stackedArea: "Stacked area (totals)",
      column: "Column",
      stackedColumn: "Stacked column (totals)",
      bar: "Bar",
      dot: "Dots against the average (zoomed)",
      pie: "Pie",
      donut: "Donut",
      stacked: "Stacked",
      percent: "100% stacked (shares)",
      grouped: "Grouped",
    },
  },
  drcBreakdown: {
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
    modeRegion: "Regions",
    modeProvince: "Provinces",
    modeDistrict: "Districts",
    modeSubdistrict: "Subdistricts",
    ariaLabel: "Ranking mode",
    description:
      "Sorted by total purchase volume, colored by rubber type (tons)",
    title: (mode, count) => `Top ${count} ${mode} by volume`,
  },
};

export const charts = { th, en };
