import { PageModel } from "./models/pages";
import { SiteConfigModel } from "./models/pages";
import { PageRegistryService } from "./services/registry";

const isProduction = process.env.NODE_ENV === "production";

class Application {
  readonly pages: PageRegistryService;
  readonly siteConfig: SiteConfigModel;

  constructor() {
    const pages = [
      new PageModel({
        key: "purchasing",
        href: "/purchasing",
      }),
      new PageModel({
        key: "topVendors",
        href: "/top-vendors",
      }),
      new PageModel({
        key: "drc",
        href: "/drc",
      }),
      new PageModel({
        key: "quality",
        href: "/quality",
      }),
      new PageModel({
        key: "risk",
        href: "/risk",
      }),
      new PageModel({
        key: "analysis",
        href: "/analysis",
        group: "tools",
      }),
      new PageModel({
        key: "reports",
        href: "/reports",
        group: "tools",
      }),
      new PageModel({
        key: "storage",
        href: "/storage",
        group: "tools",
      }),
      new PageModel({
        key: "import",
        href: "/import",
        group: "tools",
      }),
      new PageModel({
        key: "logs",
        href: "/logs",
        group: "tools",
      }),
      new PageModel({
        key: "sandbox",
        href: "/sandbox",
        group: "tools",
        devOnly: true,
      }),
    ];

    this.pages = new PageRegistryService(pages);
    this.siteConfig = new SiteConfigModel({
      name: "RMSS-TBH",
      pages: pages.filter((page) => !page.devOnly || !isProduction),
    });
  }
}

export const application = new Application();
