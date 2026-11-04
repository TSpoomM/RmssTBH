"use client";

import { Component } from "react";

import { Select } from "@/src/components/ui/select";

export type FactoryFilterOption = {
  code: string;
  label: string;
};

type FactoryFilterSelectProps = {
  factories: FactoryFilterOption[];
  selectedFactoryCode: string;
  onSelectionChange: (factoryCode: string) => void;
};

export const allFactoriesKey = "all";

export class FactoryFilterSelect extends Component<FactoryFilterSelectProps> {
  render() {
    const { factories, selectedFactoryCode, onSelectionChange } = this.props;
    const options = [
      {
        id: allFactoriesKey,
        label: "ทุกโรงงาน",
      },
      ...factories.map((factory) => ({
        id: factory.code,
        label: factory.label,
      })),
    ];

    return (
      <Select
        bordered
        borderColor="separator"
        borderRadius="lg"
        className="min-w-0 sm:w-64"
        label="โรงงาน"
        options={options}
        selectedKey={selectedFactoryCode}
        triggerClassName="bg-field-background"
        onSelectionChange={onSelectionChange}
      />
    );
  }
}
