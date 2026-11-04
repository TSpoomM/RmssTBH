"use client";

import type {
  StorageLocationModel,
  StorageQualityKey,
  StorageQualityMinimum,
} from "@/src/core/models/storage/storageLocation.model";
import type { LanguageMode } from "@/src/lib/navigation";

import { Component, type FormEvent } from "react";
import { ChevronDown, Search, Warehouse, X } from "lucide-react";

import { Panel, PanelHeader } from "@/src/components/layout/panel";
import { PageHeader } from "@/src/components/layout/pageHeader";
import { Button } from "@/src/components/ui/button";
import { MaterialLabel } from "@/src/components/ui/materialLabel";
import {
  DashboardNavigationContext,
  type DashboardNavigation,
} from "@/src/components/ui/dashboardNavigationContext";
import { getDictionary } from "@/src/i18n/dictionary";
import {
  parseStorageMinimums,
  serializeStorageMinimum,
  storageQualityKeys,
  storageQualityLabels,
  storageRangeParamKey,
} from "@/src/lib/storageQuality";

type StoragePageViewProps = {
  language: LanguageMode;
  locations: StorageLocationModel[];
  minimums: StorageQualityMinimum[];
};

type MinimumDraft = Record<StorageQualityKey, string>;

type StoragePageViewState = {
  draft: MinimumDraft;
  open: string[];
  /** Batches shown per open location. */
  shown: Record<string, number>;
};

const pageSize = 20;

const toDraft = (minimums: StorageQualityMinimum[]): MinimumDraft =>
  Object.fromEntries(
    storageQualityKeys.map((key) => [
      key,
      minimums.find((item) => item.key === key)?.min.toString() ?? "",
    ]),
  ) as MinimumDraft;

const locationKey = (location: StorageLocationModel) =>
  `${location.plant}|${location.location}`;

const inputClassName =
  "h-9 w-full min-w-0 rounded-lg border border-separator bg-field-background px-2.5 text-sm tabular-nums outline-none focus:border-accent";

export class StoragePageView extends Component<
  StoragePageViewProps,
  StoragePageViewState
