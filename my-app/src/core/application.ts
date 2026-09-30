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
        title: "วิเคราะห์ตามต้องการ",
        href: "/analysis",
        description:
          "เลือกตัวชี้วัดและรูปแบบกราฟเองได้ทั้งหมด แล้วบันทึกเป็นมุมมองไว้ใช้ร่วมกัน",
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
      description:
        "Dashboard วิเคราะห์การรับซื้อวัตถุดิบยาง คุณภาพ และความเสี่ยงการพึ่งพาผู้ขาย",
      pages: pages.filter((page) => !page.devOnly || !isProduction),
    });
  }
}

export const application = new Application();
