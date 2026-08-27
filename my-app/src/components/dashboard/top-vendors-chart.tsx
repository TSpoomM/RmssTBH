"use client";

import { Component } from "react";
import type { TopVendorModel } from "@/src/core/models/dashboard/top-vendor.model";
import { decimalFormatter } from "@/src/lib/formatters";

type TopVendorsChartProps = {
  data: TopVendorModel[];
};

export class TopVendorsChart extends Component<TopVendorsChartProps> {
  render() {
    const maxValue = Math.max(
      ...this.props.data.map((item) => item.totalVolumeTon),
      0,
    );

    return (
      <div className="flex w-full min-w-0 flex-col gap-6">
        <div>
          <h2 className="text-2xl font-bold text-foreground">
            10 อันดับผู้ขายสูงสุด
          </h2>
          <p className="text-sm text-muted">เรียงตามปริมาณรับซื้อรวม หน่วย: ตัน</p>
        </div>

        <div className="flex flex-col gap-3">
          {this.props.data.map((item) => {
            const width = maxValue
              ? Math.max((item.totalVolumeTon / maxValue) * 100, 3)
              : 0;

            return (
              <div
                key={`${item.rank}-${item.vendor}`}
                className="grid min-w-0 grid-cols-[2.5rem_minmax(0,13rem)_1fr] items-center gap-3"
              >
                <span className="grid size-9 place-items-center rounded-full bg-accent-soft text-sm font-bold text-accent">
                  {item.rank}
                </span>
                <span className="min-w-0 truncate text-sm font-semibold text-foreground sm:text-base">
                  {item.vendor}
                </span>
                <div className="flex min-w-0 items-center gap-3">
                  <div className="h-8 min-w-0 flex-1 rounded-sm bg-surface-tertiary">
                    <div
                      aria-label={`${item.vendor}: ${decimalFormatter.format(
                        item.totalVolumeTon,
                      )} ตัน`}
                      className="h-full rounded-sm bg-[#1f4b23]"
                      role="img"
                      style={{ width: `${width}%` }}
                    />
                  </div>
                  <span className="w-24 shrink-0 text-right text-sm font-semibold tabular-nums text-foreground">
                    {decimalFormatter.format(item.totalVolumeTon)}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }
}
