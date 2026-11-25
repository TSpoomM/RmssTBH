import { purchasingPage } from "./purchasing";
import { topVendorsPage } from "./topVendors";
import { drcPage } from "./drc";
import { qualityPage } from "./quality";
import { riskPage } from "./risk";
import { storagePage } from "./storage";
import { analysisPage } from "./analysis";
import { importPage } from "./import";
import { logsPage } from "./logs";
import { rolesPage } from "./roles";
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
    import: importPage.th,
    logs: logsPage.th,
    roles: rolesPage.th,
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
    import: importPage.en,
    logs: logsPage.en,
    roles: rolesPage.en,
    sandbox: sandboxPage.en,
  },
};
