"use client";

import type { LanguageMode } from "@/src/lib/navigation";

import { Component } from "react";

import { Panel, PanelHeader } from "@/src/components/layout/panel";
import { getDictionary } from "@/src/i18n/dictionary";
import { integerFormatter } from "@/src/lib/formatters";

export type RankedByFactoryItem = {
  factoryCode: string;
  factoryLabel: string;
  name: string;
  rank: number;
  totalVolumeTon: number;
};

type TopByFactoryProps = {
  data: RankedByFactoryItem[];
  description?: string;
  language: LanguageMode;
  title: string;
};

export class TopByFactory extends Component<TopByFactoryProps> {
  render() {
    const { data, description, language, title } = this.props;

    const t = getDictionary(language).topByFactory;

    const factories = new Map<string, RankedByFactoryItem[]>();

    data.forEach((item) => {
      const group = factories.get(item.factoryCode) ?? [];

      group.push(item);
      factories.set(item.factoryCode, group);
    });

    return (
      <Panel>
        <PanelHeader description={description} title={title} />
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 2xl:grid-cols-3">
          {Array.from(factories, ([factoryCode, items]) => {
            const maxVolume = Math.max(
              ...items.map((item) => item.totalVolumeTon),
              1,
            );

            return (
              <div
                key={factoryCode}
                className="flex min-w-0 flex-col gap-2.5 rounded-xl border border-separator/70 bg-surface-secondary/50 p-3.5"
              >
                <p className="truncate text-sm font-extrabold text-foreground">
                  {items[0]?.factoryLabel ?? factoryCode}
                </p>
                <ol className="flex flex-col gap-2">
                  {items.map((item) => (
                    <li key={`${factoryCode}-${item.rank}`} className="min-w-0">
                      <div className="flex items-baseline justify-between gap-2 text-xs">
                        <span className="min-w-0 truncate font-semibold text-foreground">
                          <span className="mr-1.5 text-muted">
                            {item.rank}.
                          </span>
                          {item.name}
                        </span>
                        <span className="shrink-0 font-bold tabular-nums text-foreground">
                          {integerFormatter.format(item.totalVolumeTon)}
                          {t.tonSuffix}
                        </span>
                      </div>
                      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-surface-tertiary">
                        <div
                          className="h-full rounded-full bg-accent"
                          style={{
                            width: `${(item.totalVolumeTon / maxVolume) * 100}%`,
                          }}
                        />
                      </div>
                    </li>
                  ))}
                </ol>
              </div>
            );
          })}
        </div>
      </Panel>
    );
  }
}
