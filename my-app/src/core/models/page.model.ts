export type PageKey =
  | "purchasing"
  | "topVendors"
  | "drc"
  | "quality"
  | "risk"
  | "analysis"
  | "sandbox";

export type PageGroup = "dashboard" | "tools";

type PageModelProps = {
  key: PageKey;
  title: string;
  href: string;
  description?: string;
  group?: PageGroup;
};

export class PageModel {
  readonly key: PageKey;
  readonly title: string;
  readonly href: string;
  readonly description?: string;
  readonly group: PageGroup;

  constructor(props: PageModelProps) {
    this.key = props.key;
    this.title = props.title;
    this.href = props.href;
    this.description = props.description;
    this.group = props.group ?? "dashboard";
  }

  toNavItem() {
    return {
      label: this.title,
      href: this.href,
      group: this.group,
    };
  }
}
