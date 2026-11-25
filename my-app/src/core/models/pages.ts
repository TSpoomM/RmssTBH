export type PageKey =
  | "purchasing"
  | "topVendors"
  | "drc"
  | "quality"
  | "risk"
  | "storage"
  | "analysis"
  | "reports"
  | "import"
  | "logs"
  | "sandbox";

export type PageGroup = "dashboard" | "tools";

type PageModelProps = {
  key: PageKey;
  href: string;
  group?: PageGroup;
  devOnly?: boolean;
};

// Display text lives in the i18n dictionary, keyed by `key`.
export class PageModel {
  readonly key: PageKey;
  readonly href: string;
  readonly group: PageGroup;
  /** Hidden from navigation and returns 404 in production builds. */
  readonly devOnly: boolean;

  constructor(props: PageModelProps) {
    this.key = props.key;
    this.href = props.href;
    this.group = props.group ?? "dashboard";
    this.devOnly = props.devOnly ?? false;
  }

  toNavItem() {
    return {
      key: this.key,
      href: this.href,
      group: this.group,
    };
  }
}

export type MenuItem = {
  key: PageKey;
  href: string;
  group?: PageGroup;
};

type SiteConfigModelProps = {
  name: string;
  pages: PageModel[];
};

export class SiteConfigModel {
  readonly name: string;
  readonly pages: PageModel[];

  constructor(props: SiteConfigModelProps) {
    this.name = props.name;
    this.pages = props.pages;
  }

  get navItems() {
    return this.pages.map((page) => page.toNavItem());
  }

  toJSON() {
    return {
      name: this.name,
      navItems: this.navItems,
    };
  }
}
