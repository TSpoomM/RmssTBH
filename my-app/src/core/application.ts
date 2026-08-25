import { PageModel } from "./models/page.model";
import { SiteConfigModel } from "./models/site-config.model";
import { HealthService } from "./services/health.service";
import { LanguageService } from "./services/language.service";
import { PageRegistryService } from "./services/page-registry.service";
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
        key: "home",
        title: "หน้าหลัก",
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
    const registeredPages = [
      ...pages,
      new PageModel({
        key: "docs",
        title: "Docs",
        href: "/docs",
      }),
      new PageModel({
        key: "pricing",
        title: "Pricing",
        href: "/pricing",
      }),
      new PageModel({
        key: "blog",
        title: "Blog",
        href: "/blog",
      }),
      new PageModel({
        key: "about",
        title: "About",
        href: "/about",
      }),
    ];

    this.pages = new PageRegistryService(registeredPages);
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
      links: {
        github: "https://github.com/heroui-inc/heroui",
        twitter: "https://twitter.com/hero_ui",
        docs: "https://heroui.com",
        discord: "https://discord.gg/9b6yyZKmH4",
        sponsor: "https://patreon.com/jrgarciadev",
      },
    });
  }
}

export const application = new Application();
