import { title } from "@/src/components/primitives";
import type { PageModel } from "@/src/core/models/page.model";

type PageHeadingProps = {
  page: PageModel;
};

export function PageHeading({ page }: PageHeadingProps) {
  return <h1 className={title()}>{page.title}</h1>;
}
