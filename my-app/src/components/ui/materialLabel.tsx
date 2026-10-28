import { getMaterialLabelParts, materialMarkerSymbols } from "@/src/lib/materialLabel";

export function MaterialLabel({ name }: { name: string }) {
  const parts = getMaterialLabelParts(name);
  if (!parts.markers.length) return parts.name;

  return (
    <>
      {parts.markers.map((marker) => marker === "fsc" ? (
        <sup key={marker} className="fsc-label mr-1 font-extrabold text-[var(--fsc-label)]">
          FSC
        </sup>
      ) : (
        <span key={marker} className="tnr-label mr-1 font-extrabold text-[var(--tnr-label)]">
          {materialMarkerSymbols.tnr}
        </span>
      ))}
      {parts.name}
    </>
  );
}
