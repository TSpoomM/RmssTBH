/*
 * The imports' revision (see summaryTables.ts), kept a few seconds across
 * requests so each page does not read it again. A change made on this
 * server forgets it at once (forgetMaterialRevision, called with every
 * cache warm-up after an import, deletion or data cleaning); one made on
 * another server, or in the database by hand, shows within this long.
 * No database here, so anything may forget it.
 */

const revisionMs = 5_000;

let known: { value: Promise<string>; expiresAt: number } | null = null;

/** The revision as last read, or as `read` reads it now when that is old. */
export const rememberedRevision = (read: () => Promise<string>) => {
  if (!known || known.expiresAt <= Date.now()) {
    const value = read();

    known = { value, expiresAt: Date.now() + revisionMs };
    // A failed read is not kept.
    value.catch(() => {
      if (known?.value === value) known = null;
    });
  }

  return known.value;
};

/** Reads the revision again next time: the imports have just changed. */
export const forgetMaterialRevision = () => {
  known = null;
};
