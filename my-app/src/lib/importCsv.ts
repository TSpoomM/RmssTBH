export class ImportCsv {
  private static detectDelimiter(input: string) {
    const counts = new Map([
      [",", 0],
      [";", 0],
      ["\t", 0],
    ]);
    let quoted = false;

    for (let index = 0; index < input.length; index += 1) {
      const char = input[index];

      if (char === '"') {
        if (quoted && input[index + 1] === '"') index += 1;
        else quoted = !quoted;
      } else if (!quoted && (char === "\n" || char === "\r")) {
        break;
      } else if (!quoted && counts.has(char)) {
        counts.set(char, (counts.get(char) ?? 0) + 1);
      }
    }

    return [...counts].sort((a, b) => b[1] - a[1])[0][0];
  }

  static parse(input: string): string[][] {
    const text = input.replace(/^\uFEFF/, "");
    const delimiter = this.detectDelimiter(text);
    const rows: string[][] = [];
    let row: string[] = [];
    let field = "";
    let quoted = false;

    for (let index = 0; index < text.length; index += 1) {
      const char = text[index];

      if (quoted) {
        if (char === '"' && text[index + 1] === '"') {
          field += '"';
          index += 1;
        } else if (char === '"') {
          quoted = false;
        } else {
          field += char;
        }
      } else if (char === '"') {
        if (field !== "")
          throw new Error(`Invalid quote at character ${index + 1}`);
        quoted = true;
      } else if (char === delimiter) {
        row.push(field);
        field = "";
      } else if (char === "\n" || char === "\r") {
        if (char === "\r" && text[index + 1] === "\n") index += 1;
        row.push(field);
        if (row.some((value) => value !== "")) rows.push(row);
        row = [];
        field = "";
      } else {
        field += char;
      }
    }
    if (quoted) throw new Error("Unclosed quoted field");
    row.push(field);
    if (row.some((value) => value !== "")) rows.push(row);

    return rows;
  }

  static decode(bytes: Uint8Array): string {
    if (bytes[0] === 0x50 && bytes[1] === 0x4b) {
      throw new Error(
        "ไฟล์นี้เป็น Excel (.xlsx) กรุณาบันทึกเป็น CSV ก่อนนำเข้า",
      );
    }

    if (bytes[0] === 0xff && bytes[1] === 0xfe) {
      return new TextDecoder("utf-16le").decode(bytes);
    }

    try {
      return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    } catch {
      return new TextDecoder("windows-874").decode(bytes);
    }
  }

  private static normalizeHeader(header: string) {
    return header.trim().toLocaleLowerCase("en-US").replace(/\s+/g, " ");
  }

  static omitLegacyDateColumn(rows: string[][]): string[][] {
    const header = rows[0];

    if (!header) return rows;
    const dateColumns = header.flatMap((name, index) =>
      this.normalizeHeader(name) === "date" ? [index] : [],
    );

    if (dateColumns.length !== 1) return rows;

    const dateIndex = dateColumns[0];

    return rows.map((row) =>
      row.filter((_, columnIndex) => columnIndex !== dateIndex),
    );
  }

  static compareHeaders(headers: string[], expected: string[]) {
    const expectedByName = new Map(
      expected.map((header) => [this.normalizeHeader(header), header]),
    );
    const normalizedHeaders = headers.map(this.normalizeHeader);
    const orderUnitCount = normalizedHeaders.filter(
      (header) => header === "order unit",
    ).length;
    const useSecondOrderUnit =
      expectedByName.has("order unit") &&
      expectedByName.has("order unit1") &&
      !normalizedHeaders.includes("order unit1") &&
      orderUnitCount === 2;
    const usePercentDrc =
      expectedByName.has("drc") &&
      !normalizedHeaders.includes("drc") &&
      normalizedHeaders.filter((header) => header === "%drc").length === 1;
    const seen = new Set<string>();
    const duplicates: string[] = [];
    const unexpected: string[] = [];
    let orderUnitSeen = false;
    const matched = headers.map((header, index) => {
      let normalized = normalizedHeaders[index];

      if (usePercentDrc && normalized === "%drc") normalized = "drc";
      if (useSecondOrderUnit && normalized === "order unit") {
        if (orderUnitSeen) normalized = "order unit1";
        orderUnitSeen = true;
      }
      const canonical = expectedByName.get(normalized);

      if (canonical && seen.has(normalized))
        duplicates.push(header || "(ว่าง)");
      if (canonical) seen.add(normalized);
      if (!canonical) unexpected.push(header || "(ว่าง)");

      return canonical;
    });
    const missing = expected.filter(
      (header) => !seen.has(this.normalizeHeader(header)),
    );

    return { duplicates, expected: matched, missing, unexpected };
  }

  static selectColumns(
    headers: string[],
    columns: { name: string; nullable: "YES" | "NO"; defaultValue: unknown }[],
  ) {
    const comparison = this.compareHeaders(
      headers,
      columns.map((column) => column.name),
    );

    return {
      mapped: comparison.expected.flatMap((name, index) =>
        name ? [{ name, index }] : [],
      ),
      missingRequired: columns
        .filter(
          (column) => column.nullable === "NO" && column.defaultValue === null,
        )
        .map((column) => column.name)
        .filter((name) => comparison.missing.includes(name)),
      duplicates: comparison.duplicates,
    };
  }
}
