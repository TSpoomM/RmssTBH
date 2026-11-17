import { getMaterialLabelParts } from "./materialLabel";

/**
 * The certification a purchase is bought under, from its Material
 * Description: FSC, TNR (traceable), or neither. The markers are the ones the
 * material labels show (see materialLabel.ts).
 */
export type RubberType = "nonTnr" | "tnr" | "fsc";

export const rubberTypes: RubberType[] = ["nonTnr", "tnr", "fsc"];

export const rubberTypeOf = (materialDescription: string): RubberType => {
  const { markers } = getMaterialLabelParts(materialDescription);

  if (markers.includes("fsc")) return "fsc";
  if (markers.includes("tnr")) return "tnr";

  return "nonTnr";
};

/** The kind of raw material (Group RM), from its Material Description. */
export type RawMaterialGroup =
  | "cuplump"
  | "crepe"
  | "uss"
  | "cutting"
  | "other";

export const rawMaterialGroups: RawMaterialGroup[] = [
  "cuplump",
  "crepe",
  "uss",
  "cutting",
  "other",
];

const groupPatterns: [RawMaterialGroup, RegExp][] = [
  ["cuplump", /cuplump/i],
  ["crepe", /crepe/i],
  ["uss", /\buss\b/i],
  ["cutting", /cutting/i],
];

export const rawMaterialGroupOf = (
  materialDescription: string,
): RawMaterialGroup =>
  groupPatterns.find(([, pattern]) => pattern.test(materialDescription))?.[0] ??
  "other";
