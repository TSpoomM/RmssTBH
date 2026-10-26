"use client";

import { useMemo } from "react";
import { Calendar, DatePicker, I18nProvider, Label } from "@heroui/react";
import { parseDate } from "@internationalized/date";
import { Group } from "react-aria-components";
import { X } from "lucide-react";
import { formatMonthLabel } from "@/src/lib/chartData";
import type { LanguageMode } from "@/src/lib/navigation";

type MonthDatePickerProps = {
  label: string;
  language: LanguageMode;
  months: string[];
  onChange: (month: string | undefined) => void;
  placeholder: string;
  value?: string;
};

const monthKey = (year: number, month: number) =>
  `${year}-${String(month).padStart(2, "0")}`;

export function MonthDatePicker({
  label,
  language,
  months,
  onChange,
  placeholder,
  value,
}: MonthDatePickerProps) {
  const availableMonths = useMemo(() => new Set(months), [months]);
  const selectedDate = value ? parseDate(`${value}-01`) : null;
  const firstDate = months.length ? parseDate(`${months[0]}-01`) : undefined;
  const lastDate = months.length
    ? parseDate(`${months[months.length - 1]}-01`)
        .add({ months: 1 })
        .subtract({ days: 1 })
    : undefined;

  return (
    <I18nProvider locale={language === "th" ? "th-TH-u-ca-gregory" : "en-US"}>
      <DatePicker
        className="flex min-w-0 flex-col gap-2"
        isDisabled={months.length === 0}
        maxValue={lastDate}
        minValue={firstDate}
        value={selectedDate}
        onChange={(date) =>
          onChange(date ? monthKey(date.year, date.month) : undefined)
        }
      >
        <Label className="text-base font-medium">{label}</Label>
        <Group className="flex min-h-10 items-center rounded-lg border border-separator bg-field-background text-field-foreground focus-within:border-accent">
          <DatePicker.Trigger className="flex min-w-0 flex-1 items-center justify-between gap-2 px-3 py-2 text-left text-sm">
            <span className={value ? "truncate" : "truncate text-field-placeholder"}>
              {value ? formatMonthLabel(value, language) : placeholder}
            </span>
            <DatePicker.TriggerIndicator className="shrink-0 text-muted" />
          </DatePicker.Trigger>
          {value ? (
            <button
              aria-label={language === "th" ? `ล้างค่า${label}` : `Clear ${label}`}
              className="mr-2 grid size-7 shrink-0 place-items-center rounded-md text-muted hover:bg-surface-secondary hover:text-foreground"
              type="button"
              onClick={() => onChange(undefined)}
            >
              <X size={14} />
            </button>
          ) : null}
        </Group>
        <DatePicker.Popover
          className="z-50 border border-separator bg-overlay text-overlay-foreground shadow-lg"
        >
          <Calendar
            isDateUnavailable={(date) =>
              !availableMonths.has(monthKey(date.year, date.month))
            }
            maxValue={lastDate}
            minValue={firstDate}
          >
            <Calendar.Header>
              <Calendar.NavButton slot="previous" />
              <Calendar.Heading />
              <Calendar.NavButton slot="next" />
            </Calendar.Header>
            <Calendar.Grid>
              <Calendar.GridHeader>
                {(day) => <Calendar.HeaderCell>{day}</Calendar.HeaderCell>}
              </Calendar.GridHeader>
              <Calendar.GridBody>
                {(date) => <Calendar.Cell date={date} />}
              </Calendar.GridBody>
            </Calendar.Grid>
          </Calendar>
        </DatePicker.Popover>
      </DatePicker>
    </I18nProvider>
  );
}
