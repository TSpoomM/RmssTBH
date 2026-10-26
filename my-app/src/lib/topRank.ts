export const topRankOptions = [3, 5, 10, 15, 20] as const;

export type TopRank = (typeof topRankOptions)[number];

export const parseTopRank = (value: string | string[] | undefined): TopRank => {
  const rank = Number(Array.isArray(value) ? value[0] : value);

  return topRankOptions.find((option) => option === rank) ?? 10;
};
