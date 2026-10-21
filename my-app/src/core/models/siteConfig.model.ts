import type { PageGroup, PageKey, PageModel } from "./page.model";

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
