// Display rule: percentages (and quality test values) show exactly 2 decimals;
// every other number (tons, counts) is shown as a whole number.
export const percentDecimals = 2;

export const percentFormatter = new Intl.NumberFormat("th-TH", {
  maximumFractionDigits: percentDecimals,
  minimumFractionDigits: percentDecimals,
});

export const integerFormatter = new Intl.NumberFormat("th-TH", {
  maximumFractionDigits: 0,
});

/** Decimals for a chart value with this suffix: 2 for "%", otherwise 0. */
export const decimalsForSuffix = (suffix: string | undefined) =>
  suffix?.trim() === "%" ? percentDecimals : 0;

export const toNumber = (value: number | string | null | undefined) =>
  Number(value ?? 0);
