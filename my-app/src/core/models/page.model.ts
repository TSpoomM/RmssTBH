export type PageKey =
  | "purchasing"
  | "topVendors"
  | "drc"
  | "quality"
  | "risk"
  | "analysis"
  | "import"
  | "sandbox";

export type PageGroup = "dashboard" | "tools";

type PageModelProps = {
  key: PageKey;
  title: string;
  href: string;
  group?: PageGroup;
  devOnly?: boolean;
};

// Display text (title/description) lives in the i18n dictionary, keyed by
// `key`; this model only carries the routing/nav metadata that doesn't vary
// by language.
export class PageModel {
  readonly key: PageKey;
  readonly title: string;
  readonly href: string;
  readonly group: PageGroup;
  /** Hidden from navigation and returns 404 in production builds. */
  readonly devOnly: boolean;

  constructor(props: PageModelProps) {
    this.key = props.key;
    this.title = props.title;
    this.href = props.href;
    this.group = props.group ?? "dashboard";
    this.devOnly = props.devOnly ?? false;
  }

  toNavItem() {
    return {
      label: this.title,
      href: this.href,
      group: this.group,
    };
  }
}
