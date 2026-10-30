import type { PageKey } from "@/src/core/models/page.model";
import type { LanguageMode } from "@/src/lib/navigation";

const th = {
  site: {
    description:
      "Dashboard วิเคราะห์การรับซื้อวัตถุดิบยาง คุณภาพ และความเสี่ยงการพึ่งพาผู้ขาย",
  },
  sidebar: {
    mainNav: "เมนูหลัก",
    expandMenu: "ขยายเมนู",
    collapseMenu: "ย่อเมนู",
    openMenu: "เปิดเมนู",
    closeMenu: "ปิดเมนู",
    groups: {
      dashboard: "แดชบอร์ด",
      tools: "เครื่องมือ",
    },
    items: {
      purchasing: "การรับซื้อ",
      topVendors: "การจัดอันดับ",
      drc: "%DRC",
      quality: "การทดสอบ และ คุณภาพ",
      risk: "ความเสี่ยง",
      analysis: "จัดการ",
      import: "นำเข้าข้อมูล",
      sandbox: "ทดลอง",
    } satisfies Record<PageKey, string>,
  },
  loading: {
    ariaLabel: "กำลังโหลดข้อมูล…",
  },
  pageHeader: {
    brand: "RMSS Dashboard",
  },
  filterShell: {
    header: {
      title: "ตัวกรองข้อมูล",
      activeCount: (count: number) =>
        `ใช้ตัวกรอง ${count} รายการ ทุกกราฟในหน้านี้โหลดตามตัวกรอง`,
      noFilter:
        "แสดงข้อมูลทั้งหมด เลือกตัวกรองแล้วกด “ตกลง” เพื่อโหลดทุกกราฟในหน้านี้",
      reset: "ล้างตัวกรอง",
    },
    factoryLabel: "โรงงาน",
    allFactories: "ทุกโรงงาน",
    materialLabel: "ประเภทยาง",
    allMaterials: "ทุกประเภทยาง",
    searchMaterial: "ค้นหาประเภทยาง…",
    regionLabel: "ภาค",
    allRegions: "ทุกภาค",
    searchRegion: "ค้นหาภาค…",
    provinceLabel: "จังหวัด",
    allProvinces: "ทุกจังหวัด",
    searchProvince: "ค้นหาจังหวัด…",
    districtLabel: "อำเภอ",
    allDistricts: "ทุกอำเภอ",
    selectProvinceFirst: "เลือกจังหวัดก่อน",
    searchDistrict: "ค้นหาอำเภอ…",
    subdistrictLabel: "ตำบล",
    allSubdistricts: "ทุกตำบล",
    selectDistrictFirst: "เลือกอำเภอก่อน",
    searchSubdistrict: "ค้นหาตำบล…",
    fromDateLabel: "ตั้งแต่วันที่",
    fromDatePlaceholder: "เริ่มต้นข้อมูล",
    toDateLabel: "ถึงวันที่",
    toDatePlaceholder: "ล่าสุด",
    dateRangeLabel: "ช่วงวันที่",
    dateRangeEmpty: "ไม่มีข้อมูลวันที่",
    quickRange: "ช่วงเวลาด่วน",
    presetAll: "ทั้งหมด",
    presetMonths: (count: number) => `${count} เดือนล่าสุด`,
    dirtyHint: "มีตัวกรองที่ยังไม่ได้กดตกลง",
    discard: "ยกเลิก",
    apply: "ตกลง",
    loadingToast: "กำลังโหลดข้อมูลตามตัวกรอง…",
    selectMultiple: (count: number) => `เลือก ${count} รายการ`,
  },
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
    pieScaleHint: "ชิ้นกราฟเรียงตามสัดส่วนปริมาณสุทธิจากมากไปน้อย รายการด้านล่างเรียงตาม %DRC เฉลี่ยถ่วงน้ำหนัก",
    noData: "ไม่มีข้อมูล %DRC",
    defaultBreakdownLabel: "%DRC เฉลี่ยตามประเภทยาง",
    barSeriesName: "%DRC เฉลี่ย",
    barScaleHint:
      "ความยาวแถบแสดง %DRC บนสเกล 0–100 ปริมาณสุทธิอยู่ในรายละเอียดเมื่อนำเมาส์ชี้",
  },
  qualityMetrics: {
    document: "เอกสาร",
    tested: "ตรวจ",
    province: "จังหวัด",
    district: "อำเภอ",
    subdistrict: "ตำบล",
    vendor: "ผู้ขาย",
    footnoteVendor: "แสดง 10 ผู้ขายแรกตามคอลัมน์ที่เรียง (ค่าเริ่มต้น: ยอดซื้อสูงสุด)",
    footnoteArea: "แสดง 10 พื้นที่แรกตามคอลัมน์ที่เรียง (ค่าเริ่มต้น: DRC สูงสุด)",
    footnoteRiskColor:
      "สีในตารางเป็นเกณฑ์เฝ้าระวังเบื้องต้นของค่าเฉลี่ยแต่ละตัวชี้วัด",
    riskTable: {
      title: "คุณภาพวัตถุดิบ",
      description: "ตารางความเสี่ยงคุณภาพเฉลี่ย แยกตามจังหวัด อำเภอ และตำบล",
    },
  },
  testingOverview: {
    title: "การทดสอบ",
    description:
      "ความครอบคลุมของแต่ละรายการทดสอบเทียบกับเอกสารรับซื้อทั้งหมด",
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
  topByFactory: {
    tonSuffix: " ตัน",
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
    description: "เรียงตามปริมาณรับซื้อรวม แยกสีตามประเภทยาง (ตัน)",
    title: (mode: string, count: number) => `${count} อันดับ${mode}สูงสุด`,
  },
  select: {
    multiple: (count: number) => `เลือก ${count} รายการ`,
  },
  pages: {
    purchasing: {
      title: "การรับซื้อ",
      description:
        "แนวโน้มปริมาณรับซื้อรายเดือน สัดส่วนโรงงาน และแหล่งที่มาวัตถุดิบ",
      kpiTotalVolume: {
        label: "ปริมาณตัน",
        description: "ปริมาณรับซื้อรวม",
        unit: "ตัน",
      },
      kpiVendorCount: {
        label: "ผู้ขาย",
        description: "ผู้ขาย (Vendors)",
        unit: "ราย",
      },
      kpiProvinceCount: {
        label: "จังหวัด",
        description: "แหล่งที่มาวัตถุดิบ",
        unit: "จังหวัด",
      },
      kpiFactoryCount: {
        label: "โรงงาน",
        description: "พื้นที่ดำเนินงาน",
        unit: "โรงงาน",
      },
      trendTitle: "แนวโน้มปริมาณรับซื้อ",
      trendDescription: "ปริมาณรับซื้อรวมรายเดือน หน่วย: ตัน",
      trendByFactory: "แยกโรงงาน",
      trendByMaterial: "แยกตามประเภทยาง",
      trendTotal: "รวมทั้งหมด",
      trendTotalSeriesName: "รวมทุกโรงงาน",
      trendExcludingThungsong: "รวมทุกสาขา ยกเว้น ทุ่งสง",
      tonAxis: "ตัน",
      shareByFactoryTitle: "สัดส่วนตามสาขา",
      shareByFactoryDescription: "สัดส่วนปริมาณรับซื้อรวมของแต่ละสาขา",
      byMaterialTitle: "ปริมาณตามประเภทยาง",
      byMaterialDescription: "ปริมาณรับซื้อรวมของยางแต่ละประเภท (ตัน)",
      provinceTitle: "แหล่งที่มาวัตถุดิบตามจังหวัด",
      provinceDescription: (count: number) =>
        `${count} จังหวัดที่มีปริมาณรับซื้อสูงสุด แยกสีตามประเภทยาง (ตัน)`,
      districtTitle: "แหล่งที่มาวัตถุดิบตามอำเภอ",
      districtDescription: (count: number) =>
        `${count} อำเภอที่มีปริมาณรับซื้อสูงสุด แยกสีตามประเภทยาง (ตัน)`,
      subdistrictTitle: "แหล่งที่มาวัตถุดิบตามตำบล",
      subdistrictDescription: (count: number) =>
        `${count} ตำบลที่มีปริมาณรับซื้อสูงสุด แยกสีตามประเภทยาง (ตัน)`,
    },
    topVendors: {
      title: "Top Rank",
      description:
        "จัดอันดับผู้ขายหรือจังหวัดตามปริมาณรับซื้อสุทธิหลังหักรายการคืน แยกตามประเภทยาง",
      kpiTopVendor: "ผู้ขายอันดับ 1",
      kpiTopVendorShare: (count: number) => `ส่วนแบ่ง Top ${count} ผู้ขาย`,
      kpiTopProvince: "จังหวัดอันดับ 1",
      kpiTopProvinceShare: (count: number) => `ส่วนแบ่ง Top ${count} จังหวัด`,
      kpiShareHint: (part: string, total: string) =>
        `รวม ${part} ตัน จาก ${total} ตัน`,
      pieVendorTitle: (count: number) => `ส่วนแบ่ง Top ${count} ผู้ขาย`,
      pieVendorDescription: (count: number) =>
        `สัดส่วนปริมาณรับซื้อของ Top ${count} เทียบกับผู้ขายรายอื่นทั้งหมด`,
      pieVendorOthers: "ผู้ขายรายอื่น",
      pieProvinceTitle: (count: number) => `ส่วนแบ่ง Top ${count} จังหวัด`,
      pieProvinceDescription: (count: number) =>
        `สัดส่วนปริมาณรับซื้อจาก ${count} จังหวัดแรก เทียบกับจังหวัดอื่นทั้งหมด`,
      pieProvinceOthers: "จังหวัดอื่น",
      byFactoryTitle: (count: number) => `Top ${count} ผู้ขายรายโรงงาน`,
      byFactoryDescription: (count: number) =>
        `ผู้ขาย ${count} อันดับแรกของแต่ละโรงงาน ความยาวแถบเทียบกับอันดับ 1 ของโรงงานนั้น`,
    },
    drc: {
      title: "%DRC",
      trendTitle: "แนวโน้ม %DRC รายเดือน",
      trendDescription: "ค่าเฉลี่ย %DRC ถ่วงน้ำหนักตามปริมาณสุทธิ เลือกดูผู้ขาย 10 อันดับแรก สาขา หรือประเภทยาง",
      byVendorPieDescription: "ผู้ขาย 10 อันดับตามปริมาณสุทธิที่มีผล DRC",
      byFactoryPieDescription: "ค่าเฉลี่ย %DRC ของแต่ละสาขา",
      byMaterialPieDescription: "ค่าเฉลี่ย %DRC ของแต่ละประเภทยาง",
      byProvinceTitle: "%DRC จังหวัด",
      byProvinceDescription: "จังหวัด 10 อันดับตามปริมาณสุทธิที่มีผล DRC",
      byDistrictTitle: "%DRC อำเภอ",
      byDistrictDescription: "อำเภอ 10 อันดับตามปริมาณสุทธิที่มีผล DRC",
      bySubdistrictTitle: "%DRC ตำบล",
      bySubdistrictDescription: "ตำบล 10 อันดับตามปริมาณสุทธิที่มีผล DRC",
      description:
        "%DRC เฉลี่ยถ่วงน้ำหนักตามปริมาณ รายเดือน รายผู้ขาย และรายสาขา",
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
    },
    quality: {
      title: "ความครอบคลุมการทดสอบ และ คุณภาพ",
      description:
        "ความครอบคลุมของรายการทดสอบ และค่าเฉลี่ยตัวชี้วัดคุณภาพ แยกตามโรงงาน จังหวัด อำเภอ และผู้ขาย",
      kpiTotalDocuments: "เอกสารรับซื้อทั้งหมด",
      kpiTested: "เอกสารที่ทดสอบ",
      kpiTestedHint:
        "มี DRC ที่ใช้ได้ และผลตรวจอื่นที่ไม่ใช่ 0 อย่างน้อย 1 รายการ",
      kpiDrcCoverage: "เอกสารที่มีผล DRC",
      kpiDrcCoverageHint:
        "เอกสารที่มีผล DRC ที่ใช้ได้ เทียบกับเอกสารรับซื้อทั้งหมด",
      kpiLowestCoverage: "ครอบคลุมต่ำสุด",
      testingTitle: "ความครอบคลุมการทดสอบ",
      testingTrendTitle: "แนวโน้มความครอบคลุมการทดสอบรายเดือน",
      testingTrendDescription: "สัดส่วนเอกสารที่มีผลทดสอบแต่ละรายการในแต่ละเดือน (%)",
      trendModeLabel: "มุมมอง",
      trendAllTests: "รวมผลทดสอบทุกค่า",
      trendByMaterial: "แยกตามประเภทยาง",
      trendTestLabel: "ค่าทดสอบ",
      qualityTrendTitle: "แนวโน้มค่าคุณภาพเฉลี่ยรายเดือน",
      qualityTrendDescription: "ค่าเฉลี่ยของผลทดสอบทั้ง 8 รายการในแต่ละเดือน",
      testingDescription:
        "ความครอบคลุมของแต่ละรายการทดสอบเทียบกับเอกสารรับซื้อทั้งหมด ภาพรวม รายโรงงาน และรายผู้ขาย",
      riskTitle: "คุณภาพวัตถุดิบ",
      riskDescription: "คุณภาพวัตถุดิบเฉลี่ย แยกตามจังหวัด อำเภอ ตำบล และผู้ขาย",
    },
    risk: {
      title: "ความเสี่ยงการพึ่งพาผู้ขาย",
      description: "สัดส่วนปริมาณรับซื้อของผู้ขายอันดับ 1 ในแต่ละโรงงาน",
      kpiHigh: "ความเสี่ยงสูง",
      kpiMedium: "ความเสี่ยงปานกลาง",
      kpiLow: "ความเสี่ยงต่ำ",
      kpiTopShare: "สัดส่วนผู้ขาย #1 สูงสุด",
      factoryUnit: "โรงงาน",
      trendTitle: "แนวโน้มการพึ่งพาผู้ขายอันดับ 1",
      trendDescription:
        "สัดส่วนปริมาณรับซื้อของผู้ขายอันดับ 1 ของแต่ละโรงงานในแต่ละเดือน",
      trendSeriesLabel: "สัดส่วนผู้ขาย #1",
      trendYAxis: "% ของปริมาณโรงงาน",
      plotLineHigh: "สูง 50%",
      plotLineMedium: "ปานกลาง 30%",
      tableTitle: "ความเสี่ยงการพึ่งพาผู้ขายรายใหญ่ระดับโรงงาน",
      tableDescription:
        "ภาพรวมทั้งช่วงข้อมูล: ผู้ขายอันดับ 1 และสัดส่วนปริมาณรับซื้อของแต่ละโรงงาน",
      tableFactory: "โรงงาน",
      tableTopVendor: "ผู้ขายอันดับ 1",
      tableTopVendorShare: "สัดส่วนผู้ขาย #1",
      tableRiskLevel: "ระดับความเสี่ยง",
      riskLow: "ต่ำ",
      riskMedium: "ปานกลาง",
      riskHigh: "สูง",
      footnote:
        "โรงงานที่มีสัดส่วนผู้ขาย Top-1 ตั้งแต่ 50% ขึ้นไป มีความเสี่ยงสูง เพราะพึ่งพาผู้ขายรายใหญ่เกินครึ่งหนึ่งของปริมาณรับซื้อโรงงาน",
    },
    analysis: {
      title: "วิเคราะห์ตามต้องการ",
      description:
        "เลือกตัวชี้วัดและรูปแบบกราฟเองได้ทั้งหมด แล้วบันทึกเป็นมุมมองไว้ใช้ร่วมกัน",
    },
    import: {
      title: "นำเข้าข้อมูล",
      description: "เพิ่มหรือลบข้อมูลเป็นชุด คล้ายประวัติการ commit",
    },
    sandbox: {
      title: "Sandbox",
    },
  },
  analysis: {
    metricGroups: {
      purchasing: "การรับซื้อ",
      vendor: "ผู้ขาย",
      drc: "%DRC",
      quality: "คุณภาพ",
    },
    chartTypes: {
      line: "กราฟเส้น",
      column: "แท่งตั้ง",
      bar: "แท่งนอน",
      pie: "วงกลม",
      table: "ตาราง",
      kpi: "ตัวเลขสรุป",
    },
    aggregates: {
      sum: "รวมทั้งช่วง",
      avg: "ค่าเฉลี่ย",
      latest: "เดือนล่าสุด",
    },
    metrics: {
      "volume-monthly": {
        label: "ปริมาณรับซื้อรายเดือน",
        description: "ปริมาณรับซื้อแต่ละเดือน แยกตามสาขา",
      },
      "volume-by-factory": {
        label: "ปริมาณรับซื้อรายสาขา",
        description: "ปริมาณรับซื้อรวมของแต่ละสาขา",
      },
      "volume-by-material": {
        label: "ปริมาณรับซื้อตามประเภทยาง",
        description: "สัดส่วนปริมาณรับซื้อของแต่ละประเภทยาง",
      },
      "volume-by-province": {
        label: "ปริมาณรับซื้อตามจังหวัด",
        description: "แหล่งที่มาวัตถุดิบ เรียงตามปริมาณรับซื้อ",
      },
      "volume-by-vendor": {
        label: "ปริมาณรับซื้อตามผู้ขาย",
        description: "ผู้ขาย 10 อันดับแรก เรียงตามปริมาณรับซื้อ",
      },
      "vendor-dependency": {
        label: "สัดส่วนผู้ขายอันดับ 1 รายสาขา",
        description: "สัดส่วนปริมาณรับซื้อที่มาจากผู้ขายรายใหญ่สุดของแต่ละสาขา",
      },
      "vendor-dependency-monthly": {
        label: "สัดส่วนผู้ขายอันดับ 1 รายเดือน",
        description: "แนวโน้มการพึ่งพาผู้ขายรายใหญ่สุดของแต่ละสาขา",
      },
      "drc-monthly": {
        label: "%DRC รายเดือน",
        description: "%DRC เฉลี่ยถ่วงน้ำหนักตามปริมาณ แยกตามสาขา",
      },
      "drc-by-factory": {
        label: "%DRC รายสาขา",
        description: "%DRC เฉลี่ยถ่วงน้ำหนักตามปริมาณของแต่ละสาขา",
      },
      "drc-by-vendor": {
        label: "%DRC รายผู้ขาย",
        description: "%DRC เฉลี่ยถ่วงน้ำหนักของผู้ขาย 10 อันดับแรก",
      },
      "drc-by-province": {
        label: "%DRC รายจังหวัด",
        description: "%DRC เฉลี่ยของจังหวัดที่มีปริมาณรับซื้อสูงสุด",
      },
      "test-coverage": {
        label: "ความครอบคลุมการทดสอบ",
        description: "สัดส่วนเอกสารที่มีผลทดสอบ แยกตามรายการทดสอบ",
      },
      "test-average": {
        label: "ค่าเฉลี่ยผลทดสอบ",
        description:
          "ค่าเฉลี่ยของแต่ละรายการทดสอบ (แต่ละรายการใช้หน่วยต่างกัน)",
      },
    },
    presets: {
      "purchasing-overview": {
        label: "ภาพรวมการรับซื้อ",
        description: "ปริมาณรับซื้อรายเดือน รายสาขา และสัดส่วนประเภทยาง",
      },
      "quality-overview": {
        label: "คุณภาพ และ %DRC",
        description: "%DRC รายเดือน รายสาขา และความครอบคลุมการทดสอบ",
      },
      "vendor-overview": {
        label: "ผู้ขาย และความเสี่ยง",
        description: "ผู้ขายรายใหญ่ และการพึ่งพาผู้ขายอันดับ 1",
      },
    },
    workspaceBar: {
      title: "มุมมองวิเคราะห์ของคุณ",
      subtitleEmpty: "เลือกตัวชี้วัดที่ต้องการ แล้วจัดรูปแบบกราฟเองได้ทั้งหมด",
      subtitle: (count: number, max: number) =>
        `${count} จาก ${max} กราฟ · เลือกตัวชี้วัดและรูปแบบกราฟได้เองในแต่ละใบ`,
      subtitleFull: " · ครบจำนวนแล้ว",
      clearAll: "ล้างทั้งหมด",
      addChart: "เพิ่มกราฟ",
      addChartPlaceholder: "เพิ่มกราฟ…",
    },
    emptyState: {
      title: "เริ่มสร้างมุมมองวิเคราะห์",
      description:
        "เลือกชุดเริ่มต้นด้านล่างเพื่อวางกราฟให้ทันที หรือเพิ่มตัวชี้วัดเองจาก “เพิ่มกราฟ” ด้านบน แล้วสลับรูปแบบกราฟ ย่อ-ขยาย และบันทึกเป็นมุมมองไว้ใช้ครั้งต่อไปได้",
      chartsCount: (count: number) => `${count} กราฟ`,
    },
    widgetCard: {
      metricAriaLabel: "ตัวชี้วัด",
      chartTypeAriaLabel: "รูปแบบกราฟ",
      moveLeft: "ย้ายไปทางซ้าย",
      moveRight: "ย้ายไปทางขวา",
      expand: "ขยายเต็มความกว้าง",
      collapse: "ย่อเป็นครึ่งความกว้าง",
      remove: "ลบกราฟนี้",
      loadFailed: "โหลดข้อมูลตัวชี้วัดนี้ไม่สำเร็จ",
    },
    chartView: {
      noData: "ไม่มีข้อมูลตามตัวกรองนี้",
      fromEntities: (count: number) => `จาก ${count}`,
      entitiesRanking: "รายการ",
      entitiesSeries: "ชุดข้อมูล",
    },
    dataTable: {
      rank: "อันดับ",
      item: "รายการ",
      value: "ค่า",
      valueWithUnit: (unit: string) => `ค่า (${unit})`,
      month: "เดือน",
    },
    savedViews: {
      ariaLabel: "มุมมองที่บันทึกไว้",
      empty: "ยังไม่มีมุมมองที่บันทึกไว้",
      loadPlaceholder: "เลือกมุมมองที่บันทึกไว้",
      viewing: (name: string) => `กำลังดู: ${name}`,
      delete: "ลบ",
      deleteConfirm: "ยืนยันลบ",
      deleteTitle: (name: string) => `ลบมุมมอง ${name}`,
      nameLabel: "ชื่อมุมมองที่จะบันทึก",
      namePlaceholder: "ตั้งชื่อมุมมองนี้",
      save: "บันทึก",
      nameRequiredTitle: "ยังไม่ได้ตั้งชื่อ",
      nameRequiredDescription: "กรุณาตั้งชื่อมุมมองก่อนบันทึก",
      savedTitle: "บันทึกมุมมองแล้ว",
      savedDescription: (name: string) => `ทุกคนที่เปิดหน้านี้จะเห็น “${name}”`,
      deletedTitle: "ลบมุมมองแล้ว",
      deletedDescription: (name: string) => `ลบ “${name}” ออกจากรายการแล้ว`,
    },
    actions: {
      nameRequired: "กรุณาตั้งชื่อมุมมองก่อนบันทึก",
      saveFailed: "บันทึกมุมมองไม่สำเร็จ กรุณาลองอีกครั้ง",
      viewNotFound: "ไม่พบมุมมองที่ต้องการลบ",
      deleteFailed: "ลบมุมมองไม่สำเร็จ กรุณาลองอีกครั้ง",
    },
  },
};

