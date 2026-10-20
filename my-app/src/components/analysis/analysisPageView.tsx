"use client";

import { Component } from "react";
import { AnalysisWorkspace } from "@/src/components/analysis/analysisWorkspace";
import { PageHeader } from "@/src/components/layout/pageHeader";
import type {
  AnalysisViewModel,
  AnalysisWidgetView,
} from "@/src/core/models/analysis/analysisWidget.model";
import type { LanguageMode } from "@/src/lib/navigation";

type AnalysisPageViewProps = {
  items: AnalysisWidgetView[];
  language: LanguageMode;
  savedViews: AnalysisViewModel[];
};

export class AnalysisPageView extends Component<AnalysisPageViewProps> {
  render() {
    const { items, language, savedViews } = this.props;

    return (
      <>
        <PageHeader language={language} pageKey="analysis" />
        <AnalysisWorkspace
          items={items}
          language={language}
          savedViews={savedViews}
        />
      </>
    );
  }
}
