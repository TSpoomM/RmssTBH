import type { PageKey } from "@/src/core/models/page.model";

// Site-wide text: navigation, loading and shared controls. English is typed by the Thai text, so a missing key fails to compile.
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
      storage: "แนะนำบ่อ",
      analysis: "สร้างมุมมองของคุณ",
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
  select: {
    multiple: (count: number) => `เลือก ${count} รายการ`,
  },
};

const en: typeof th = {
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
      storage: "Suggest Storage",
      analysis: "Custom Your Views",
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
  select: {
    multiple: (count) => `${count} selected`,
  },
};

export const common = { th, en };
