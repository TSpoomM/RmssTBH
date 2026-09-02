export type DashboardSectionId =
  | "overview"
  | "trends"
  | "vendors"
  | "sources"
  | "drc-vendor"
  | "drc-factory"
  | "quality"
  | "testing"
  | "factories"
  | "risks";

type DashboardSectionModelProps = {
  id: DashboardSectionId;
  navLabel: string;
  title: string;
  description: string;
};

export class DashboardSectionModel {
  readonly id: DashboardSectionId;
  readonly navLabel: string;
  readonly title: string;
  readonly description: string;

  constructor(props: DashboardSectionModelProps) {
    this.id = props.id;
    this.navLabel = props.navLabel;
    this.title = props.title;
    this.description = props.description;
  }

  toNavItem() {
    return {
      id: this.id,
      label: this.navLabel,
    };
  }
}
