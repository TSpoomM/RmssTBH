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
        title: "การรับซื้อ",
        href: "/purchasing",
      }),
      new PageModel({
        key: "topVendors",
        title: "TOP 10",
        href: "/top-vendors",
      }),
      new PageModel({
        key: "drc",
        title: "%DRC",
        href: "/drc",
      }),
      new PageModel({
        key: "quality",
        title: "ความครอบคลุมการทดสอบ และ คุณภาพ",
        href: "/quality",
      }),
      new PageModel({
        key: "risk",
        title: "ความเสี่ยงการพึ่งพาผู้ขาย",
        href: "/risk",
      }),
      new PageModel({
        key: "analysis",
        title: "วิเคราะห์ตามต้องการ",
        href: "/analysis",
        group: "tools",
      }),
      new PageModel({
        key: "import",
        title: "นำเข้าข้อมูล",
        href: "/import",
        group: "tools",
      }),
      new PageModel({
        key: "sandbox",
        title: "Sandbox",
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
