"use client";

import type {
  DataCleaningGroup,
  DataCleaningGroupKind,
} from "@/src/core/models/import";
import type { ImportPageActions } from "@/src/core/models/import";
import type { LanguageMode } from "@/src/lib/navigation";

import { Component } from "react";
import { CircleAlert, LoaderCircle, Search } from "lucide-react";

import { Input } from "@/src/components/ui/input";

import { Button } from "@/src/components/ui/button";
import { getDictionary } from "@/src/i18n/dictionary";

type DataCleaningGroupsProps = {
  kind: DataCleaningGroupKind;
  title: string;
  description: string;
  groupCount: number;
  hidden: boolean;
  language: LanguageMode;
  getDataCleaningGroups: ImportPageActions["getDataCleaningGroups"];
};

type DataCleaningGroupsState = {
  load:
    | { phase: "loading" }
    | { phase: "ready"; groups: DataCleaningGroup[] }
    | { phase: "error"; error: string };
  query: string;
  visible: number;
};

const pageSize = 20;

// One kind of repeated batch group, loaded when the panel is first shown.
export class DataCleaningGroups extends Component<
  DataCleaningGroupsProps,
  DataCleaningGroupsState
> {
  state: DataCleaningGroupsState = {
    load: { phase: "loading" },
    query: "",
    visible: pageSize,
  };
  private mounted = false;

  componentDidMount() {
    this.mounted = true;
    void this.props.getDataCleaningGroups(this.props.kind).then((result) => {
      if (!this.mounted) return;
      this.setState({
        load: result.ok
          ? { phase: "ready", groups: result.groups }
          : { phase: "error", error: result.error },
      });
    });
  }

  componentWillUnmount() {
    this.mounted = false;
  }

  private format(value: number, digits = 0) {
    return value.toLocaleString(
      this.props.language === "th" ? "th-TH" : "en-US",
      { maximumFractionDigits: digits, minimumFractionDigits: digits },
    );
  }

  private areaName(group: DataCleaningGroup) {
    const thai = this.props.language === "th";
    const province = thai
      ? (group.provinceLocal ?? group.province)
      : group.province;
    const district = thai
      ? (group.districtLocal ?? group.district)
      : group.district;

    return [province, district].filter(Boolean).join(" / ") || "-";
  }

  private getMatches() {
    const { load, query } = this.state;
    const needle = query.trim().toLowerCase();

    if (load.phase !== "ready") return [];

    return load.groups.filter(
      (group) =>
        !needle ||
        [
          group.batch,
          group.province,
          group.provinceLocal,
          group.district,
          group.districtLocal,
        ].some((value) => value?.toLowerCase().includes(needle)),
    );
  }

  private renderGroup(group: DataCleaningGroup) {
    const t = getDictionary(this.props.language).pages.import.cleaningGroups;

    return (
      <div
        key={JSON.stringify([group.batch, group.province, group.district])}
        className="overflow-hidden rounded-lg border border-separator/70"
      >
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 bg-surface-secondary px-3 py-2 text-sm">
          <span>
            <span className="font-bold">Batch {group.batch}</span>
            <span className="text-muted"> · {this.areaName(group)}</span>
          </span>
          <span className="text-xs text-muted tabular-nums">
            {t.net} Qty {this.format(group.netQuantity)} · Gross{" "}
            {this.format(group.netGrossWeight)}
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs tabular-nums">
            <thead className="text-muted">
              <tr className="text-left">
                <th className="px-3 py-1.5 font-medium">{t.date}</th>
                <th className="px-3 py-1.5 font-medium">{t.enteredAt}</th>
                <th className="px-3 py-1.5 font-medium">{t.vendor}</th>
                <th className="px-3 py-1.5 text-right font-medium">Qty</th>
                <th className="px-3 py-1.5 text-right font-medium">Gross</th>
                <th className="px-3 py-1.5 text-right font-medium">%DRC</th>
                <th className="px-3 py-1.5 text-right font-medium">
                  {t.status}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-separator/50">
              {group.lines.map((line) => (
                <tr
                  key={line.id}
                  className={line.removed ? "text-muted" : undefined}
                >
                  <td className="whitespace-nowrap px-3 py-1.5">
                    {line.documentDate ?? "-"}
                  </td>
                  <td className="whitespace-nowrap px-3 py-1.5">
                    {line.enteredAt ?? "-"}
                  </td>
                  <td
                    className="max-w-40 truncate px-3 py-1.5"
                    title={line.vendorName ?? undefined}
                  >
                    {line.vendorName ?? "-"}
                  </td>
                  <td
                    className={`px-3 py-1.5 text-right ${line.quantity < 0 ? "text-danger" : ""}`}
                  >
                    {this.format(line.quantity)}
                  </td>
                  <td
                    className={`px-3 py-1.5 text-right ${line.grossWeight < 0 ? "text-danger" : ""}`}
                  >
                    {this.format(line.grossWeight)}
                  </td>
                  <td className="px-3 py-1.5 text-right">
                    {line.grossWeight
                      ? this.format((line.quantity * 100) / line.grossWeight, 2)
                      : "-"}
                  </td>
                  <td className="px-3 py-1.5 text-right">
                    <span
                      className={`rounded-full px-2 py-0.5 font-semibold ${
                        line.removed
                          ? "bg-danger-soft text-danger"
                          : "bg-success-soft text-success"
                      }`}
                    >
                      {line.removed ? t.removed : t.kept}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  private renderReady(groups: DataCleaningGroup[]) {
    const t = getDictionary(this.props.language).pages.import.cleaningGroups;
    const { query, visible } = this.state;
    const matches = this.getMatches();

    return (
      <div className="flex flex-col gap-3">
        {groups.length > pageSize ? (
          <div className="flex items-center gap-2 rounded-lg border border-field-border bg-surface-secondary px-3 py-2 text-sm">
            <Search aria-hidden className="shrink-0 text-muted" size={15} />
            <Input
              aria-label={t.search}
              className="min-w-0 flex-1 bg-transparent outline-none"
              placeholder={t.search}
              value={query}
              onChange={(event) =>
                this.setState({ query: event, visible: pageSize })
              }
            />
          </div>
        ) : null}
        {matches.slice(0, visible).map((group) => this.renderGroup(group))}
        {!matches.length ? (
          <p className="text-sm text-muted">{t.noMatch}</p>
        ) : null}
        {matches.length > visible ? (
          <Button
            borderRadius="xl"
            className="self-center"
            type="button"
            variant="outline"
            onClick={() =>
              this.setState(({ visible: count }) => ({
                visible: count + pageSize,
              }))
            }
          >
            {t.more(this.format(visible), this.format(matches.length))}
          </Button>
        ) : null}
      </div>
    );
  }

  render() {
    const { description, groupCount, hidden, language, title } = this.props;
    const { load } = this.state;
    const t = getDictionary(language).pages.import.cleaningGroups;

    return (
      <div className="flex flex-col gap-4" hidden={hidden}>
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <div>
            <h3 className="text-base font-bold">{title}</h3>
            <p className="text-xs text-muted">{description}</p>
          </div>
          <span className="text-sm font-semibold tabular-nums">
            {t.groups(this.format(groupCount))}
          </span>
        </div>

        <div>
          {load.phase === "loading" ? (
            <p
              className="flex items-center gap-2 text-sm text-muted"
              role="status"
            >
              <LoaderCircle className="animate-spin text-accent" size={16} />
              {t.loading}
            </p>
          ) : null}
          {load.phase === "error" ? (
            <p
              className="flex items-start gap-2 text-sm text-danger"
              role="alert"
            >
              <CircleAlert className="mt-0.5 shrink-0" size={16} />
              {t.failed}: {load.error}
            </p>
          ) : null}
          {load.phase === "ready" ? this.renderReady(load.groups) : null}
        </div>
      </div>
    );
  }
}
