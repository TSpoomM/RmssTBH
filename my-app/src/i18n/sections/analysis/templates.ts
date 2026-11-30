// The analysis page: saved report templates and their actions.
// English is typed by the Thai text, so a missing key fails to compile.
const th = {
  savedViews: {
    ariaLabel: "แม่แบบรายงาน",
    empty: "ยังไม่มีแม่แบบในกลุ่มนี้",
    loadPlaceholder: "เปิดแม่แบบรายงาน",
    searchPlaceholder: "ค้นหาแม่แบบตามชื่อ…",
    open: "เปิดอยู่",
    viewing: (name: string) => `กำลังดู: ${name}`,
    editing: (name: string) => `กำลังแก้ไข: ${name}`,
    scopeFilter: { shared: "รวม", personal: "ส่วนตัว" },
    groups: {
      all: "ทั้งหมด",
      shared: "แม่แบบรวม",
      personal: "แม่แบบส่วนตัว",
    },
    builtIn: "รวม · แม่แบบมาตรฐาน",
    shared: "รวม · ทุกคนเห็น",
    personal: "ส่วนตัว · เห็นเฉพาะคุณ",
    byYou: "สร้างโดยคุณ",
    by: (name: string) => `สร้างโดย ${name}`,
    readOnly: "แก้ไขหรือลบได้เฉพาะคนที่สร้าง ทำสำเนาเพื่อแก้เป็นของคุณ",
    save: "บันทึก",
    saveTitle: "บันทึกหน้านี้เป็นแม่แบบ หรือบันทึกทับแม่แบบที่เปิดอยู่",
    unsaved: "มีการแก้ไขที่ยังไม่บันทึก",
    copy: "ทำสำเนา",
    newTemplate: "แม่แบบใหม่",
    delete: "ลบ",
    deleteConfirm: "ยืนยันลบ",
    deleteTitle: (name: string) => `ลบแม่แบบ ${name}`,
    copyName: (name: string, count: number) =>
      count > 1 ? `${name} (สำเนา ${count})` : `${name} (สำเนา)`,
    dialog: {
      saveTitle: "บันทึกแม่แบบ",
      copyTitle: "ทำสำเนาแม่แบบ",
      createTitle: "สร้างแม่แบบใหม่",
      target: "บันทึกแบบ",
      overwrite: (name: string) => `บันทึกทับ “${name}”`,
      asNew: "เป็นแม่แบบใหม่",
      start: "เริ่มจาก",
      startBlank: "หน้าว่าง",
      startCurrent: "กราฟที่เห็นตอนนี้",
      name: "ชื่อแม่แบบ",
      namePlaceholder: "ตั้งชื่อแม่แบบ",
      scope: "ใครเห็นแม่แบบนี้",
      sharedHint:
        "แม่แบบรวม: ทุกคนเห็นและเปิดได้ แก้ไขหรือลบได้เฉพาะ admin ขึ้นไป",
      sharedAdminOnly: "สร้างหรือแก้แม่แบบรวมได้เฉพาะ admin ขึ้นไป",
      personalHint: "แม่แบบส่วนตัว: เห็นเฉพาะคุณ",
      notYours: (maker: string | null) =>
        maker
          ? `“${maker}” เป็นคนสร้างแม่แบบนี้ จึงบันทึกทับไม่ได้ บันทึกเป็นแม่แบบใหม่ของคุณแทน`
          : "แม่แบบนี้แก้ไขได้เฉพาะ admin ขึ้นไป บันทึกเป็นแม่แบบใหม่ของคุณแทน",
      submit: "บันทึก",
      cancel: "ยกเลิก",
    },
    nameRequiredTitle: "ยังไม่ได้ตั้งชื่อ",
    nameRequiredDescription: "กรุณาตั้งชื่อแม่แบบก่อนบันทึก",
    createdTitle: "บันทึกแม่แบบแล้ว",
    createdDescription: (name: string) => `เปิด “${name}” ให้แก้ไขต่อได้เลย`,
    updatedTitle: "บันทึกการแก้ไขแล้ว",
    updatedDescription: (name: string) => `อัปเดต “${name}” แล้ว`,
    deletedTitle: "ลบแม่แบบแล้ว",
    deletedDescription: (name: string) => `ลบ “${name}” ออกจากรายการแล้ว`,
  },
  actions: {
    nameRequired: "กรุณาตั้งชื่อมุมมองก่อนบันทึก",
    saveFailed: "บันทึกมุมมองไม่สำเร็จ กรุณาลองอีกครั้ง",
    tooLong:
      "รายงานนี้ยาวเกินกว่าที่บันทึกได้ ลองลดข้อความหรือจำนวนกราฟลงเล็กน้อย",
    viewNotFound: "ไม่พบมุมมองที่ต้องการลบ",
    notYours:
      "แม่แบบส่วนตัวแก้ไขหรือลบได้เฉพาะคนที่สร้าง ส่วนแม่แบบรวมเฉพาะ admin ขึ้นไป ลองทำสำเนาเป็นของคุณแทน",
    sharedAdminOnly:
      "สร้างหรือแก้แม่แบบรวมได้เฉพาะ admin ขึ้นไป บันทึกเป็นแม่แบบส่วนตัวแทน",
    deleteFailed: "ลบมุมมองไม่สำเร็จ กรุณาลองอีกครั้ง",
    nameTaken: (name: string) => `มีแม่แบบชื่อ “${name}” อยู่แล้ว ลองชื่ออื่น`,
  },
};

