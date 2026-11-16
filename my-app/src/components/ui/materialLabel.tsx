import { Component } from "react";

import {
  getMaterialLabelParts,
  materialMarkerSymbols,
} from "@/src/core/domain/materialLabel";

export class MaterialLabel extends Component<{ name: string }> {
  render() {
    const parts = getMaterialLabelParts(this.props.name);

    if (!parts.markers.length) return parts.name;

    return (
      <>
        {parts.markers.map((marker) =>
          marker === "fsc" ? (
            <sup
              key={marker}
              className="fsc-label mr-1 font-extrabold text-[var(--fsc-label)]"
            >
              {materialMarkerSymbols.fsc}
            </sup>
          ) : (
            <span
              key={marker}
              className="tnr-label mr-1 font-extrabold text-[var(--tnr-label)]"
            >
              {materialMarkerSymbols.tnr}
            </span>
          ),
        )}
        {parts.name}
      </>
    );
  }
}
