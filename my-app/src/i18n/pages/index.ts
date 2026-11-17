import { purchasingPage } from "./purchasing";
import { topVendorsPage } from "./topVendors";
import { drcPage } from "./drc";
import { qualityPage } from "./quality";
import { riskPage } from "./risk";
import { storagePage } from "./storage";
import { analysisPage } from "./analysis";
import { importPage } from "./import";
import { reportsPage } from "./reports";
import { sandboxPage } from "./sandbox";

// Each page's title and text, keyed like the page registry.
export const pages = {
  th: {
    purchasing: purchasingPage.th,
    topVendors: topVendorsPage.th,
    drc: drcPage.th,
    quality: qualityPage.th,
    risk: riskPage.th,
    storage: storagePage.th,
    analysis: analysisPage.th,
    reports: reportsPage.th,
    import: importPage.th,
    sandbox: sandboxPage.th,
  },
  en: {
    purchasing: purchasingPage.en,
    topVendors: topVendorsPage.en,
    drc: drcPage.en,
    quality: qualityPage.en,
    risk: riskPage.en,
    storage: storagePage.en,
    analysis: analysisPage.en,
    reports: reportsPage.en,
    import: importPage.en,
    sandbox: sandboxPage.en,
  },
};
