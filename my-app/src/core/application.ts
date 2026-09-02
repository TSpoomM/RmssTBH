import { PageModel } from "./models/page.model";
import { SiteConfigModel } from "./models/siteConfig.model";
import { DashboardConfigModel } from "./models/dashboard/dashboardConfig.model";
import { DashboardSectionModel } from "./models/dashboard/dashboardSection.model";
import { HealthService } from "./services/health.service";
import { LanguageService } from "./services/language.service";
import { PageRegistryService } from "./services/registry.service";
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
          description:
            "พื้นที่สำหรับวางแผนที่หรือข้อมูลจังหวัดแหล่งที่มาวัตถุดิบ",
        }),
        new DashboardSectionModel({
          id: "drc-vendor",
          navLabel: "%DRC ผู้ขาย",
          title: "%DRC ผู้ขาย",
          description:
            "%DRC เฉลี่ยถ่วงน้ำหนักของผู้ขาย Top 10 แยกตาม Material Description",
        }),
        new DashboardSectionModel({
          id: "drc-factory",
          navLabel: "%DRC สาขา",
          title: "%DRC สาขา",
          description:
            "%DRC เฉลี่ยถ่วงน้ำหนักรายสาขา แยกตาม Material Description",
        }),
        new DashboardSectionModel({
          id: "quality",
          navLabel: "คุณภาพ",
          title: "คุณภาพวัตถุดิบ",
          description: "คุณภาพวัตถุดิบแยกตามจังหวัดและอำเภอ",
        }),
        new DashboardSectionModel({
          id: "testing",
          navLabel: "การทดสอบ",
          title: "การทดสอบ",
          description: "ภาพรวมความครอบคลุมและค่าเฉลี่ยของรายการทดสอบวัตถุดิบ",
        }),
        new DashboardSectionModel({
          id: "risks",
          navLabel: "ความเสี่ยง",
          title: "ความเสี่ยงการพึ่งพาผู้ค้าขายรายใหญ่ระดับโรงงาน",
          description:
            "วัดจากสัดส่วนปริมาณรับซื้อของผู้ขายอันดับ 1 และผู้ขาย Top-2",
        }),
      ],
    });
    this.siteConfig = new SiteConfigModel({
      name: "RmssTBH",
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
