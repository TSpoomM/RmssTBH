export const decimalFormatter = new Intl.NumberFormat("th-TH", {
  maximumFractionDigits: 2,
  minimumFractionDigits: 2,
});

export const integerFormatter = new Intl.NumberFormat("th-TH", {
  maximumFractionDigits: 0,
});

export const toNumber = (value: number | string | null | undefined) =>
  Number(value ?? 0);
