"use client";

import type {
  StorageBatchModel,
  StorageLocationModel,
  StorageQualityKey,
  StorageQualityLimit,
  StorageVolumeShare,
} from "@/src/core/models/storage/storageLocation.model";
import type { LanguageMode } from "@/src/lib/navigation";

import { Component, type ReactNode } from "react";
import { Modal } from "@heroui/react";
import { Factory, Lock, MapPin, Sprout, Warehouse, X } from "lucide-react";

import { KpiTile } from "@/src/components/layout/kpiTile";
import { Button } from "@/src/components/ui/button";
import { DataTable, type DataTableColumn } from "@/src/components/ui/dataTable";
import { MaterialLabel } from "@/src/components/ui/materialLabel";
import { getDictionary } from "@/src/i18n/dictionary";
import {
  describeStorageLimit,
  storageQualityLabels,
} from "@/src/lib/storageQuality";

type StorageLocationModalProps = {
  /** The qualities shown, %DRC first. */
  columns: readonly StorageQualityKey[];
  factoryLabel: (code: string) => string;
  language: LanguageMode;
  location: StorageLocationModel;
  /** The searched limits, shown under each average. */
  limits: StorageQualityLimit[];
  onClose: () => void;
};

type StorageLocationModalState = { shown: number };

const pageSize = 20;

/** Volumes totalled by name, largest first. */
const totalShares = (shares: StorageVolumeShare[]) => {
  const totals = new Map<string, number>();

  shares.forEach(({ name, volumeTon }) =>
    totals.set(name, (totals.get(name) ?? 0) + volumeTon),
  );

  return [...totals]
    .map(([name, volumeTon]) => ({ name, volumeTon }))
    .filter((share) => share.volumeTon > 0)
    .sort((first, second) => second.volumeTon - first.volumeTon);
};

// Where the system holds a closing pond's batches, such as "PS00".
export const describeSystemLocations = (location: StorageLocationModel) =>
  [
    ...new Set(
      location.closing?.mergedBatches.map(
        (batch) => `${batch.systemPlant} · ${batch.systemLocation}`,
      ),
    ),
  ].join(", ");

export const formatStorageNumber = (
  value: number | null,
  language: LanguageMode,
  digits = 2,
) =>
  value === null
    ? "-"
    : value.toLocaleString(language === "th" ? "th-TH" : "en-US", {
        maximumFractionDigits: digits,
        minimumFractionDigits: digits,
      });

// One storage location's batches: its averages against the chosen grade, and
// the batches themselves in a sortable table.
export class StorageLocationModal extends Component<
  StorageLocationModalProps,
  StorageLocationModalState
