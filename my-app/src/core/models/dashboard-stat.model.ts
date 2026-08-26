export type DashboardStatId =
  | "total-volume"
  | "vendor-count"
  | "province-count"
  | "factory-count";

export type DashboardStatTone = "accent" | "success" | "warning" | "danger";

type DashboardStatModelProps = {
  id: DashboardStatId;
  value: string;
  unit?: string;
  label: string;
  description?: string;
  tone?: DashboardStatTone;
};

export class DashboardStatModel {
  readonly id: DashboardStatId;
  readonly value: string;
  readonly unit?: string;
  readonly label: string;
  readonly description?: string;
  readonly tone: DashboardStatTone;

  constructor(props: DashboardStatModelProps) {
    this.id = props.id;
    this.value = props.value;
    this.unit = props.unit;
    this.label = props.label;
    this.description = props.description;
    this.tone = props.tone ?? "accent";
  }
}