export type Dictionary = typeof th;

const en: Dictionary = {
  site: {
    description:
      "Dashboard for raw rubber purchasing, quality, and vendor dependency risk analysis",
  },
  sidebar: {
    mainNav: "Main menu",
    expandMenu: "Expand menu",
    collapseMenu: "Collapse menu",
    openMenu: "Open menu",
    closeMenu: "Close menu",
    groups: {
      dashboard: "Dashboard",
      tools: "Tools",
    },
    items: {
      purchasing: "Purchasing",
      topVendors: "Top Rank",
      drc: "%DRC",
      quality: "Testing & Quality",
      risk: "Risk",
      analysis: "Custom",
      import: "Import data",
      sandbox: "Sandbox",
    },
  },
  loading: {
    ariaLabel: "Loading data…",
  },
  pageHeader: {
    brand: "RMSS Dashboard",
  },
  filterShell: {
    header: {
      title: "Filters",
      activeCount: (count) =>
        `${count} filter${count === 1 ? "" : "s"} applied · every chart on this page uses them`,
      noFilter:
        "Showing all data. Pick filters and press “Apply” to load every chart on this page.",
      reset: "Reset filters",
    },
    factoryLabel: "Factory",
    allFactories: "All factories",
    materialLabel: "Rubber type",
    allMaterials: "All rubber types",
    searchMaterial: "Search rubber types…",
    regionLabel: "Region",
    allRegions: "All regions",
    searchRegion: "Search regions…",
    provinceLabel: "Province",
    allProvinces: "All provinces",
    searchProvince: "Search provinces…",
    districtLabel: "District",
    allDistricts: "All districts",
    selectProvinceFirst: "Select a province first",
    searchDistrict: "Search districts…",
    subdistrictLabel: "Subdistrict",
    allSubdistricts: "All subdistricts",
    selectDistrictFirst: "Select a district first",
    searchSubdistrict: "Search subdistricts…",
    fromDateLabel: "From date",
    fromDatePlaceholder: "Start of data",
    toDateLabel: "To date",
    toDatePlaceholder: "Latest",
    dateRangeLabel: "Date range",
    dateRangeEmpty: "No dated records",
    quickRange: "Quick range",
    presetAll: "All",
    presetMonths: (count) => `Last ${count} months`,
    dirtyHint: "Filters not yet applied",
    discard: "Discard",
    apply: "Apply",
    loadingToast: "Loading data for this filter…",
    selectMultiple: (count) => `${count} selected`,
  },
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
    pieScaleHint: "Pie slices are ordered by net volume share, largest first. The list below is ranked by volume-weighted average %DRC",
    noData: "No %DRC data",
    defaultBreakdownLabel: "Average %DRC by rubber type",
    barSeriesName: "Average %DRC",
    barScaleHint:
      "Bar length shows %DRC on a 0–100 scale. Hover to see net volume.",
  },
  qualityMetrics: {
    document: "Documents",
    tested: "Tested",
    province: "Province",
    district: "District",
    subdistrict: "Subdistrict",
    vendor: "Vendor",
    footnoteVendor: "Showing the first 10 vendors by the sorted column (default: highest purchase volume)",
    footnoteArea: "Showing the first 10 areas by the sorted column (default: highest DRC)",
    footnoteRiskColor:
      "Table colors are an initial watch threshold for each metric's average.",
    riskTable: {
      title: "Raw material quality",
      description: "Average quality risk table, by province, district, and subdistrict",
    },
  },
  testingOverview: {
    title: "Testing",
    description:
      "Coverage of each test against all purchase documents",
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
  topByFactory: {
    tonSuffix: " tons",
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
  select: {
    multiple: (count) => `${count} selected`,
  },
  pages: {
    purchasing: {
      title: "Purchasing",
      description:
        "Monthly purchase volume trend, factory share, and raw material sources",
      kpiTotalVolume: {
        label: "Tons",
        description: "Total purchase volume",
        unit: "tons",
      },
      kpiVendorCount: {
        label: "Vendors",
        description: "Vendors",
        unit: "vendors",
      },
      kpiProvinceCount: {
        label: "Provinces",
        description: "Raw material sources",
        unit: "provinces",
      },
      kpiFactoryCount: {
        label: "Factories",
        description: "Operating sites",
        unit: "factories",
      },
      trendTitle: "Purchase volume trend",
      trendDescription: "Total monthly purchase volume, in tons",
      trendByFactory: "By factory",
      trendByMaterial: "By rubber type",
      trendTotal: "Total",
      trendTotalSeriesName: "All factories",
      trendExcludingThungsong: "All branches except Thungsong",
      tonAxis: "Tons",
      shareByFactoryTitle: "Share by factory",
      shareByFactoryDescription: "Share of total purchase volume by factory",
      byMaterialTitle: "Volume by rubber type",
      byMaterialDescription: "Total purchase volume by rubber type (tons)",
      provinceTitle: "Raw material sources by province",
      provinceDescription: (count) =>
        `Top ${count} provinces by purchase volume, colored by rubber type (tons)`,
      districtTitle: "Raw material sources by district",
      districtDescription: (count) =>
        `Top ${count} districts by purchase volume, colored by rubber type (tons)`,
      subdistrictTitle: "Raw material sources by subdistrict",
      subdistrictDescription: (count) =>
        `Top ${count} subdistricts by purchase volume, colored by rubber type (tons)`,
    },
    topVendors: {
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
    },
    drc: {
      title: "%DRC",
      trendTitle: "Monthly %DRC trend",
      trendDescription: "Net volume-weighted average %DRC for the top 10 vendors, factories, or rubber types",
      byVendorPieDescription: "Top 10 vendors by net volume with valid DRC results",
      byFactoryPieDescription: "Average %DRC for each factory",
      byMaterialPieDescription: "Average %DRC for each rubber type",
      byProvinceTitle: "%DRC by province",
      byProvinceDescription: "Top 10 provinces by net volume with valid DRC results",
      byDistrictTitle: "%DRC by district",
      byDistrictDescription: "Top 10 districts by net volume with valid DRC results",
      bySubdistrictTitle: "%DRC by subdistrict",
      bySubdistrictDescription: "Top 10 subdistricts by net volume with valid DRC results",
      description:
        "Volume-weighted average %DRC, by month, vendor, and factory",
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
    },
    quality: {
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
      testingTrendDescription: "Share of purchase documents with each test result by month (%)",
      trendModeLabel: "View",
      trendAllTests: "All test results",
      trendByMaterial: "By rubber type",
      trendTestLabel: "Test",
      qualityTrendTitle: "Monthly average quality trend",
      qualityTrendDescription: "Monthly averages for all 8 tests across purchase documents",
      testingDescription:
        "Coverage of each test against all purchase documents, overall, by factory, and by vendor",
      riskTitle: "Raw material quality",
      riskDescription:
        "Average raw material quality, by province, district, subdistrict, and vendor",
    },
    risk: {
      title: "Vendor Dependency Risk",
      description: "Share of purchase volume from each factory's #1 vendor",
      kpiHigh: "High risk",
      kpiMedium: "Medium risk",
      kpiLow: "Low risk",
      kpiTopShare: "Highest #1 vendor share",
      factoryUnit: "factories",
      trendTitle: "#1 vendor dependency trend",
      trendDescription:
        "Monthly purchase volume share of each factory's #1 vendor",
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
    },
    analysis: {
      title: "Custom Analysis",
      description:
        "Pick any metric and chart type yourself, then save the view to share with everyone",
    },
    import: {
      title: "Import data",
      description: "Add or remove complete data sets, like a commit history",
    },
    sandbox: {
      title: "Sandbox",
    },
  },
  analysis: {
    metricGroups: {
      purchasing: "Purchasing",
      vendor: "Vendor",
      drc: "%DRC",
      quality: "Quality",
    },
    chartTypes: {
      line: "Line chart",
      column: "Column chart",
      bar: "Bar chart",
      pie: "Pie chart",
      table: "Table",
      kpi: "Summary number",
    },
    aggregates: {
      sum: "Total for period",
      avg: "Average",
      latest: "Latest month",
    },
    metrics: {
      "volume-monthly": {
        label: "Monthly purchase volume",
        description: "Purchase volume per month, by factory",
      },
      "volume-by-factory": {
        label: "Purchase volume by factory",
        description: "Total purchase volume by factory",
      },
      "volume-by-material": {
        label: "Purchase volume by rubber type",
        description: "Share of purchase volume by rubber type",
      },
      "volume-by-province": {
        label: "Purchase volume by province",
        description: "Raw material sources, ranked by purchase volume",
      },
      "volume-by-vendor": {
        label: "Purchase volume by vendor",
        description: "Top 10 vendors, ranked by purchase volume",
      },
      "vendor-dependency": {
        label: "#1 vendor share by factory",
        description:
          "Share of purchase volume from each factory's largest vendor",
      },
      "vendor-dependency-monthly": {
        label: "#1 vendor share by month",
        description: "Trend of dependency on each factory's largest vendor",
      },
      "drc-monthly": {
        label: "Monthly %DRC",
        description: "Volume-weighted average %DRC, by factory",
      },
      "drc-by-factory": {
        label: "%DRC by factory",
        description: "Volume-weighted average %DRC of each factory",
      },
      "drc-by-vendor": {
        label: "%DRC by vendor",
        description: "Volume-weighted average %DRC of the top 10 vendors",
      },
      "drc-by-province": {
        label: "%DRC by province",
        description: "Average %DRC of the highest-volume provinces",
      },
      "test-coverage": {
        label: "Test coverage",
        description: "Share of documents with a test result, by test",
      },
      "test-average": {
        label: "Average test results",
        description: "Average value of each test (each uses its own unit)",
      },
    },
    presets: {
      "purchasing-overview": {
        label: "Purchasing overview",
        description:
          "Monthly and by-factory purchase volume, and rubber type share",
      },
      "quality-overview": {
        label: "Quality & %DRC",
        description: "Monthly and by-factory %DRC, and test coverage",
      },
      "vendor-overview": {
        label: "Vendors & risk",
        description: "Top vendors, and #1 vendor dependency",
      },
    },
    workspaceBar: {
      title: "Your analysis view",
      subtitleEmpty:
        "Pick the metrics you want, then arrange the charts yourself",
      subtitle: (count, max) =>
        `${count} of ${max} charts · pick the metric and chart type for each one`,
      subtitleFull: " · limit reached",
      clearAll: "Clear all",
      addChart: "Add chart",
      addChartPlaceholder: "Add chart…",
    },
    emptyState: {
      title: "Start building an analysis view",
      description:
        "Pick a starter set below to drop in charts right away, or add metrics yourself from “Add chart” above. Then switch chart types, resize, and save the view for next time.",
      chartsCount: (count) => `${count} charts`,
    },
    widgetCard: {
      metricAriaLabel: "Metric",
      chartTypeAriaLabel: "Chart type",
      moveLeft: "Move left",
      moveRight: "Move right",
      expand: "Expand to full width",
      collapse: "Shrink to half width",
      remove: "Remove this chart",
      loadFailed: "Could not load this metric",
    },
    chartView: {
      noData: "No data for this filter",
      fromEntities: (count) => `From ${count}`,
      entitiesRanking: "items",
      entitiesSeries: "series",
    },
    dataTable: {
      rank: "Rank",
      item: "Item",
      value: "Value",
      valueWithUnit: (unit) => `Value (${unit})`,
      month: "Month",
    },
    savedViews: {
      ariaLabel: "Saved views",
      empty: "No saved views yet",
      loadPlaceholder: "Load a saved view",
      viewing: (name) => `Viewing: ${name}`,
      delete: "Delete",
      deleteConfirm: "Confirm delete",
      deleteTitle: (name) => `Delete view ${name}`,
      nameLabel: "Name for this view",
      namePlaceholder: "Name this view",
      save: "Save",
      nameRequiredTitle: "No name yet",
      nameRequiredDescription: "Please name the view before saving",
      savedTitle: "View saved",
      savedDescription: (name) =>
        `Everyone who opens this page will see “${name}”`,
      deletedTitle: "View deleted",
      deletedDescription: (name) => `Removed “${name}” from the list`,
    },
    actions: {
      nameRequired: "Please name the view before saving",
      saveFailed: "Could not save the view. Please try again.",
      viewNotFound: "Could not find the view to delete",
      deleteFailed: "Could not delete the view. Please try again.",
    },
  },
};

const dictionaries: Record<LanguageMode, Dictionary> = { th, en };

export const getDictionary = (language: LanguageMode): Dictionary =>
  dictionaries[language];
