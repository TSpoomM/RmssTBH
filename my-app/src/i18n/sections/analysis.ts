// The custom analysis page: metrics, presets and the chart editor. English is typed by the Thai text, so a missing key fails to compile.
const th = {
  analysis: {
    measures: {
      volume: "ปริมาณการรับยาง",
      drc: "%DRC เฉลี่ย",
      dependency: "สัดส่วนผู้ขายอันดับ 1",
      coverage: "ความครอบคลุมการตรวจ",
      testAverage: "ค่าเฉลี่ยผลตรวจ",
    },
    dimensions: {
      month: "ช่วงเวลา",
      factory: "โรงงาน",
      material: "ประเภทยาง",
      region: "ภาค",
      province: "จังหวัด",
      district: "อำเภอ",
      vendor: "ผู้ขาย",
      test: "รายการตรวจ",
    },
    chartTypes: {
      line: "กราฟเส้น",
      column: "แท่งตั้ง",
      bar: "แท่งนอน",
      pie: "วงกลม",
      table: "ตาราง",
      kpi: "ตัวเลขสรุป",
    },
    summaries: {
      latest: (period: string) => `${period}ล่าสุด`,
      average: (period: string) => `เฉลี่ยต่อ${period}`,
      averageAll: "ค่าเฉลี่ยทั้งช่วง",
      total: "รวมทั้งช่วง",
    },
    periods: { month: "เดือน", quarter: "ไตรมาส", year: "ปี" },
    splits: {
      factory: "แยกตามโรงงาน",
      material: "แยกตามประเภทยาง",
      test: "แยกตามรายการตรวจ",
      total: "รวมเป็นเส้นเดียว",
      year: "เทียบรายปี (เดือนต่อเดือน)",
    },
    sorts: { desc: "มากไปน้อย", asc: "น้อยไปมาก", name: "ตามชื่อ" },
    heights: { sm: "เตี้ย", md: "ปกติ", lg: "สูง" },
    spans: { 2: "1/3", 3: "ครึ่งหนึ่ง", 4: "2/3", 6: "เต็มแถว" },
    metrics: {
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
        description:
          "สัดส่วนเที่ยวที่มีผลตรวจ DRC และรายการอื่น ของแต่ละโรงงาน",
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
    },
    workspaceBar: {
      title: "มุมมองวิเคราะห์ของคุณ",
      subtitleEmpty: "เพิ่มกราฟเอง หรือเริ่มจากชุดกราฟสำเร็จรูป",
      subtitle: (count: number, max: number) =>
        `${count} จาก ${max} กราฟ · ลากการ์ดเพื่อจัดลำดับ กดไอคอนฟันเฟืองเพื่อตั้งค่าแต่ละกราฟ`,
      subtitleFull: " · ครบจำนวนแล้ว",
      clearAll: "ล้างทั้งหมด",
      addChart: "เพิ่มกราฟ",
      addPreset: "เพิ่มชุดกราฟ",
      presetAdded: (count: number) => `เพิ่ม ${count} กราฟ`,
    },
    emptyState: {
      title: "เริ่มสร้างมุมมองวิเคราะห์",
      description:
        "เลือกชุดเริ่มต้นด้านล่างเพื่อวางกราฟให้ทันที หรือกด “เพิ่มกราฟ” ด้านบน แล้วตั้งค่า จัดลำดับ และบันทึกเป็นมุมมองไว้ใช้ครั้งต่อไปได้",
      chartsCount: (count: number) => `${count} กราฟ`,
    },
    editor: {
      createTitle: "สร้างกราฟใหม่",
      editTitle: "ตั้งค่ากราฟ",
      close: "ปิด",
      cancel: "ยกเลิก",
      add: "เพิ่มกราฟ",
      save: "บันทึก",
      dataSection: "ข้อมูล",
      displaySection: "การแสดงผล",
      filterSection: "ตัวกรองเฉพาะกราฟนี้",
      filterHint:
        "ช่องที่เลือกจะใช้แทนตัวกรองด้านบนของหน้า ช่องที่ว่างไว้จะตามตัวกรองของหน้า",
      layoutSection: "ขนาด",
      measure: "ดูค่าอะไร",
      dimension: "เทียบตามอะไร",
      chartType: "รูปแบบกราฟ",
      title: "ชื่อกราฟ",
      limitRanking: "จำนวนรายการ",
      limitSeries: "จำนวนเส้นสูงสุด",
      limitOption: (count: number) => `${count} รายการ`,
      sort: "เรียงลำดับ",
      period: "ช่วงเวลา",
      split: "เส้นกราฟ",
      summary: "ตัวเลขสรุป",
      dataLabels: "แสดงค่าบนกราฟ",
      averageLine: "แสดงเส้นค่าเฉลี่ย",
      target: "เส้นเป้าหมาย",
      targetPlaceholder: "ไม่มี",
      factories: "โรงงาน",
      allFactories: "ตามตัวกรองของหน้า",
      materials: "ประเภทยาง",
      allMaterials: "ตามตัวกรองของหน้า",
      fromDate: "ตั้งแต่วันที่",
      toDate: "ถึงวันที่",
      followPage: "ตามหน้า",
      clearFilter: "ล้างตัวกรองของกราฟนี้",
      width: "ความกว้าง",
      height: "ความสูง",
      axesKpi: "ค่าที่แสดง",
      axesPie: "ชิ้นกราฟ / ค่า",
      axesTable: "แถว / ค่า",
      axesChart: "แนวนอน / แนวตั้ง",
      selected: (count: number) => `เลือก ${count} รายการ`,
    },
    widgetCard: {
      chartTypeAriaLabel: "รูปแบบกราฟ",
      dragHandle: "ลากเพื่อย้าย หรือกดลูกศรซ้าย/ขวา",
      settings: "ตั้งค่ากราฟนี้",
      duplicate: "ทำสำเนา",
      remove: "ลบกราฟนี้",
      loading: "กำลังโหลดกราฟ…",
      loadFailed: "โหลดข้อมูลตัวชี้วัดนี้ไม่สำเร็จ",
      filtered: "มีตัวกรองเฉพาะ",
      average: "เฉลี่ย",
      target: "เป้า",
      top: (count: number) => `Top ${count}`,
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
      month: "ช่วงเวลา",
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

const en: typeof th = {
  analysis: {
    measures: {
      volume: "Purchase volume",
      drc: "Average %DRC",
      dependency: "Top vendor share",
      coverage: "Test coverage",
      testAverage: "Average test result",
    },
    dimensions: {
      month: "Time",
      factory: "Factory",
      material: "Rubber type",
      region: "Region",
      province: "Province",
      district: "District",
      vendor: "Vendor",
      test: "Test",
    },
    chartTypes: {
      line: "Line",
      column: "Column",
      bar: "Bar",
      pie: "Pie",
      table: "Table",
      kpi: "Summary number",
    },
    summaries: {
      latest: (period) => `Latest ${period}`,
      average: (period) => `Average per ${period}`,
      averageAll: "Average over the range",
      total: "Total over the range",
    },
    periods: { month: "month", quarter: "quarter", year: "year" },
    splits: {
      factory: "By factory",
      material: "By rubber type",
      test: "By test",
      total: "One combined line",
      year: "Year on year (month by month)",
    },
    sorts: { desc: "Highest first", asc: "Lowest first", name: "By name" },
    heights: { sm: "Short", md: "Normal", lg: "Tall" },
    spans: { 2: "1/3", 3: "Half", 4: "2/3", 6: "Full row" },
    metrics: {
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
        description:
          "Share of documents with a result, per test, in each period",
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
    },
    workspaceBar: {
      title: "Your analysis view",
      subtitleEmpty: "Add charts yourself or start from a ready-made set",
      subtitle: (count, max) =>
        `${count} of ${max} charts · Drag cards to reorder, use the gear to set up each chart`,
      subtitleFull: " · Limit reached",
      clearAll: "Clear all",
      addChart: "Add chart",
      addPreset: "Add a chart set",
      presetAdded: (count) => `Add ${count} charts`,
    },
    emptyState: {
      title: "Start building an analysis view",
      description:
        "Pick a starter set below to drop in charts right away, or use “Add chart” above. Then set up, reorder, and save the view for next time.",
      chartsCount: (count) => `${count} charts`,
    },
    editor: {
      createTitle: "Create a chart",
      editTitle: "Chart settings",
      close: "Close",
      cancel: "Cancel",
      add: "Add chart",
      save: "Save",
      dataSection: "Data",
      displaySection: "Display",
      filterSection: "Filter for this chart only",
      filterHint:
        "A field set here replaces the page filter above; empty fields follow the page.",
      layoutSection: "Size",
      measure: "Value",
      dimension: "Compare by",
      chartType: "Chart type",
      title: "Chart title",
      limitRanking: "Items shown",
      limitSeries: "Most lines shown",
      limitOption: (count) => `${count} items`,
      sort: "Sort",
      period: "Period",
      split: "Lines",
      summary: "Summary number",
      dataLabels: "Show values on the chart",
      averageLine: "Show average line",
      target: "Target line",
      targetPlaceholder: "None",
      factories: "Factories",
      allFactories: "Follow the page filter",
      materials: "Rubber types",
      allMaterials: "Follow the page filter",
      fromDate: "From",
      toDate: "To",
      followPage: "Page",
      clearFilter: "Clear this chart's filter",
      width: "Width",
      height: "Height",
      axesKpi: "Value shown",
      axesPie: "Slices / Value",
      axesTable: "Rows / Value",
      axesChart: "Horizontal / Vertical",
      selected: (count) => `${count} selected`,
    },
    widgetCard: {
      chartTypeAriaLabel: "Chart type",
      dragHandle: "Drag to move, or press the left/right arrow keys",
      settings: "Set up this chart",
      duplicate: "Duplicate",
      remove: "Remove this chart",
      loading: "Loading chart…",
      loadFailed: "Could not load this metric",
      filtered: "Own filter",
      average: "Avg",
      target: "Target",
      top: (count) => `Top ${count}`,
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
      month: "Period",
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

export const analysis = { th, en };
