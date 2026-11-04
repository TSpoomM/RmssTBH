// The drc page. English is typed by the Thai text, so a missing key fails to compile.
const th = {
  title: "%DRC",
  trendTitle: "แนวโน้ม %DRC รายเดือน",
  trendDescription:
    "ค่าเฉลี่ย %DRC ถ่วงน้ำหนักตามปริมาณสุทธิ เลือกดูผู้ขาย 10 อันดับแรก สาขา หรือประเภทยาง",
  byVendorPieDescription: "ผู้ขาย 10 อันดับตามปริมาณสุทธิที่มีผล DRC",
  byFactoryPieDescription: "ค่าเฉลี่ย %DRC ของแต่ละสาขา",
  byMaterialPieDescription: "ค่าเฉลี่ย %DRC ของแต่ละประเภทยาง",
  byProvinceTitle: "%DRC จังหวัด",
  byProvinceDescription: "จังหวัด 10 อันดับตามปริมาณสุทธิที่มีผล DRC",
  byDistrictTitle: "%DRC อำเภอ",
  byDistrictDescription: "อำเภอ 10 อันดับตามปริมาณสุทธิที่มีผล DRC",
  bySubdistrictTitle: "%DRC ตำบล",
  bySubdistrictDescription: "ตำบล 10 อันดับตามปริมาณสุทธิที่มีผล DRC",
  description: "%DRC เฉลี่ยถ่วงน้ำหนักตามปริมาณ รายเดือน รายผู้ขาย และรายสาขา",
  kpiPeriod: "%DRC เฉลี่ยตามช่วงที่เลือก",
  kpiPeriodHint: "เฉลี่ยถ่วงน้ำหนักตามปริมาณทุกสาขา",
  kpiVolume: "ปริมาณที่มีผล DRC",
  kpiVolumeHint: "ปริมาณสุทธิที่ใช้คำนวณ %DRC",
  kpiHighest: "สาขา %DRC เฉลี่ยสูงสุด",
  kpiLowest: "สาขา %DRC เฉลี่ยต่ำสุด",
  byVendorTitle: "%DRC ผู้ขาย",
  byVendorDescription:
    "%DRC เฉลี่ยของผู้ขาย 10 อันดับตามปริมาณสุทธิที่มีผลตรวจ DRC (อันดับอาจต่างจากหน้า Top 10) คลิกเพื่อดูแยกประเภทยาง",
  byVendorHint: "คลิกที่ผู้ขายในกราฟเพื่อดูรายละเอียดตามประเภทยาง",
  byFactoryTitle: "%DRC สาขา",
  byFactoryDescription:
    "%DRC เฉลี่ยถ่วงน้ำหนักรายสาขา คลิกที่สาขาเพื่อดู %DRC แยกตามประเภทยาง",
  byFactoryHint: "คลิกที่สาขาในกราฟเพื่อดูรายละเอียดตามประเภทยาง",
  byMaterialTitle: "%DRC ประเภทยาง",
  byMaterialDescription:
    "%DRC เฉลี่ยถ่วงน้ำหนักรายประเภทยาง คลิกที่ประเภทยางเพื่อดู %DRC ของแต่ละสาขา",
  byMaterialHint: "คลิกที่ประเภทยางในกราฟเพื่อดู %DRC แยกตามสาขา",
  byMaterialBreakdown: "%DRC เฉลี่ยแยกตามสาขา",
};

const en: typeof th = {
  title: "%DRC",
  trendTitle: "Monthly %DRC trend",
  trendDescription:
    "Net volume-weighted average %DRC for the top 10 vendors, factories, or rubber types",
  byVendorPieDescription: "Top 10 vendors by net volume with valid DRC results",
  byFactoryPieDescription: "Average %DRC for each factory",
  byMaterialPieDescription: "Average %DRC for each rubber type",
  byProvinceTitle: "%DRC by province",
  byProvinceDescription:
    "Top 10 provinces by net volume with valid DRC results",
  byDistrictTitle: "%DRC by district",
  byDistrictDescription:
    "Top 10 districts by net volume with valid DRC results",
  bySubdistrictTitle: "%DRC by subdistrict",
  bySubdistrictDescription:
    "Top 10 subdistricts by net volume with valid DRC results",
  description: "Volume-weighted average %DRC, by month, vendor, and factory",
  kpiPeriod: "Average %DRC for selected period",
  kpiPeriodHint: "Volume-weighted across all factories",
  kpiVolume: "Volume with DRC results",
  kpiVolumeHint: "Net volume used to calculate %DRC",
  kpiHighest: "Highest average factory %DRC",
  kpiLowest: "Lowest average factory %DRC",
  byVendorTitle: "%DRC by vendor",
  byVendorDescription:
    "Average %DRC for the 10 vendors with the highest net volume of valid DRC results (rankings may differ from Top 10). Click a vendor for rubber types.",
  byVendorHint:
    "Click a vendor in the chart to see its breakdown by rubber type",
  byFactoryTitle: "%DRC by factory",
  byFactoryDescription:
    "Volume-weighted average %DRC by factory. Click a factory to see %DRC by rubber type.",
  byFactoryHint:
    "Click a factory in the chart to see its breakdown by rubber type",
  byMaterialTitle: "%DRC by rubber type",
  byMaterialDescription:
    "Volume-weighted average %DRC by rubber type. Click a rubber type to see %DRC by factory.",
  byMaterialHint: "Click a rubber type in the chart to see %DRC by factory",
  byMaterialBreakdown: "Average %DRC by factory",
};

export const drcPage = { th, en };
