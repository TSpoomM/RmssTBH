import { PageModel } from "./models/page.model";
import { SiteConfigModel } from "./models/siteConfig.model";
import { HealthService } from "./services/health.service";
import { LanguageService } from "./services/language.service";
import { PageRegistryService } from "./services/registry.service";
import { UserService } from "./services/user.service";

class Application {
  readonly pages: PageRegistryService;
  readonly siteConfig: SiteConfigModel;
  readonly healthService = new HealthService();
  readonly languageService = new LanguageService();
  readonly userService = new UserService();

  constructor() {
    const pages = [
      new PageModel({
        key: "purchasing",
        title: "การรับซื้อ",
        href: "/purchasing",
        description: "แนวโน้มปริมาณรับซื้อรายเดือน สัดส่วนโรงงาน และแหล่งที่มาวัตถุดิบ",
      }),
      new PageModel({
        key: "topVendors",
        title: "TOP 10",
        href: "/top-vendors",
        description: "10 อันดับผู้ขายหรือจังหวัดที่มีปริมาณรับซื้อสูงสุด และสัดส่วนประเภทยาง",
      }),
      new PageModel({
        key: "drc",
        title: "%DRC",
        href: "/drc",
        description: "%DRC เฉลี่ยถ่วงน้ำหนักตามปริมาณ รายเดือน รายผู้ขาย และรายสาขา",
      }),
      new PageModel({
        key: "quality",
        title: "ความครอบคลุมการทดสอบ และ คุณภาพ",
        href: "/quality",
        description: "ความครอบคลุมของรายการทดสอบ และค่าเฉลี่ยตัวชี้วัดคุณภาพ แยกตามโรงงาน จังหวัด อำเภอ และผู้ขาย",
      }),
      new PageModel({
        key: "risk",
        title: "ความเสี่ยงการพึ่งพาผู้ขาย",
        href: "/risk",
        description: "สัดส่วนปริมาณรับซื้อของผู้ขายอันดับ 1 ในแต่ละโรงงาน",
      }),
      new PageModel({
        key: "analysis",
        title: "Analysis",
        href: "/analysis",
        group: "tools",
      }),
      new PageModel({
        key: "sandbox",
        title: "Sandbox",
        href: "/sandbox",
        group: "tools",
      }),
    ];

    this.pages = new PageRegistryService(pages);
    this.siteConfig = new SiteConfigModel({
      name: "RMSS-TBH",
      description:
        "Make beautiful websites regardless of your design experience.",
      pages,
      navMenuItems: [
        {
          label: "Profile",
          href: "/profile",
        },
        {
          label: "Dashboard",
          href: "/dashboard",
        },
        {
          label: "Projects",
          href: "/projects",
        },
        {
          label: "Team",
          href: "/team",
        },
        {
          label: "Calendar",
          href: "/calendar",
        },
        {
          label: "Settings",
          href: "/settings",
        },
        {
          label: "Help & Feedback",
          href: "/help-feedback",
        },
        {
          label: "Logout",
          href: "/logout",
        },
      ],
    });
  }
}

export const application = new Application();
