const millisecondsPerDay = 24 * 60 * 60 * 1000;

export class ImportDate {
  private static formatDate(year: number, month: number, day: number) {
    if (
      year < 1000 ||
      year > 9999 ||
      month < 1 ||
      month > 12 ||
      day < 1 ||
      day > 31
    )
      return null;
    const date = new Date(0);

    date.setUTCFullYear(year, month - 1, day);
    if (
      date.getUTCFullYear() !== year ||
      date.getUTCMonth() !== month - 1 ||
      date.getUTCDate() !== day
    )
      return null;

    return `${year.toString().padStart(4, "0")}-${month.toString().padStart(2, "0")}-${day.toString().padStart(2, "0")}`;
  }

  static normalize(raw: string): string | null {
    const value = raw.trim();
    const yearFirst =
      /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?:[ T]\d{1,2}:\d{2}(?::\d{2}(?:\.\d+)?)?)?$/.exec(
        value,
      );

    if (yearFirst) {
      const year = Number(yearFirst[1]);

      return this.formatDate(
        year > 2400 ? year - 543 : year,
        Number(yearFirst[2]),
        Number(yearFirst[3]),
      );
    }

    const dayFirst =
      /^(\d{1,2})[-/](\d{1,2})[-/](\d{4})(?:\s+\d{1,2}:\d{2}(?::\d{2}(?:\.\d+)?)?)?$/.exec(
        value,
      );

    if (dayFirst) {
      const first = Number(dayFirst[1]);
      const second = Number(dayFirst[2]);
      const year = Number(dayFirst[3]);
      const gregorianYear = year > 2400 ? year - 543 : year;

      // Keep day/month/year for ambiguous values, but accept an unmistakable
      // month/day/year export such as 1/13/2026.
      return second > 12 && first <= 12
        ? this.formatDate(gregorianYear, first, second)
        : this.formatDate(gregorianYear, second, first);
    }

    if (/^\d+(?:\.\d+)?$/.test(value)) {
      const serial = Number(value);

      if (serial < 61 || serial > 2_958_465) return null;
      const date = new Date((Math.floor(serial) - 25569) * millisecondsPerDay);

      return this.formatDate(
        date.getUTCFullYear(),
        date.getUTCMonth() + 1,
        date.getUTCDate(),
      );
    }

    return null;
  }
}
