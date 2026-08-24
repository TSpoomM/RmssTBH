import type { PageModel } from "./page.model";

type MenuItem = {
  label: string;
  href: string;
};

type SiteLinks = {
  github: string;
  twitter: string;
  docs: string;
  discord: string;
  sponsor: string;
};

type SiteConfigModelProps = {
  name: string;
  description: string;
  pages: PageModel[];
  navMenuItems: MenuItem[];
  links: SiteLinks;
};

export class SiteConfigModel {
  readonly name: string;
  readonly description: string;
  readonly pages: PageModel[];
  readonly navMenuItems: MenuItem[];
  readonly links: SiteLinks;

  constructor(props: SiteConfigModelProps) {
    this.name = props.name;
    this.description = props.description;
    this.pages = props.pages;
    this.navMenuItems = props.navMenuItems;
    this.links = props.links;
  }

  get navItems() {
    return this.pages.map((page) => page.toNavItem());
  }

  toJSON() {
    return {
      name: this.name,
      description: this.description,
      navItems: this.navItems,
      navMenuItems: this.navMenuItems,
      links: this.links,
    };
  }
}
