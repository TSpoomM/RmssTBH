import type { DashboardSectionModel } from "./dashboardSection.model";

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
