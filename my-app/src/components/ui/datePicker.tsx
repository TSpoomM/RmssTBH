"use client";

import type { LanguageMode } from "@/src/lib/navigation";

import { Component } from "react";
import {
  Calendar,
  DatePicker as HeroDatePicker,
  I18nProvider,
  Label,
} from "@heroui/react";
import { parseDate, type CalendarDate } from "@internationalized/date";
import { Group } from "react-aria-components";
import { X } from "lucide-react";

import { Button } from "@/src/components/ui/button";

export type DatePickerProps = {
  label: string;
  language: LanguageMode;
  minDate?: string | null;
  maxDate?: string | null;
  onChange: (date: string | undefined) => void;
  placeholder: string;
  value?: string;
};

const formatDate = (date: string, language: LanguageMode) =>
  new Intl.DateTimeFormat(language === "th" ? "th-TH" : "en-US", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${date}T00:00:00Z`));

// The month heading opens a year grid, so another year is one click away
// rather than twelve presses of the month arrows.
export class DateCalendar extends Component<{
  maxValue?: CalendarDate;
  minValue?: CalendarDate;
}> {
  render() {
    const { maxValue, minValue } = this.props;

    return (
      <Calendar maxValue={maxValue} minValue={minValue}>
        <Calendar.Header>
          <Calendar.YearPickerTrigger className="rounded-lg px-2 py-1 font-semibold hover:bg-surface-secondary">
            <Calendar.YearPickerTriggerHeading />
            <Calendar.YearPickerTriggerIndicator />
          </Calendar.YearPickerTrigger>
          <Calendar.NavButton slot="previous" />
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
        <Calendar.YearPickerGrid>
          <Calendar.YearPickerGridBody>
            {({ year }) => <Calendar.YearPickerCell year={year} />}
          </Calendar.YearPickerGridBody>
        </Calendar.YearPickerGrid>
      </Calendar>
    );
  }
}

export class DatePicker extends Component<DatePickerProps> {
  private handleChange = (date: CalendarDate | null) => {
    this.props.onChange(date?.toString());
  };

  private handleClear = () => {
    this.props.onChange(undefined);
  };

  render() {
    const { label, language, minDate, maxDate, placeholder, value } =
      this.props;
    const selectedDate = value ? parseDate(value) : null;
    const firstDate = minDate ? parseDate(minDate) : undefined;
    const lastDate = maxDate ? parseDate(maxDate) : undefined;

    return (
      <I18nProvider locale={language === "th" ? "th-TH-u-ca-gregory" : "en-US"}>
        <HeroDatePicker
          className="flex min-w-0 flex-col gap-2"
          isDisabled={!firstDate || !lastDate}
          maxValue={lastDate}
          minValue={firstDate}
          value={selectedDate}
          onChange={this.handleChange}
        >
          <Label className="text-base font-medium">{label}</Label>
          <Group className="flex h-10 min-h-10 items-center rounded-lg border border-separator bg-field-background text-field-foreground focus-within:border-accent">
            <HeroDatePicker.Trigger className="flex min-w-0 flex-1 items-center justify-between gap-2 px-3 py-2 text-left text-sm">
              <span
                className={
                  value ? "truncate" : "truncate text-field-placeholder"
                }
              >
                {value ? formatDate(value, language) : placeholder}
              </span>
              <HeroDatePicker.TriggerIndicator className="shrink-0 text-muted" />
            </HeroDatePicker.Trigger>
            {value ? (
              <Button.Native
                aria-label={
                  language === "th" ? `ล้างค่า${label}` : `Clear ${label}`
                }
                className="mr-2 grid size-7 shrink-0 place-items-center rounded-md text-muted hover:bg-surface-secondary hover:text-foreground"
                type="button"
                onClick={this.handleClear}
              >
                <X size={14} />
              </Button.Native>
            ) : null}
          </Group>
          <HeroDatePicker.Popover
            className="z-50 border border-separator bg-overlay text-overlay-foreground shadow-lg"
            placement="bottom start"
            shouldFlip={false}
          >
            <DateCalendar maxValue={lastDate} minValue={firstDate} />
          </HeroDatePicker.Popover>
        </HeroDatePicker>
      </I18nProvider>
    );
  }
}
