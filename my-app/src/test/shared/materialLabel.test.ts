import { describe, expect, it } from "vitest";

import {
  formatMaterialLabel,
  formatMaterialLabelMarkup,
} from "../../core/domain/materialLabel";

describe("formatMaterialLabel", () => {
  it("adds a superscript TNR marker for traceble and traceable rubber types", () => {
    expect(formatMaterialLabel("TRACEBLE STR20")).toBe("ᵀᴺᴿ TRACEBLE STR20");
    expect(formatMaterialLabel("Traceable RSS3")).toBe("ᵀᴺᴿ Traceable RSS3");
    expect(formatMaterialLabel("RSS3")).toBe("RSS3");
    expect(formatMaterialLabel("ᵀᴺᴿ TRACEBLE STR20")).toBe(
      "ᵀᴺᴿ TRACEBLE STR20",
    );
  });

  it("adds an FSC marker and preserves both markers when a type has both labels", () => {
    expect(formatMaterialLabel("FSC STR20")).toBe("FSC FSC STR20");
    expect(formatMaterialLabel("Traceble FSC STR20")).toBe(
      "ᵀᴺᴿ FSC Traceble FSC STR20",
    );
    expect(formatMaterialLabel(formatMaterialLabel("Traceble FSC STR20"))).toBe(
      "ᵀᴺᴿ FSC Traceble FSC STR20",
    );
  });

  it("colors only the TNR marker and escapes the material name in chart markup", () => {
    expect(formatMaterialLabelMarkup("TRACEBLE <STR20>")).toBe(
      '<span style="color:var(--tnr-label);font-weight:800">ᵀᴺᴿ</span> TRACEBLE &lt;STR20&gt;',
    );
    expect(formatMaterialLabelMarkup("RSS3")).toBe("RSS3");
    expect(formatMaterialLabelMarkup("Traceble FSC <STR20>")).toBe(
      '<span style="color:var(--tnr-label);font-weight:800">ᵀᴺᴿ</span> <span style="color:var(--fsc-label);font-weight:800;font-size:0.75em;baseline-shift:super">FSC</span> Traceble FSC &lt;STR20&gt;',
    );
  });
});
