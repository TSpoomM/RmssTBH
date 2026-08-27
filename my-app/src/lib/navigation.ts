import { ChartLine, FlaskConical, House } from "lucide-react";

export type LanguageMode = "th" | "en";

export const navIcons = {
  "/": House,
  "/analysis": ChartLine,
  "/sandbox": FlaskConical,
};

export const navLabels: Record<string, Record<LanguageMode, string>> = {
  "/": {
    th: "แดชบอร์ด",
    en: "Dashboard",
  },
  "/analysis": {
    th: "วิเคราะห์",
    en: "Analysis",
  },
  "/sandbox": {
    th: "ทดลอง",
    en: "Sandbox",
  },
};
