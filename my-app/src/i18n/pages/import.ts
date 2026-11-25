// The import page. English is typed by the Thai text, so a missing key fails to compile.
const th = {
  title: "นำเข้าข้อมูล",
  description: "เพิ่มหรือลบข้อมูลเป็นชุด คล้ายประวัติการ commit",
  modesLabel: "ประเภทข้อมูลที่นำเข้า",
  modes: {
    materials: "ข้อมูลการรับยาง",
    materialAreas: "พื้นที่ของ Batch",
    storage: "สต็อกคงเหลือ",
    batchMerges: "ที่มา Batch ปิดบ่อ",
    mergedTests: "ผลแล็บหลังปิดบ่อ",
  },
  upload: {
    add: "เพิ่มชุดข้อมูล",
    help: "เลือกไฟล์ CSV หรือ Excel หนึ่งไฟล์เพื่อเพิ่มเป็นหนึ่ง record",
    fileHint:
      "รองรับไฟล์ CSV หรือ Excel ใช้ Document Date; คอลัมน์ที่ไม่ตรงกับฐานข้อมูลและคอลัมน์ Date จะถูกข้าม ส่วน %DRC จะบันทึกลง DRC",
    choose: "เลือกไฟล์ CSV หรือ Excel",
    commitName: "ชื่อ commit",
    submit: "เพิ่มข้อมูล",
    template: "ดาวน์โหลดหัวคอลัมน์",
    storageAdd: "นำเข้าข้อมูลสต็อกคงเหลือ",
    storageHelp:
      "ไฟล์ใหม่จะแทนที่ข้อมูลสต็อกคงเหลือทั้งหมด เพราะเป็นสต็อก ณ ปัจจุบัน",
    storageHint:
      "รองรับไฟล์ CSV หรือ Excel ต้องมีคอลัมน์ Plant, Storage Location และ Batch โดย Batch ห้ามซ้ำในไฟล์ คอลัมน์ที่ไม่ตรงกับฐานข้อมูลจะถูกข้าม",
    storageSubmit: "แทนที่ข้อมูลสต็อกคงเหลือ",
    storageCurrent: "ข้อมูลปัจจุบัน",
    storageCounts: (rows: string, locations: string) =>
      `${rows} Batch ใน ${locations} บ่อ`,
    storageEmpty: "ยังไม่มีข้อมูลสต็อกคงเหลือ",
    storageConfirm: (rows: string) =>
      `แทนที่ข้อมูลสต็อกคงเหลือเดิม ${rows} แถวด้วยไฟล์นี้ใช่หรือไม่? ข้อมูลเดิมจะถูกลบ`,
    replaceConfirm: (rows: string) =>
      `แทนที่ข้อมูลเดิม ${rows} แถวด้วยไฟล์นี้ใช่หรือไม่? ข้อมูลเดิมจะถูกลบ`,
    closing: {
      materialAreas: {
        add: "นำเข้าพื้นที่ของ Batch",
        help: "ไฟล์รับยางอีกชุดที่มีหัวคอลัมน์เหมือนกัน ใช้เฉพาะจังหวัด อำเภอ ตำบลของแต่ละ Batch แทนพื้นที่ในข้อมูลการรับยาง (ชั่วคราว จนกว่าต้นทางจะแก้ข้อมูล) Batch ที่ไม่มีในไฟล์นี้จะแสดงเป็น N/A ไฟล์ใหม่จะแทนที่ข้อมูลเดิมทั้งหมด",
        hint: "รองรับไฟล์ CSV หรือ Excel ต้องมีคอลัมน์ Batch, Province Name, District Name และ Origin Name คอลัมน์ที่ไม่ตรงกับฐานข้อมูลจะถูกข้าม",
        submit: "แทนที่พื้นที่ของ Batch",
      },
      batchMerges: {
        add: "นำเข้าที่มา Batch ปิดบ่อ",
        help: "Batch เดิมแต่ละตัว (และบ่อที่มา) ถูกรวมเป็น Batch 193 ตัวไหน ไฟล์ใหม่จะแทนที่ข้อมูลเดิมทั้งหมด",
        hint: "รองรับไฟล์ CSV หรือ Excel ต้องมีคอลัมน์ Merged Batch, Original Batch และ Original Batch Quantity คอลัมน์ที่ไม่ตรงกับฐานข้อมูลจะถูกข้าม",
        submit: "แทนที่ข้อมูลที่มา Batch",
      },
      mergedTests: {
        add: "นำเข้าผลแล็บหลังปิดบ่อ",
        help: "ค่าคุณภาพของ Batch 193 หลังปิดบ่อ ใช้ Sample Number ล่าสุดของแต่ละ Batch ไฟล์ใหม่จะแทนที่ข้อมูลเดิมทั้งหมด",
        hint: "รองรับไฟล์ CSV หรือ Excel ต้องมีคอลัมน์ Batch และ Sample Number คอลัมน์ N/A จะถูกข้าม ส่วน %DRC จะบันทึกลง DRC",
        submit: "แทนที่ผลแล็บหลังปิดบ่อ",
      },
    },
    closingCounts: (rows: string, batches: string) =>
      `${rows} แถว · ${batches} Batch`,
    closingEmpty: "ยังไม่มีข้อมูล",
    closingMissing:
      "ยังไม่มีตารางในฐานข้อมูล กรุณา run sql/2026-11-11-pond-closing.sql",
  },
  progress: {
    title: "สถานะการนำเข้าข้อมูล",
    uploading: "กำลังส่งไฟล์",
    reading: "กำลังอ่านไฟล์",
    validating: "กำลังตรวจข้อมูล",
    saving: "กำลังบันทึกข้อมูล",
    success: "นำเข้าข้อมูลสำเร็จ",
    skipped: (rows: string) =>
      `ข้าม ${rows} แถวที่ซ้ำ — มีอยู่ในระบบแล้ว หรือซ้ำกันในไฟล์ (เก็บแถวล่าสุดไว้) โดยดูจาก Batch, Entry Date และ Time of Entry`,
    error: "นำเข้าข้อมูลไม่สำเร็จ",
    rowsOf: (step: "validating" | "saving", done: number, total: number) =>
      `${step === "saving" ? "บันทึกแล้ว" : "ตรวจแล้ว"} ${done.toLocaleString("th-TH")} / ${total.toLocaleString("th-TH")} แถว`,
    readingHint: "ไฟล์ใหญ่อาจใช้เวลาอ่านสักครู่ ระบบยังทำงานอยู่",
    elapsed: (time: string) => `ใช้เวลา ${time}`,
    left: (time: string) => `เหลือประมาณ ${time}`,
    close: "ปิด",
    networkError: "เชื่อมต่อกับเซิร์ฟเวอร์ไม่ได้ กรุณาลองใหม่",
  },
  history: {
    title: "ประวัติชุดข้อมูล",
    clean: "ล้างข้อมูล",
    selectAll: "เลือกทั้งหมดในหน้านี้",
    selected: (count: number) => `เลือก ${count} ชุด`,
    remove: "ลบชุดที่เลือก",
    empty: "ยังไม่มีชุดข้อมูล",
    previous: "ก่อนหน้า",
    next: "ถัดไป",
    confirm: (count: number) =>
      `ลบ ${count} ชุดข้อมูลและข้อมูลทั้งหมดในแต่ละชุดใช่หรือไม่? การลบย้อนกลับไม่ได้`,
    deleted: (count: number) => `ลบแล้ว ${count} ชุด`,
    deleteFailed: "ลบชุดข้อมูลไม่สำเร็จ",
  },
  cleaning: {
    title: "ล้างข้อมูลรายการยกเลิก",
    rule: "รายการที่ Batch จังหวัด และอำเภอเดียวกันถือเป็นกลุ่มเดียวกัน กลุ่มที่บวกลบแล้วเป็น 0 จะถูกลบทั้งกลุ่ม และรายการติดลบจะหักล้างกับรายการบวกที่มีปริมาณและน้ำหนักเท่ากัน รวมถึง Batch 193 จากการปิดบ่อด้วย",
    loading: "กำลังตรวจสอบข้อมูล…",
    cleaning: "กำลังลบรายการที่หักล้างกัน…",
    duplicates: "Batch ซ้ำ (จังหวัด/อำเภอเดียวกัน)",
    signs: "รายการบวก / ลบ ในกลุ่มที่ซ้ำ",
    withCancellations: "กลุ่มที่มีรายการยกเลิก",
    fullyCancelled: "กลุ่มที่หักล้างกันหมด (รวมเป็น 0)",
    paired: "รายการที่จับคู่หักล้างกัน",
    removable: "จะลบทั้งหมด",
    groups: (count: string) => `${count} กลุ่ม`,
    lines: (count: string) => `${count} รายการ`,
    groupLines: (groups: string, lines: string) =>
      `${groups} กลุ่ม · ${lines} รายการ`,
    plusMinus: (plus: string, minus: string) => `+${plus} / −${minus}`,
    nothing: "ไม่มีรายการที่ต้องล้าง ข้อมูลสะอาดแล้ว",
    allCancelled: "รายการติดลบทั้งหมดหักล้างกันได้ครบ",
    remaining: (count: string) =>
      `เหลือรายการติดลบ ${count} รายการที่หักล้างไม่หมด จะยังถูกนำมาบวกลบในการคำนวณ %DRC`,
    warning: "การลบย้อนกลับไม่ได้ ต้องนำเข้าไฟล์ใหม่หากต้องการข้อมูลเดิม",
    clean: (count: string) => `ลบ ${count} รายการ`,
    done: (count: string) => `ลบแล้ว ${count} รายการ`,
    failed: "ล้างข้อมูลไม่สำเร็จ",
    close: "ปิด",
    batches: "รายการ Batch",
    sections: {
      fullyCancelled: {
        title: "หักล้างกันหมด",
        help: "รวมกันเป็น 0 ทุกรายการในกลุ่มจะถูกลบ",
      },
      partiallyCancelled: {
        title: "หักล้างไม่หมด",
        help: "ลบเฉพาะคู่บวก/ลบที่เท่ากัน รายการที่เหลือยังใช้คำนวณ",
      },
      uncancelled: {
        title: "ซ้ำแต่ไม่มีการยกเลิก",
        help: "ไม่มีรายการติดลบ คงไว้ทั้งหมด",
      },
    },
  },
  cleaningGroups: {
    groups: (count: string) => `${count} กลุ่ม`,
    loading: "กำลังโหลดรายการ Batch…",
    search: "ค้นหา Batch จังหวัด หรืออำเภอ",
    net: "สุทธิ",
    date: "วันที่",
    enteredAt: "เวลาบันทึก (SAP)",
    vendor: "ผู้ขาย",
    status: "สถานะ",
    removed: "ลบ",
    kept: "คงไว้",
    more: (shown: string, total: string) => `แสดงเพิ่ม (${shown} / ${total})`,
    noMatch: "ไม่พบ Batch ที่ค้นหา",
    failed: "โหลดรายการไม่สำเร็จ",
  },
  // Answers from the upload route (/api/import).
  route: {
    notSameOrigin: "คำขอไม่ได้มาจากหน้าเว็บนี้",
    forbidden: "นำเข้าข้อมูลได้เฉพาะ admin",
    unreadable: "อ่านไฟล์ที่อัปโหลดไม่ได้",
    noFile: "กรุณาเลือกไฟล์ CSV หรือ Excel",
    noCommitName: "กรุณาใส่ชื่อ commit",
    badMode: "โหมดนำเข้าไม่ถูกต้อง",
    failed: "นำเข้าข้อมูลไม่สำเร็จ",
  },
};

