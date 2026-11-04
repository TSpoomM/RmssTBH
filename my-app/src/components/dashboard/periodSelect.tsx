"use client";

import { Component } from "react";

import { Select } from "@/src/components/ui/select";

export type PeriodFilterKey = "3m" | "6m" | "12m" | "all";

export const allPeriodKey: PeriodFilterKey = "all";

const periodOptions: { id: PeriodFilterKey; label: string }[] = [
  { id: "3m", label: "3 เดือนล่าสุด" },
  { id: "6m", label: "6 เดือนล่าสุด" },
  { id: "12m", label: "12 เดือนล่าสุด" },
  { id: "all", label: "ทั้งหมด" },
];

type PeriodFilterSelectProps = {
  selectedPeriod: PeriodFilterKey;
  onSelectionChange: (period: PeriodFilterKey) => void;
};

export class PeriodFilterSelect extends Component<PeriodFilterSelectProps> {
  private handleChange = (key: string) => {
    this.props.onSelectionChange(key as PeriodFilterKey);
  };

  render() {
    return (
      <Select
        bordered
        borderColor="separator"
        borderRadius="lg"
        className="min-w-0 sm:w-52"
        label="ช่วงเวลา"
        options={periodOptions}
        selectedKey={this.props.selectedPeriod}
        triggerClassName="bg-field-background"
        onSelectionChange={this.handleChange}
      />
    );
  }
}