const en: typeof th = {
  savedViews: {
    ariaLabel: "Report templates",
    empty: "No templates in this group yet",
    loadPlaceholder: "Open a report template",
    searchPlaceholder: "Search templates by name…",
    open: "Open",
    viewing: (name) => `Viewing: ${name}`,
    editing: (name) => `Editing: ${name}`,
    scopeFilter: { shared: "Shared", personal: "Personal" },
    groups: {
      all: "All",
      shared: "Shared templates",
      personal: "Personal templates",
    },
    builtIn: "Shared · standard template",
    shared: "Shared · everyone sees it",
    personal: "Personal · only you see it",
    byYou: "made by you",
    by: (name) => `made by ${name}`,
    readOnly:
      "Only its maker can change or delete it; copy it to make your own",
    save: "Save",
    saveTitle: "Save this page as a template, or over the open one",
    unsaved: "Unsaved changes",
    copy: "Copy",
    newTemplate: "New template",
    delete: "Delete",
    deleteConfirm: "Confirm delete",
    deleteTitle: (name) => `Delete template ${name}`,
    copyName: (name, count) =>
      count > 1 ? `${name} (copy ${count})` : `${name} (copy)`,
    dialog: {
      saveTitle: "Save template",
      copyTitle: "Copy template",
      createTitle: "New template",
      target: "Save as",
      overwrite: (name) => `Over “${name}”`,
      asNew: "A new template",
      start: "Start from",
      startBlank: "A blank page",
      startCurrent: "The charts shown now",
      name: "Template name",
      namePlaceholder: "Name the template",
      scope: "Who sees it",
      sharedHint:
        "Shared: everyone sees and opens it; only admins can change or delete it",
      sharedAdminOnly: "Only admins can make or change shared templates",
      personalHint: "Personal: only you see it",
      notYours: (maker) =>
        maker
          ? `${maker} made this template, so you can't save over it; save it as a new template of your own`
          : "Only admins can change this template; save it as a new template of your own",
      submit: "Save",
      cancel: "Cancel",
    },
    nameRequiredTitle: "No name yet",
    nameRequiredDescription: "Please name the template before saving",
    createdTitle: "Template saved",
    createdDescription: (name) => `Opened “${name}” to keep editing`,
    updatedTitle: "Changes saved",
    updatedDescription: (name) => `Updated “${name}”`,
    deletedTitle: "Template deleted",
    deletedDescription: (name) => `Removed “${name}” from the list`,
  },
  actions: {
    nameRequired: "Please name the view before saving",
    saveFailed: "Could not save the view. Please try again.",
    tooLong: "This report is too long to save; try fewer texts or charts",
    viewNotFound: "Could not find the view to delete",
    notYours:
      "Only its maker can change a personal template, and only admins a shared one; copy it to make your own",
    sharedAdminOnly:
      "Only admins can make or change shared templates; save it as a personal one",
    deleteFailed: "Could not delete the view. Please try again.",
    nameTaken: (name) =>
      `A template called “${name}” already exists; try another name`,
  },
};

export const templates = { th, en };
