"use client";

import { Component } from "react";

import { MaterialLabel } from "@/src/components/ui/materialLabel";
import { SubmenuDropdown } from "@/src/components/ui/submenuDropdown";
import { getMaterialLabelParts } from "@/src/core/domain/materialLabel";

type MaterialGroup = "Non TNR" | "TNR" | "FSC";
const groups: MaterialGroup[] = ["Non TNR", "TNR", "FSC"];

type MaterialFilterProps = {
  label: string;
  placeholder: string;
  materials: string[];
  selected: string[];
  formatMultipleSelection: (count: number) => string;
  onChange: (materials: string[]) => void;
};

export class MaterialFilter extends Component<MaterialFilterProps> {
  private static groupForMaterial(name: string): MaterialGroup {
    const { markers } = getMaterialLabelParts(name);

    if (markers.includes("fsc")) return "FSC";
    if (markers.includes("tnr")) return "TNR";

    return "Non TNR";
  }

  render() {
    const {
      label,
      placeholder,
      materials,
      selected,
      formatMultipleSelection,
      onChange,
    } = this.props;

    return (
      <SubmenuDropdown
        formatMultipleSelection={formatMultipleSelection}
        groups={groups.map((group) => ({
          id: group,
          label: group,
          options: materials
            .filter(
              (material) => MaterialFilter.groupForMaterial(material) === group,
            )
            .map((material) => ({
              id: material,
              label: <MaterialLabel name={material} />,
              textValue: material,
            })),
        }))}
        label={label}
        placeholder={placeholder}
        selectedKeys={selected}
        onChange={onChange}
      />
    );
  }
}
