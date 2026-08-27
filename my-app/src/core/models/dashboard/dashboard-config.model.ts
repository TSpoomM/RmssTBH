import type { DashboardStatModel } from "./dashboard-stat.model";
import type { DashboardSectionModel } from "./dashboard-section.model";

type DashboardConfigModelProps = {
  summaryStats: DashboardStatModel[];
  sections: DashboardSectionModel[];
};

export class DashboardConfigModel {
  readonly summaryStats: DashboardStatModel[];
  readonly sections: DashboardSectionModel[];

  constructor(props: DashboardConfigModelProps) {
    this.summaryStats = props.summaryStats;
    this.sections = props.sections;
  }

  get sectionNavItems() {
    return this.sections.map((section) => section.toNavItem());
  }
}
