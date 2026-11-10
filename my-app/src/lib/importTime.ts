const secondsPerDay = 24 * 60 * 60;

const pad = (value: number) => value.toString().padStart(2, "0");

export class ImportTime {
  private static format(hours: number, minutes: number, seconds: number) {
    if (hours > 23 || minutes > 59 || seconds > 59) return null;

    return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
  }

  /**
   * Reads a time of day as `HH:MM:SS`: `13:45`, `13:45:12`, `1:45:12 PM`,
   * the time of a date-time (`2026-10-26 13:45:12`), SAP's `134512` (or
   * `93012` once a spreadsheet drops the leading zero), or an Excel time
   * serial (`0.5729`, the fraction of a day).
   */
  static normalize(raw: string): string | null {
    const value = raw.trim();
    const clock =
      /^(?:\S+[ T])?(\d{1,2}):(\d{2})(?::(\d{2})(?:\.\d+)?)?(?:\s*([AaPp])\.?[Mm]\.?)?$/.exec(
        value,
      );

    if (clock) {
      const meridiem = clock[4]?.toUpperCase();
      let hours = Number(clock[1]);

      if (meridiem) {
        if (hours < 1 || hours > 12) return null;
        hours = (hours % 12) + (meridiem === "P" ? 12 : 0);
      }

      return this.format(hours, Number(clock[2]), Number(clock[3] ?? 0));
    }

    if (/^\d{5,6}$/.test(value)) {
      const digits = value.padStart(6, "0");

      return this.format(
        Number(digits.slice(0, 2)),
        Number(digits.slice(2, 4)),
        Number(digits.slice(4, 6)),
      );
    }

    if (/^\d*\.\d+$/.test(value)) {
      const fraction = Number(value) % 1;
      const seconds = Math.round(fraction * secondsPerDay) % secondsPerDay;

      return this.format(
        Math.floor(seconds / 3600),
        Math.floor((seconds % 3600) / 60),
        seconds % 60,
      );
    }

    return null;
  }
}