const en: typeof th = {
  title: "Import data",
  description: "Add or remove complete data sets, like a commit history",
  modesLabel: "Data to import",
  modes: {
    materials: "Purchase lines",
    materialAreas: "Batch areas",
    storage: "Stock balance",
    batchMerges: "Pond closing batches",
    mergedTests: "Pond closing lab results",
  },
  upload: {
    add: "Add a data set",
    help: "Import one CSV or Excel file as one record",
    fileHint:
      "Supports CSV or Excel. Uses Document Date; unmatched columns and Date are ignored. %DRC maps to DRC.",
    choose: "Choose CSV or Excel file",
    commitName: "Commit name",
    submit: "Add data",
    template: "Download column headers",
    storageAdd: "Import stock balance",
    storageHelp:
      "A new file replaces all storage location data, since it is a snapshot of current stock",
    storageHint:
      "Supports CSV or Excel with Plant, Storage Location and Batch columns; each Batch may appear once. Unmatched columns are ignored.",
    storageSubmit: "Replace storage data",
    storageCurrent: "Current data",
    storageCounts: (rows, locations) =>
      `${rows} batches in ${locations} locations`,
    storageEmpty: "No storage location data yet",
    storageConfirm: (rows) =>
      `Replace the current ${rows} storage rows with this file? The current rows will be deleted.`,
    replaceConfirm: (rows) =>
      `Replace the current ${rows} rows with this file? The current data will be deleted.`,
    closing: {
      materialAreas: {
        add: "Import batch areas",
        help: "A second purchase export with the same columns, used only for each batch's province, district and subdistrict in place of the purchase lines' own (for now, until the source data is fixed). Batches missing from it show as N/A. A new file replaces all current data.",
        hint: "Supports CSV or Excel with Batch, Province Name, District Name and Origin Name columns. Unmatched columns are ignored.",
        submit: "Replace batch areas",
      },
      batchMerges: {
        add: "Import pond closing batches",
        help: "Which original batches (and storage locations) went into each 193 batch. A new file replaces all current data.",
        hint: "Supports CSV or Excel with Merged Batch, Original Batch and Original Batch Quantity columns. Unmatched columns are ignored.",
        submit: "Replace batch sources",
      },
      mergedTests: {
        add: "Import pond closing lab results",
        help: "Quality of the 193 batches after closing; each batch uses its latest Sample Number. A new file replaces all current data.",
        hint: "Supports CSV or Excel with Batch and Sample Number columns. N/A columns are ignored; %DRC maps to DRC.",
        submit: "Replace lab results",
      },
    },
    closingCounts: (rows, batches) => `${rows} rows · ${batches} batches`,
    closingEmpty: "No data yet",
    closingMissing:
      "The table does not exist yet. Run sql/2026-11-11-pond-closing.sql first.",
  },
  progress: {
    title: "Import status",
    uploading: "Uploading file",
    reading: "Reading file",
    validating: "Checking data",
    saving: "Saving data",
    success: "Import complete",
    skipped: (rows) =>
      `Skipped ${rows} repeated rows — already imported, or repeated in the file (the last copy is kept) — matched by Batch, Entry Date and Time of Entry`,
    error: "Import failed",
    rowsOf: (step, done, total) =>
      `${step === "saving" ? "Saved" : "Checked"} ${done.toLocaleString("en-US")} / ${total.toLocaleString("en-US")} rows`,
    readingHint:
      "Large files take a while to read; the import is still running.",
    elapsed: (time) => `Elapsed ${time}`,
    left: (time) => `about ${time} left`,
    close: "Close",
    networkError: "Could not connect to the server. Please try again.",
  },
  history: {
    title: "Data set history",
    clean: "Data cleaning",
    selectAll: "Select all on this page",
    selected: (count) => `${count} sets selected`,
    remove: "Delete selected",
    empty: "No data sets yet",
    previous: "Previous",
    next: "Next",
    confirm: (count) =>
      `Delete ${count} data sets and all their data? This cannot be undone.`,
    deleted: (count) => `Deleted ${count} data sets`,
    deleteFailed: "Could not delete data sets",
  },
  cleaning: {
    title: "Clean cancelled lines",
    rule: "Lines with the same Batch, province and district form one group. Groups that net to 0 are removed entirely, and each negative line cancels a positive line of the same quantity and weight. Merged 193 batches from closing a pond are cleaned the same way.",
    loading: "Checking data…",
    cleaning: "Removing cancelled lines…",
    duplicates: "Repeated batches (same province/district)",
    signs: "Positive / negative lines in repeated groups",
    withCancellations: "Groups with cancellations",
    fullyCancelled: "Groups that fully cancel (net 0)",
    paired: "Lines cancelled in pairs",
    removable: "Total to remove",
    groups: (count) => `${count} groups`,
    lines: (count) => `${count} lines`,
    groupLines: (groups, lines) => `${groups} groups · ${lines} lines`,
    plusMinus: (plus, minus) => `+${plus} / −${minus}`,
    nothing: "Nothing to clean. The data is already clean.",
    allCancelled: "Every negative line cancels out.",
    remaining: (count) =>
      `${count} negative lines do not fully cancel and are still netted in %DRC.`,
    warning: "This cannot be undone; re-import the file to restore the lines.",
    clean: (count) => `Remove ${count} lines`,
    done: (count) => `Removed ${count} lines`,
    failed: "Could not clean the data",
    close: "Close",
    batches: "Batches",
    sections: {
      fullyCancelled: {
        title: "Fully cancelled",
        help: "Nets to 0; every line in the group is removed",
      },
      partiallyCancelled: {
        title: "Partly cancelled",
        help: "Only matching +/− pairs are removed; the rest still count",
      },
      uncancelled: {
        title: "Repeated without cancellation",
        help: "No negative lines; every line is kept",
      },
    },
  },
  cleaningGroups: {
    groups: (count) => `${count} groups`,
    loading: "Loading batches…",
    search: "Search batch, province or district",
    net: "Net",
    date: "Date",
    enteredAt: "Entered (SAP)",
    vendor: "Vendor",
    status: "Status",
    removed: "Remove",
    kept: "Keep",
    more: (shown, total) => `Show more (${shown} / ${total})`,
    noMatch: "No matching batch",
    failed: "Could not load batches",
  },
  route: {
    notSameOrigin: "The request did not come from this site",
    forbidden: "Only admins can import data",
    unreadable: "Could not read the uploaded file",
    noFile: "Choose a CSV or Excel file",
    noCommitName: "Enter a commit name",
    badMode: "Unknown import mode",
    failed: "Import failed",
  },
};

export const importPage = { th, en };
