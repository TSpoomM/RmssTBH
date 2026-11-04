export class ImportNumber {
  static parse(raw: string): number | null {
    const normalized = raw
      .normalize("NFKC")
      .replace(/\p{Cf}/gu, "")
      .replaceAll("−", "-")
      .trim();

    if (!normalized) return null;
    const number = Number(normalized);

    return Number.isFinite(number) ? number : null;
  }
}
