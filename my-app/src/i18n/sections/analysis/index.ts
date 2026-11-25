// The custom analysis page's text, in parts by what it is for; see each
// file. Put back together under `analysis`, as the dictionary reads it.
import { catalog } from "./catalog";
import { builder } from "./builder";
import { metrics } from "./metrics";
import { workspace } from "./workspace";
import { templates } from "./templates";

export const analysis = {
  th: {
    analysis: {
      ...catalog.th,
      ...builder.th,
      ...metrics.th,
      ...workspace.th,
      ...templates.th,
    },
  },
  en: {
    analysis: {
      ...catalog.en,
      ...builder.en,
      ...metrics.en,
      ...workspace.en,
      ...templates.en,
    },
  },
};