> {
  static contextType = DashboardNavigationContext;
  declare context: DashboardNavigation | null;
  state: StoragePageViewState = {
    draft: toDraft(this.props.minimums),
    open: [],
    shown: {},
  };

  componentDidUpdate(prevProps: StoragePageViewProps) {
    if (prevProps.minimums !== this.props.minimums) {
      this.setState({ draft: toDraft(this.props.minimums) });
    }
  }

  private format(value: number | null, digits = 2) {
    return value === null
      ? "-"
      : value.toLocaleString(this.props.language === "th" ? "th-TH" : "en-US", {
          maximumFractionDigits: digits,
          minimumFractionDigits: digits,
        });
  }

  // Minimums live in the URL next to the dashboard filter, so a search can be shared.
  private navigate(minimums: StorageQualityMinimum[]) {
    const navigation = this.context;

    if (!navigation) return;
    const params = new URLSearchParams(navigation.searchParams);

    params.delete(storageRangeParamKey);
    minimums.forEach((minimum) =>
      params.append(storageRangeParamKey, serializeStorageMinimum(minimum)),
    );
    const query = params.toString();

    navigation.router.push(
      `${navigation.pathname}${query ? `?${query}` : ""}`,
      { scroll: false },
    );
  }

  private handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const { draft } = this.state;

    this.navigate(
      parseStorageMinimums(
        storageQualityKeys.map((key) => `${key}:${draft[key]}`),
      ),
    );
  };

  private toggle(key: string) {
    this.setState(({ open }) => ({
      open: open.includes(key)
        ? open.filter((item) => item !== key)
        : [...open, key],
    }));
  }

  private renderRanges() {
    const t = getDictionary(this.props.language).pages.storage;
    const { draft } = this.state;

    return (
      <Panel>
        <PanelHeader description={t.rangesHint} title={t.rangesTitle} />
        <form className="flex flex-col gap-4" onSubmit={this.handleSubmit}>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {storageQualityKeys.map((key) => (
              <label key={key} className="flex flex-col gap-1.5">
                <span className="text-sm font-semibold">
                  {storageQualityLabels[key]}{" "}
                  <span className="font-normal text-muted">≥</span>
                </span>
                <input
                  className={inputClassName}
                  inputMode="decimal"
                  placeholder={t.min}
                  value={draft[key]}
                  onChange={(event) => {
                    const { value } = event.target;

                    this.setState(({ draft }) => ({
                      draft: { ...draft, [key]: value },
                    }));
                  }}
                />
              </label>
            ))}
          </div>
          <div className="flex flex-wrap gap-3">
            <Button
              borderRadius="lg"
              className="font-bold"
              type="submit"
              variant="primary"
            >
              <Search size={16} />
              {t.search}
            </Button>
            {this.props.minimums.length ? (
              <Button
                borderRadius="lg"
                type="button"
                variant="outline"
                onClick={() => this.navigate([])}
              >
                <X size={16} />
                {t.clear}
              </Button>
            ) : null}
          </div>
        </form>
      </Panel>
    );
  }

  private renderLocation(location: StorageLocationModel) {
    const { language, minimums } = this.props;
    const t = getDictionary(language).pages.storage;
    const tonUnit = getDictionary(language).charts.tonUnit;
    const key = locationKey(location);
    const isOpen = this.state.open.includes(key);
    const shown = this.state.shown[key] ?? pageSize;
    // %DRC always, plus whatever the search asks about.
    const columns = storageQualityKeys.filter(
      (item) =>
        item === "drc" || minimums.some((minimum) => minimum.key === item),
    );
    const withoutQuality = location.batchCount - location.qualityBatchCount;

    return (
      <li
        key={key}
        className="overflow-hidden rounded-xl border border-separator/70"
      >
        <button
          aria-expanded={isOpen}
          className="flex w-full flex-wrap items-center gap-x-6 gap-y-2 bg-surface px-4 py-3 text-left hover:bg-surface-secondary"
          type="button"
          onClick={() => this.toggle(key)}
        >
          <span className="flex min-w-0 flex-1 items-center gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent">
              <Warehouse size={19} />
            </span>
            <span className="min-w-0">
              <span className="block truncate font-bold">
                {location.plant} · {location.location}
                {location.name ? (
                  <span className="font-normal text-muted">
                    {" "}
                    — {location.name}
                  </span>
                ) : null}
              </span>
              <span className="block text-xs text-muted">
                {t.matched(
                  location.batches.length.toLocaleString(),
                  location.batchCount.toLocaleString(),
                )}
                {withoutQuality > 0
                  ? ` · ${t.noQuality(withoutQuality.toLocaleString())}`
                  : ""}
              </span>
            </span>
          </span>
          <span className="flex flex-wrap items-center gap-x-5 gap-y-1 text-sm tabular-nums">
            <span>
              <span className="text-muted">{t.volume} </span>
              <span className="font-semibold">
                {this.format(location.matchVolumeTon, 1)} {tonUnit}
              </span>
            </span>
            {columns.map((item) => (
              <span key={item}>
                <span className="text-muted">
                  {storageQualityLabels[item]} {t.average}{" "}
                </span>
                <span className="font-semibold">
                  {this.format(location.averages[item])}
                </span>
              </span>
            ))}
          </span>
          <ChevronDown
            className={`shrink-0 text-muted transition-transform ${isOpen ? "rotate-180" : ""}`}
            size={18}
          />
        </button>
        {isOpen ? (
          <div className="border-t border-separator/70">
            <div className="overflow-x-auto">
              <table className="w-full text-sm tabular-nums">
                <thead className="bg-[var(--table-header)] text-[var(--table-header-foreground)]">
                  <tr className="text-left">
                    <th className="px-4 py-2 font-semibold">{t.batch}</th>
                    <th className="px-4 py-2 font-semibold">{t.material}</th>
                    <th className="px-4 py-2 font-semibold">{t.lastDate}</th>
                    <th className="px-4 py-2 text-right font-semibold">
                      {t.volume} ({tonUnit})
                    </th>
                    {columns.map((item) => (
                      <th
                        key={item}
                        className="px-4 py-2 text-right font-semibold"
                      >
                        {storageQualityLabels[item]}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-separator/50">
                  {location.batches.slice(0, shown).map((batch) => (
                    <tr key={batch.batch}>
                      <td className="whitespace-nowrap px-4 py-2 font-semibold">
                        {batch.batch}
                      </td>
                      <td
                        className="max-w-64 truncate px-4 py-2"
                        title={batch.materialDescription}
                      >
                        <MaterialLabel name={batch.materialDescription} />
                      </td>
                      <td className="whitespace-nowrap px-4 py-2">
                        {batch.lastDocumentDate ?? "-"}
                      </td>
                      <td className="px-4 py-2 text-right">
                        {this.format(batch.volumeTon, 3)}
                      </td>
                      {columns.map((item) => (
                        <td key={item} className="px-4 py-2 text-right">
                          {this.format(batch.values[item])}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {location.batches.length > shown ? (
              <div className="flex justify-center border-t border-separator/50 p-3">
                <Button
                  borderRadius="lg"
                  type="button"
                  variant="outline"
                  onClick={() =>
                    this.setState(({ shown: current }) => ({
                      shown: { ...current, [key]: shown + pageSize },
                    }))
                  }
                >
                  {t.showMore(
                    shown.toLocaleString(),
                    location.batches.length.toLocaleString(),
                  )}
                </Button>
              </div>
            ) : null}
          </div>
        ) : null}
      </li>
    );
  }

  render() {
    const { language, locations, minimums } = this.props;
    const t = getDictionary(language).pages.storage;

    return (
      <>
        <PageHeader language={language} pageKey="storage" />
        {this.renderRanges()}
        <Panel>
          <PanelHeader
            description={
              minimums.length
                ? minimums
                    .map(
                      ({ key, min }) => `${storageQualityLabels[key]} ≥ ${min}`,
                    )
                    .join(" · ")
                : undefined
            }
            title={t.locations(locations.length.toLocaleString())}
          />
          {locations.length ? (
            <ul className="flex flex-col gap-3">
              {locations.map((location) => this.renderLocation(location))}
            </ul>
          ) : (
            <p className="rounded-xl border border-dashed border-separator px-4 py-8 text-center text-sm text-muted">
              {minimums.length ? t.noMatch : t.noStock}
            </p>
          )}
        </Panel>
      </>
    );
  }
}
