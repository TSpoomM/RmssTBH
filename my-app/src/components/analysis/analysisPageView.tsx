"use client";

import { Component } from "react";
import { AnalysisWorkspace } from "@/src/components/analysis/analysisWorkspace";
import type { AnalysisSavedViewActions } from "@/src/components/analysis/analysisSavedViews";
import { PageHeader } from "@/src/components/layout/pageHeader";
import type {
  AnalysisViewModel,
  AnalysisWidgetView,
} from "@/src/core/models/analysis/analysisWidget.model";
import type { LanguageMode } from "@/src/lib/navigation";

type AnalysisPageViewProps = AnalysisSavedViewActions & {
  items: AnalysisWidgetView[];
  language: LanguageMode;
  savedViews: AnalysisViewModel[];
};

export class AnalysisPageView extends Component<AnalysisPageViewProps> {
  render() {
    const { deleteView, items, language, savedViews, saveView } = this.props;

    return (
      <>
        <PageHeader language={language} pageKey="analysis" />
        <AnalysisWorkspace
          deleteView={deleteView}
          items={items}
          language={language}
          savedViews={savedViews}
          saveView={saveView}
        />
      </>
    );
  }
}
