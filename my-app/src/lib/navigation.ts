import {
  ChartLine,
  Droplets,
  FlaskConical,
  FileUp,
  ShieldCheck,
  ShoppingCart,
  TriangleAlert,
  Trophy,
} from "lucide-react";

export type LanguageMode = "th" | "en";

export const navIcons = {
  "/purchasing": ShoppingCart,
  "/top-vendors": Trophy,
  "/drc": Droplets,
  "/quality": ShieldCheck,
  "/risk": TriangleAlert,
  "/analysis": ChartLine,
  "/import": FileUp,
  "/sandbox": FlaskConical,
};

export const navLabels: Record<string, Record<LanguageMode, string>> = {
  "/purchasing": {
    th: "การรับซื้อ",
    en: "Purchasing",
  },
  "/top-vendors": {
    th: "TOP 10",
    en: "Top 10",
  },
  "/drc": {
    th: "%DRC",
    en: "%DRC",
  },
  "/quality": {
    th: "การทดสอบ และ คุณภาพ",
    en: "Testing & Quality",
  },
  "/risk": {
    th: "ความเสี่ยง",
    en: "Risk",
  },
  "/analysis": {
    th: "จัดการ",
    en: "Custom",
  },
  "/import": {
    th: "นำเข้าข้อมูล",
    en: "Import data",
  },
  "/sandbox": {
    th: "ทดลอง",
    en: "Sandbox",
  },
};

export const navGroupLabels: Record<string, Record<LanguageMode, string>> = {
  dashboard: {
    th: "แดชบอร์ด",
    en: "Dashboard",
  },
  tools: {
    th: "เครื่องมือ",
    en: "Tools",
  },
};