> {
  state: StorageLocationModalState = { shown: pageSize };

  private format(value: number | null, digits = 2) {
    return formatStorageNumber(value, this.props.language, digits);
  }

  /** The lowest and highest batch value, such as "58.20 – 66.10", or null without any. */
  private describeRange(key: StorageQualityKey) {
    const values = this.props.location.batches.flatMap((batch) => {
      const value = batch.values[key];

      return value === null ? [] : [value];
    });

    if (!values.length) return null;

    return `${this.format(Math.min(...values))} – ${this.format(Math.max(...values))}`;
  }

  /** "≥ 70", "≤ 0.05", or "50 – 60" for a range. */
  private describeLimit(key: StorageQualityKey) {
    return describeStorageLimit(this.props.limits, key);
  }

  /** One breakdown: each name's share of the volume as a bar. */
  private renderShares(
    title: string,
    icon: ReactNode,
    shares: StorageVolumeShare[],
    empty: string,
  ) {
    const { language } = this.props;
    const tonUnit = getDictionary(language).charts.tonUnit;
    const total = shares.reduce((sum, share) => sum + share.volumeTon, 0);

    return (
      <section className="flex min-w-0 flex-col gap-2 rounded-xl border border-separator/60 p-4">
        <h3 className="flex items-center gap-2 text-sm font-bold">
          {icon}
          {title}{" "}
          <span className="font-normal text-muted">({shares.length})</span>
        </h3>
        {shares.length ? (
          <ul className="flex max-h-64 flex-col gap-2.5 overflow-y-auto pr-1">
            {shares.map((share) => {
              const percent = total > 0 ? (share.volumeTon / total) * 100 : 0;

              return (
                <li key={share.name} className="flex flex-col gap-1">
                  <span className="flex items-baseline justify-between gap-3 text-sm">
                    <span className="min-w-0 truncate font-medium">
                      {share.name}
                    </span>
                    <span className="shrink-0 tabular-nums">
                      <span className="font-bold">{this.format(percent)}%</span>{" "}
                      <span className="text-xs text-muted">
                        {this.format(share.volumeTon, 0)} {tonUnit}
                      </span>
                    </span>
                  </span>
                  <span className="h-1.5 overflow-hidden rounded-full bg-surface-secondary">
                    <span
                      className="block h-full rounded-full bg-accent"
                      style={{ width: `${percent}%` }}
                    />
                  </span>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="py-4 text-center text-sm text-muted">{empty}</p>
        )}
      </section>
    );
  }

  // What the batches are made of and where they were bought, by volume.
  private renderComposition() {
    const { language, location } = this.props;
    const t = getDictionary(language).pages.storage.detail;
    const materials = totalShares(
      location.batches.map((batch) => ({
        name: batch.materialDescription,
        volumeTon: batch.volumeTon,
      })),
    );
    const provinces = totalShares(
      location.batches.flatMap((batch) => batch.provinces),
    );

    return (
      <div className="grid gap-3 md:grid-cols-2">
        {this.renderShares(
          t.materials,
          <Sprout className="text-accent" size={16} />,
          materials,
          t.noData,
        )}
        {this.renderShares(
          t.provinces,
          <MapPin className="text-accent" size={16} />,
          provinces,
          t.noProvince,
        )}
      </div>
    );
  }

  private getBatchColumns(): DataTableColumn<StorageBatchModel>[] {
    const t = getDictionary(this.props.language).pages.storage;
    const tonUnit = getDictionary(this.props.language).charts.tonUnit;

    return [
      {
        key: "batch",
        label: t.batch,
        sortValue: (batch) => batch.batch,
        render: (batch) => (
          <span className="whitespace-nowrap font-semibold">{batch.batch}</span>
        ),
      },
      {
        key: "material",
        label: t.material,
        sortValue: (batch) => batch.materialDescription,
        cellClassName: "max-w-64 truncate",
        render: (batch) => <MaterialLabel name={batch.materialDescription} />,
      },
      {
        key: "lastDate",
        label: t.lastDate,
        sortValue: (batch) => batch.lastDocumentDate,
        cellClassName: "whitespace-nowrap",
        render: (batch) => batch.lastDocumentDate ?? "-",
      },
      {
        key: "volume",
        label: `${t.volume} (${tonUnit})`,
        align: "right",
        sortValue: (batch) => batch.volumeTon,
        cellClassName: "text-right tabular-nums",
        render: (batch) => this.format(batch.volumeTon, 0),
      },
      ...this.props.columns.map(
        (key): DataTableColumn<StorageBatchModel> => ({
          key,
          label: storageQualityLabels[key],
          align: "right",
          sortValue: (batch) => batch.values[key],
          cellClassName: "text-right tabular-nums",
          render: (batch) => this.format(batch.values[key]),
        }),
      ),
    ];
  }

  private renderAverages() {
    const { columns, language, location } = this.props;
    const t = getDictionary(language).pages.storage;

    return (
      <section className="flex flex-col gap-2">
        <h3 className="text-sm font-bold">{t.detail.averages}</h3>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-7">
          {/* %DRC has its own tile above. */}
          {columns
            .filter((key) => key !== "drc")
            .map((key) => {
              const limit = this.describeLimit(key);
              const range = this.describeRange(key);

              return (
                <div
                  key={key}
                  className="flex min-w-0 flex-col rounded-xl border border-separator/60 bg-surface-secondary/60 px-3 py-2.5"
                >
                  <span className="truncate text-xs font-semibold text-muted">
                    {storageQualityLabels[key]}
                  </span>
                  <span className="text-lg font-extrabold tabular-nums">
                    {this.format(location.averages[key])}
                  </span>
                  {range ? (
                    <span className="truncate text-xs tabular-nums text-muted">
                      <span className="font-semibold">{t.detail.range}</span>{" "}
                      {range}
                    </span>
                  ) : null}
                  {limit ? (
                    <span className="truncate text-xs font-semibold tabular-nums text-accent">
                      {limit}
                    </span>
                  ) : null}
                </div>
              );
            })}
        </div>
      </section>
    );
  }

  render() {
    const { factoryLabel, language, location, onClose } = this.props;
    const { shown } = this.state;
    const t = getDictionary(language).pages.storage;
    const tonUnit = getDictionary(language).charts.tonUnit;

    return (
      <Modal.Backdrop isOpen onOpenChange={(open) => !open && onClose()}>
        <Modal.Container placement="center" scroll="inside" size="lg">
          <Modal.Dialog className="max-h-[92vh] p-0 sm:max-w-6xl">
            <div className="flex min-h-0 flex-1 flex-col">
              <div className="flex shrink-0 items-start gap-3 border-b border-separator/70 px-5 py-4">
                <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent">
                  <Warehouse size={21} />
                </span>
                <div className="min-w-0 flex-1">
                  <Modal.Heading className="truncate text-lg font-bold text-foreground">
                    {location.plant} · {location.location}
                    {location.name ? (
                      <span className="font-normal text-muted">
                        {" "}
                        — {location.name}
                      </span>
                    ) : null}
                  </Modal.Heading>
                  <p className="mt-0.5 flex items-center gap-1 text-sm text-muted">
                    <Factory size={14} />
                    {location.factoryCode
                      ? factoryLabel(location.factoryCode)
                      : t.unknownFactory}
                  </p>
                </div>
                <Button.Native
                  aria-label={t.detail.close}
                  className="rounded-lg p-2 text-muted hover:bg-surface-secondary"
                  onClick={onClose}
                >
                  <X size={18} />
                </Button.Native>
              </div>
              <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto px-5 py-5">
                {location.closing ? (
                  <p className="flex items-start gap-2 rounded-xl bg-warning-soft px-4 py-3 text-sm text-warning">
                    <Lock className="mt-0.5 shrink-0" size={16} />
                    <span>
                      <span className="font-bold">{t.closing.badge}</span> —{" "}
                      {t.closing.detail(
                        location.closing.mergedBatches
                          .map((batch) => batch.batch)
                          .join(", "),
                        describeSystemLocations(location),
                      )}
                    </span>
                  </p>
                ) : null}
                <div className="grid gap-3 sm:grid-cols-3">
                  <KpiTile
                    hint={t.kpi.ofTotal(location.batchCount.toLocaleString())}
                    label={t.kpi.withQuality}
                    tone="success"
                    unit={t.kpi.batchUnit}
                    value={location.batches.length.toLocaleString()}
                  />
                  <KpiTile
                    label={t.volume}
                    tone="warning"
                    unit={tonUnit}
                    value={this.format(location.matchVolumeTon, 0)}
                  />
                  <KpiTile
                    hint={
                      this.describeRange("drc")
                        ? `${t.detail.range} ${this.describeRange("drc")}`
                        : t.kpi.weighted
                    }
                    label={t.kpi.drc}
                    unit="%"
                    value={this.format(location.averages.drc)}
                  />
                </div>
                {this.renderAverages()}
                {this.renderComposition()}
                <section className="flex flex-col gap-2">
                  <h3 className="text-sm font-bold">
                    {t.detail.batches}{" "}
                    <span className="font-normal text-muted">
                      ({location.batches.length.toLocaleString()})
                    </span>
                  </h3>
                  {location.batches.length ? (
                    <DataTable
                      columns={this.getBatchColumns()}
                      minWidth={760}
                      rowKey={(batch) => batch.batch}
                      rowLimit={shown}
                      rows={location.batches}
                    />
                  ) : (
                    <p className="rounded-xl border border-dashed border-separator px-4 py-8 text-center text-sm text-muted">
                      {t.detail.noData}
                    </p>
                  )}
                  {location.batches.length > shown ? (
                    <Button
                      bordered
                      borderColor="separator"
                      borderRadius="lg"
                      className="self-center"
                      size="sm"
                      type="button"
                      variant="outline"
                      onPress={() => this.setState({ shown: shown + pageSize })}
                    >
                      {t.showMore(
                        shown.toLocaleString(),
                        location.batches.length.toLocaleString(),
                      )}
                    </Button>
                  ) : null}
                </section>
              </div>
              <div className="flex shrink-0 justify-end border-t border-separator/70 px-5 py-4">
                <Button
                  bordered
                  borderColor="separator"
                  borderRadius="lg"
                  type="button"
                  variant="outline"
                  onPress={onClose}
                >
                  {t.detail.close}
                </Button>
              </div>
            </div>
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
    );
  }
}
