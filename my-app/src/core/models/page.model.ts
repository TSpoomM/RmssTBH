export type PageKey =
  | "home"
  | "analysis"
  | "about"
  | "blog"
  | "docs"
  | "pricing"
  | "sandbox";

type PageModelProps = {
  key: PageKey;
  title: string;
  href: string;
  description?: string;
};

export class PageModel {
  readonly key: PageKey;
  readonly title: string;
  readonly href: string;
  readonly description?: string;

  constructor(props: PageModelProps) {
    this.key = props.key;
    this.title = props.title;
    this.href = props.href;
    this.description = props.description;
  }

  toNavItem() {
    return {
      label: this.title,
      href: this.href,
    };
  }
}
