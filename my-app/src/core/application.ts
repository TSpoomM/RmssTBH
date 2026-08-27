import { PageModel } from "./models/page.model";
import { SiteConfigModel } from "./models/site-config.model";
import { DashboardConfigModel } from "./models/dashboard/dashboard-config.model";
import { DashboardSectionModel } from "./models/dashboard/dashboard-section.model";
import { DashboardStatModel } from "./models/dashboard/dashboard-stat.model";
import { HealthService } from "./services/health.service";
import { LanguageService } from "./services/language.service";
import { PageRegistryService } from "./services/page-registry.service";
import { UserService } from "./services/user.service";

class Application {
  readonly pages: PageRegistryService;
  readonly siteConfig: SiteConfigModel;
  readonly dashboard: DashboardConfigModel;
  readonly healthService = new HealthService();
  readonly languageService = new LanguageService();
  readonly userService = new UserService();

  constructor() {
    const pages = [
      new PageModel({
        key: "Dashboard",
        title: "Dashboard",
        href: "/",
      }),
      new PageModel({
        key: "analysis",
        title: "Analysis",
        href: "/analysis",
      }),
      new PageModel({
        key: "sandbox",
        title: "Sandbox",
        href: "/sandbox",
      }),
    ];

    this.pages = new PageRegistryService(pages);
    this.dashboard = new DashboardConfigModel({
      summaryStats: [
        new DashboardStatModel({
          id: "total-volume",
          value: "0",
          unit: "ตัน",
          label: "ปริมาณตัน",
          description: "รวมจาก Qty in Un. of Entry และแปลง kg เป็น ton",
        }),
        new DashboardStatModel({
          id: "vendor-count",
          value: "0",
          unit: "ราย",
          label: "ผู้ขาย",
          description: "นับจำนวน Vendor แบบไม่ซ้ำ",
        }),
        new DashboardStatModel({
          id: "province-count",
          value: "0",
          unit: "จังหวัด",
          label: "จังหวัด",
          description: "นับจำนวน Province Name แบบไม่ซ้ำ",
        }),
        new DashboardStatModel({
          id: "factory-count",
          value: "0",
          unit: "โรงงาน",
          label: "โรงงาน",
          description: "นับจำนวน Storage Location แบบไม่ซ้ำ",
        }),
      ],
      sections: [
        new DashboardSectionModel({
          id: "overview",
          navLabel: "ภาพรวม",
          title: "ภาพรวม",
          description: "พื้นที่สำหรับวางสรุปภาพรวมข้อมูลรับซื้อทั้งหมด",
        }),
        new DashboardSectionModel({
          id: "trends",
          navLabel: "แนวโน้ม",
          title: "แนวโน้มการรับซื้อ",
          description: "พื้นที่สำหรับวางกราฟแนวโน้มปริมาณรับซื้อตามช่วงเวลา",
        }),
        new DashboardSectionModel({
          id: "vendors",
          navLabel: "ผู้ขาย",
          title: "ผู้ขาย (Vendors)",
          description: "พื้นที่สำหรับวางตาราง/กราฟข้อมูลผู้ขายวัตถุดิบ",
        }),
        new DashboardSectionModel({
          id: "sources",
          navLabel: "แหล่งที่มา",
          title: "แหล่งที่มาวัตถุดิบ",
          description: "พื้นที่สำหรับวางแผนที่หรือข้อมูลจังหวัดแหล่งที่มาวัตถุดิบ",
        }),
        new DashboardSectionModel({
          id: "factories",
          navLabel: "โรงงาน",
          title: "พื้นที่ดำเนินงาน (โรงงาน)",
          description: "พื้นที่สำหรับวางข้อมูลเปรียบเทียบระหว่างโรงงาน",
        }),
      ],
    });
    this.siteConfig = new SiteConfigModel({
      name: "RmssTBH",
      description: "Make beautiful websites regardless of your design experience.",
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
