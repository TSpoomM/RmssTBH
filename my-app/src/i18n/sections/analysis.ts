// The custom analysis page: metrics, presets and the chart editor. English is typed by the Thai text, so a missing key fails to compile.
const th = {
  analysis: {
    measures: {
      volume: "ปริมาณการรับยาง",
      drc: "%DRC เฉลี่ย",
      dependency: "สัดส่วนผู้ขายอันดับ 1",
      coverage: "ความครอบคลุมการตรวจ",
      testAverage: "ค่าเฉลี่ยผลตรวจ",
      vendorCount: "จำนวนผู้ขาย",
      lineCount: "จำนวนรายการรับ",
      report: "ส่วนของรายงาน",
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
      intakeChart: "RM Intake: กราฟรายเดือนทุกปี",
      intakeHistory: "RM Intake: ตารางประวัติรายเดือน",
      intakeTypes: "RM Intake: แยกประเภทยาง",
      intakeWeeks: "RM Intake: รายสัปดาห์",
      sourcingSummary: "Sourcing: ยอดรวมและรายภาค",
      sourcingRegions: "Sourcing: ปริมาณและ %DRC ตามภาค",
      sourcingSuppliers: "Sourcing: Top 10 Supplier",
      sourcingProvinces: "Sourcing: Top 10 แหล่งที่มา",
    },
    chartTypes: {
      line: "กราฟเส้น",
      column: "แท่งตั้ง",
      bar: "แท่งนอน",
      pie: "วงกลม",
      table: "ตาราง",
      kpi: "ตัวเลขสรุป",
      map: "แผนที่",
      report: "แบบรายงาน",
      combo: "แท่ง + เส้น",
      area: "พื้นที่",
      stacked: "แท่งซ้อน",
      percent: "แท่งซ้อน 100%",
      donut: "โดนัท",
      scatter: "จุดกระจาย",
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
    builder: {
      search: "พิมพ์เพื่อค้นหา…",
      noMatch: "ไม่พบรายการที่ตรงกัน",
      measures: {
        tons: "ปริมาณ (ตัน)",
        drc: "%DRC",
        vendors: "จำนวนผู้ขาย",
        lines: "จำนวนรายการรับ",
      },
      dimensions: {
        month: "รายเดือนต่อเนื่อง",
        quarter: "รายไตรมาส",
        year: "รายปี",
        monthOfYear: "เดือนในรอบปี (เทียบปี)",
        factory: "โรงงาน",
        material: "ประเภทยาง",
        vendor: "ผู้ขาย",
        region: "ภาค",
        province: "จังหวัด",
        district: "อำเภอ",
      },
      groups: { time: "เวลา", thing: "โรงงาน / ยาง / ผู้ขาย", area: "พื้นที่" },
      // What each time choice puts along the axis, so two kinds of months
      // read apart.
      examples: {
        month: "ม.ค. 68, ก.พ. 68, … เรียงตามเวลาจริง",
        quarter: "Q1/68, Q2/68, …",
        year: "2568, 2569, …",
        monthOfYear: "ม.ค.–ธ.ค. รวมทุกปี ใช้เทียบเดือนเดียวกันข้ามปี",
      },
      // A split, as the noun after "แยกตาม".
      splitNames: {
        month: "เดือน",
        quarter: "ไตรมาส",
        year: "ปี",
        monthOfYear: "เดือนในรอบปี",
        factory: "โรงงาน",
        material: "ประเภทยาง",
        vendor: "ผู้ขาย",
        region: "ภาค",
        province: "จังหวัด",
        district: "อำเภอ",
      },
      others: "อื่นๆ",
      title: (measure: string, by: string) => `${measure} ${by}`,
      splitTitle: (split: string) => ` แยกตาม${split}`,
      withTitle: (second: string) => ` และ ${second}`,
      stepChart: "เลือกแบบกราฟ",
      stepX: "แกน X (แนวนอน) – ดูตามอะไร",
      stepY: "แกน Y (แนวตั้ง) – ค่าที่ใช้วัด",
      stepYHint:
        "เพิ่มได้หลายค่าในกราฟเดียว เช่น ปริมาณเป็นแท่ง + %DRC เป็นเส้นบนแกนขวา",
      stepSplit: "แยกเป็นหลายแท่ง/เส้นตาม (ไม่บังคับ)",
      splitHint: "เช่น ปริมาณรายเดือน แยกเป็นเส้นละโรงงาน",
      splitDisabled:
        "แกน Y มีหลายค่าแล้ว จึงแยกไม่ได้ ลบให้เหลือค่าเดียวก่อนถ้าต้องการแยก",
      none: "ไม่แยก",
      value: (index: number) => `ค่าที่ ${index}`,
      addValue: "เพิ่มค่าบนแกน Y",
      removeValue: "ลบค่านี้",
      kinds: { column: "แท่ง", line: "เส้น" },
      axes: { left: "แกนซ้าย", right: "แกนขวา" },
      axesShort: { left: "ซ้าย", right: "ขวา" },
      summaryX: "แกน X",
      summaryY: { left: "แกน Y ซ้าย", right: "แกน Y ขวา" },
      summarySplit: "แยกตาม",
      unavailable: {
        single: "ใช้ได้เมื่อแกน Y มีค่าเดียวและไม่แยก",
        notTime: "ใช้ไม่ได้เมื่อแกน X เป็นเวลา",
        area: "ต้องให้แกน X เป็นภาค จังหวัด หรืออำเภอ",
        additive: "ใช้ได้กับค่าที่รวมกันได้ (ปริมาณ จำนวนรายการ)",
        timeOrMany: "ใช้ได้เมื่อแกน X เป็นเวลา มีหลายค่า หรือแยกเป็นหลายเส้น",
      },
      ownFilter: (text: string) => `กราฟนี้มีตัวกรองของตัวเอง: ${text}`,
      ownFilterClear: "ล้าง ใช้ตัวกรองของหน้าแทน",
      specialGroup: "ตัวชี้วัดพิเศษ (ใช้ได้ทีละค่า)",
      specialHint:
        "ตัวชี้วัดพิเศษคำนวณแบบเฉพาะ เลือกแกน X ได้ตามที่ตัวชี้วัดนั้นมี และผสมกับค่าอื่นไม่ได้",
      readyMade: "ตัวชี้วัดสำเร็จรูปอื่นๆ",
      readyMadeHint:
        "ตัวชี้วัดที่คำนวณพิเศษ (ความครอบคลุมการตรวจ การพึ่งพาผู้ขาย ผลแล็บ และส่วนของรายงาน)",
      backToBuilder: "กลับไปสร้างเอง",
      preview: "ตัวอย่างกราฟ",
      previewHint: "ใช้ตัวกรองของหน้า",
      previewLoading: "กำลังโหลดตัวอย่าง…",
      previewError: "โหลดตัวอย่างไม่สำเร็จ",
      advanced:
        "ตั้งค่าเพิ่มเติม (ชื่อกราฟ จำนวน เรียงลำดับ เส้นเป้าหมาย ขนาด)",
      yearCompareHint: "“เดือนในรอบปี” แล้วแยกตามปี = เทียบเดือนเดียวกันข้ามปี",
    },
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
    workspaceBar: {
      title: "มุมมองวิเคราะห์ของคุณ",
      subtitleEmpty:
        "สร้างแม่แบบรายงาน: 1) เพิ่มกราฟ 2) ตั้งชื่อแล้วกด “บันทึกเป็นรายงาน” 3) ดาวน์โหลดได้ที่หน้ารายงาน",
      subtitle: (count: number, max: number) =>
        `${count} จาก ${max} กราฟ · ลากการ์ดเพื่อจัดลำดับ กดไอคอนฟันเฟืองเพื่อตั้งค่าแต่ละกราฟ`,
      subtitleFull: " · ครบจำนวนแล้ว",
      clearAll: "ล้างทั้งหมด",
      addChart: "เพิ่มกราฟ",
      exportExcel: "ดาวน์โหลด Excel",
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
      year: (year: number) => `ปี ${year}`,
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
      mapUnplaced: (count: number) =>
        `${count} รายการหาตำแหน่งบนแผนที่ไม่พบ (ดูได้ในแบบตาราง)`,
      mapLimit: (count: number) =>
        `แสดง ${count} อันดับแรกตามที่ตั้งไว้ ปรับจำนวนได้ในการตั้งค่ากราฟ`,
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
      ariaLabel: "แม่แบบรายงาน",
      empty: "ยังไม่มีมุมมองที่บันทึกไว้",
      template: "ตัวอย่าง: เริ่มจากรายงานมาตรฐาน",
      savedByPeople: "แม่แบบที่สร้างไว้ (อยู่ในหน้ารายงาน)",
      loadPlaceholder: "เปิดแม่แบบรายงาน",
      viewing: (name: string) => `กำลังดู: ${name}`,
      delete: "ลบ",
      deleteConfirm: "ยืนยันลบ",
      deleteTitle: (name: string) => `ลบมุมมอง ${name}`,
      nameLabel: "ชื่อมุมมองที่จะบันทึก",
      namePlaceholder: "ตั้งชื่อรายงาน",
      save: "บันทึกเป็นรายงาน",
      nameRequiredTitle: "ยังไม่ได้ตั้งชื่อ",
      nameRequiredDescription: "กรุณาตั้งชื่อมุมมองก่อนบันทึก",
      savedTitle: "บันทึกแม่แบบรายงานแล้ว",
      savedDescription: (name: string) =>
        `“${name}” อยู่ในหน้ารายงานแล้ว ดาวน์โหลด Excel ได้ทันที`,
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
      vendorCount: "Number of vendors",
      lineCount: "Number of intake lines",
      report: "Report part",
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
      intakeChart: "RM Intake: monthly chart, every year",
      intakeHistory: "RM Intake: monthly history table",
      intakeTypes: "RM Intake: by rubber type",
      intakeWeeks: "RM Intake: weekly",
      sourcingSummary: "Sourcing: totals and regions",
      sourcingRegions: "Sourcing: volume and %DRC by region",
      sourcingSuppliers: "Sourcing: top 10 suppliers",
      sourcingProvinces: "Sourcing: top 10 sources",
    },
    chartTypes: {
      line: "Line",
      column: "Column",
      bar: "Bar",
      pie: "Pie",
      table: "Table",
      kpi: "Summary number",
      map: "Map",
      report: "Report layout",
      combo: "Bars + line",
      area: "Area",
      stacked: "Stacked column",
      percent: "100% stacked",
      donut: "Donut",
      scatter: "Scatter",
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
    builder: {
      search: "Type to search…",
      noMatch: "Nothing matches",
      measures: {
        tons: "Volume (tons)",
        drc: "%DRC",
        vendors: "Vendors",
        lines: "Intake lines",
      },
      dimensions: {
        month: "Month by month",
        quarter: "By quarter",
        year: "By year",
        monthOfYear: "Month of the year (compare years)",
        factory: "Factory",
        material: "Rubber type",
        vendor: "Vendor",
        region: "Region",
        province: "Province",
        district: "District",
      },
      groups: {
        time: "Time",
        thing: "Factory / rubber / vendor",
        area: "Area",
      },
      examples: {
        month: "Jan 25, Feb 25, … in time order",
        quarter: "Q1/25, Q2/25, …",
        year: "2025, 2026, …",
        monthOfYear:
          "Jan–Dec over every year, to compare the same month across years",
      },
      splitNames: {
        month: "month",
        quarter: "quarter",
        year: "year",
        monthOfYear: "month of the year",
        factory: "factory",
        material: "rubber type",
        vendor: "vendor",
        region: "region",
        province: "province",
        district: "district",
      },
      others: "Others",
      title: (measure, by) => `${measure} ${by}`,
      splitTitle: (split) => ` split by ${split}`,
      withTitle: (second) => ` and ${second}`,
      stepChart: "Chart type",
      stepX: "X axis (across) – what to compare by",
      stepY: "Y axis (up) – the values",
      stepYHint:
        "Add several values to one chart, such as volume as bars and %DRC as a line on the right axis",
      stepSplit: "Split into several bars/lines by (optional)",
      splitHint: "Such as monthly volume, a line per factory",
      splitDisabled:
        "The Y axis has several values, so it cannot be split; remove all but one to split",
      none: "No split",
      value: (index) => `Value ${index}`,
      addValue: "Add a value to the Y axis",
      removeValue: "Remove this value",
      kinds: { column: "Bars", line: "Line" },
      axes: { left: "Left axis", right: "Right axis" },
      axesShort: { left: "Left", right: "Right" },
      summaryX: "X axis",
      summaryY: { left: "Left Y axis", right: "Right Y axis" },
      summarySplit: "Split by",
      unavailable: {
        single: "Needs a single value, not split",
        notTime: "Not with time on the X axis",
        area: "Needs region, province or district on the X axis",
        additive: "Needs a value that adds up (volume, lines)",
        timeOrMany: "Needs time on the X axis, several values, or a split",
      },
      ownFilter: (text) => `This chart has its own filter: ${text}`,
      ownFilterClear: "Clear it, follow the page's filter",
      specialGroup: "Special metric (one at a time)",
      specialHint:
        "Special metrics are calculated their own way: their X axis choices are their own, and they cannot be mixed with other values",
      readyMade: "Other ready-made metrics",
      readyMadeHint:
        "Specially calculated metrics (test coverage, vendor dependency, lab results and report parts)",
      backToBuilder: "Back to building",
      preview: "Preview",
      previewHint: "With the page's filter",
      previewLoading: "Loading the preview…",
      previewError: "The preview could not load",
      advanced: "More settings (title, count, order, target line, size)",
      yearCompareHint:
        "“Month of the year” split by year compares the same month across years",
    },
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
    workspaceBar: {
      title: "Your analysis view",
      subtitleEmpty:
        "Build a report template: 1) add charts 2) name it and press “Save as report” 3) download it on the reports page",
      subtitle: (count, max) =>
        `${count} of ${max} charts · Drag cards to reorder, use the gear to set up each chart`,
      subtitleFull: " · Limit reached",
      clearAll: "Clear all",
      addChart: "Add chart",
      exportExcel: "Download Excel",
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
      year: (year) => `Year ${year}`,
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
      mapUnplaced: (count) =>
        `${count} items could not be placed on the map (see them as a table)`,
      mapLimit: (count) =>
        `Showing the top ${count}, as set; change it in the chart settings`,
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
      ariaLabel: "Report templates",
      empty: "No saved views yet",
      template: "Example: start from a standard report",
      savedByPeople: "Your template (on the reports page)",
      loadPlaceholder: "Open a report template",
      viewing: (name) => `Viewing: ${name}`,
      delete: "Delete",
      deleteConfirm: "Confirm delete",
      deleteTitle: (name) => `Delete view ${name}`,
      nameLabel: "Name for this view",
      namePlaceholder: "Name the report",
      save: "Save as report",
      nameRequiredTitle: "No name yet",
      nameRequiredDescription: "Please name the view before saving",
      savedTitle: "Report template saved",
      savedDescription: (name) =>
        `“${name}” is on the reports page, ready to download as Excel`,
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
