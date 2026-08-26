"use client";

import { Component } from "react";
import { Card } from "@/src/components/ui/card";
import { StatCard } from "@/src/components/ui/stat-card";
import { PageHeading } from "@/src/components/page-heading";
import { SectionNav } from "@/src/components/section-nav";
import type { PageModel } from "@/src/core/models/page.model";
import type { DashboardSectionModel } from "@/src/core/models/dashboard-section.model";
import type { DashboardStatModel } from "@/src/core/models/dashboard-stat.model";

export type DashboardViewProps = {
  page: PageModel;
  sections: DashboardSectionModel[];
  summaryStats: DashboardStatModel[];
};

export class DashboardView extends Component<DashboardViewProps> {
  render() {
    const { page, sections, summaryStats } = this.props;

    return (
      <div className="flex w-full flex-col gap-8 py-10">
        <PageHeading page={page} />

        <section
          aria-label="สรุปภาพรวม"
          className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
        >
          {summaryStats.map((stat) => (
            <StatCard
              key={stat.id}
              description={stat.description}
              id={stat.id}
              label={stat.label}
              tone={stat.tone}
              unit={stat.unit}
              value={stat.value}
            />
          ))}
        </section>

        <SectionNav sections={sections} />

        <div className="flex flex-col gap-10">
          {sections.map((section) => (
            <section key={section.id} className="scroll-mt-36" id={section.id}>
              <Card
                borderColor="accent"
                contentAlign="center"
                description={section.description}
                title={section.title}
                variant="secondary"
              />
            </section>
          ))}
        </div>
      </div>
    );
  }
}
