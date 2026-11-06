import { PageModel } from "./models/page.model";
import { SiteConfigModel } from "./models/siteConfig.model";
import { PageRegistryService } from "./services/registry.service";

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
