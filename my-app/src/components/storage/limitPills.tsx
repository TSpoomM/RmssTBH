"use client";

import type { StorageQualityLimit } from "@/src/core/models/storage/storageLocation.model";

import { Component } from "react";

import {
  describeStorageLimit,
  storageQualityLabels,
} from "@/src/lib/storageQuality";

/** Quality limits as a pill per quality ("≥ 70" or "50 – 60"), or a note when there are none. */
export class LimitPills extends Component<{
  limits: StorageQualityLimit[];
  none: string;
}> {
  render() {
    const { limits, none } = this.props;

    if (!limits.length) {
      return <span className="text-sm text-muted">{none}</span>;
    }

    return (
      <span className="flex flex-wrap gap-1.5">
        {[...new Set(limits.map((limit) => limit.key))].map((key) => (
          <span
            key={key}
            className="inline-flex items-baseline gap-1 rounded-md border border-accent/25 bg-accent-soft px-2 py-0.5 text-xs tabular-nums text-accent"
          >
            <span className="font-bold">{storageQualityLabels[key]}</span>
            <span className="font-medium">
              {describeStorageLimit(limits, key)}
            </span>
          </span>
        ))}
      </span>
    );
  }
}
