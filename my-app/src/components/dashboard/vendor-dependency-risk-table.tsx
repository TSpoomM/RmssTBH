"use client";

import { Component } from "react";
import clsx from "clsx";
import type {
  VendorDependencyRiskLevel,
  VendorDependencyRiskModel,
} from "@/src/core/models/dashboard/vendor-dependency-risk.model";

type VendorDependencyRiskTableProps = {
  data: VendorDependencyRiskModel[];
  description?: string;
  title?: string;
};

const riskLabel: Record<VendorDependencyRiskLevel, string> = {
  low: "ต่ำ",
  medium: "ปานกลาง",
  high: "สูง",
};

const riskClassName: Record<VendorDependencyRiskLevel, string> = {
  low: "text-success",
  medium: "text-warning",
  high: "text-danger",
};

const percentFormatter = new Intl.NumberFormat("th-TH", {
  maximumFractionDigits: 1,
  minimumFractionDigits: 1,
});

export class VendorDependencyRiskTable extends Component<VendorDependencyRiskTableProps> {
  render() {
    return (
      <div className="flex w-full min-w-0 flex-col gap-6">
        <div>
          <h2 className="text-2xl font-bold text-foreground">
            {this.props.title ??
              "ความเสี่ยงการพึ่งพาผู้ค้าขายรายใหญ่ระดับโรงงาน"}
          </h2>
          <p className="text-sm text-muted">
            {this.props.description ??
              "วัดจากสัดส่วนปริมาณรับซื้อของผู้ขายอันดับ 1 และผู้ขาย Top-2"}
          </p>
        </div>

        <div className="min-w-0 overflow-x-auto">
          <table className="w-full min-w-[900px] border-collapse text-left text-sm">
            <thead>
              <tr className="bg-[#1f4b23] text-white">
                <th className="border border-separator px-4 py-3 font-bold">
                  โรงงาน
                </th>
                <th className="border border-separator px-4 py-3 font-bold">
                  ผู้ขายอันดับ 1
                </th>
                <th className="border border-separator px-4 py-3 text-center font-bold">
                  สัดส่วนผู้ขาย #1
                </th>
                {/* <th className="border border-separator px-4 py-3 text-center font-bold">
                  สัดส่วนรวม Top-2
                </th> */}
                <th className="border border-separator px-4 py-3 text-center font-bold">
                  ระดับความเสี่ยง
                </th>
              </tr>
            </thead>
            <tbody>
              {this.props.data.map((item, index) => (
                <tr
                  key={item.factoryCode}
                  className={
                    index % 2 === 0 ? "bg-surface-secondary/60" : "bg-surface"
                  }
                >
                  <td className="border border-separator px-4 py-3 font-bold text-[#1f4b23]">
                    {item.factoryLabel}
                  </td>
                  <td className="border border-separator px-4 py-3">
                    <span className="block max-w-[28rem] truncate">
                      {item.topVendor}
                    </span>
                  </td>
                  <td className="border border-separator px-4 py-3 text-center tabular-nums">
                    {percentFormatter.format(item.topVendorShare)}%
                  </td>
                  {/* <td className="border border-separator px-4 py-3 text-center tabular-nums">
                    {percentFormatter.format(item.topTwoShare)}%
                  </td> */}
                  <td
                    className={clsx(
                      "border border-separator px-4 py-3 text-center font-bold",
                      riskClassName[item.riskLevel],
                    )}
                  >
                    {riskLabel[item.riskLevel]}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <p className="max-w-5xl text-base italic leading-8 text-foreground">
          โรงงานที่มีสัดส่วนผู้ขาย Top-1 ตั้งแต่ 50% ขึ้นไป มีความเสี่ยงสูง
          เพราะพึ่งพาผู้ขายรายใหญ่เกินครึ่งหนึ่งของปริมาณรับซื้อโรงงาน
        </p>
      </div>
    );
  }
}
