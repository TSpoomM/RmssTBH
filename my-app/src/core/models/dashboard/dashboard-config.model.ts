import type { DashboardSectionModel } from "./dashboard-section.model";

type DashboardConfigModelProps = {
  sections: DashboardSectionModel[];
};

export class DashboardConfigModel {
  readonly sections: DashboardSectionModel[];

  constructor(props: DashboardConfigModelProps) {
    this.sections = props.sections;
  }

  get sectionNavItems() {
    return this.sections.map((section) => section.toNavItem());
  }
}
