"use client";

import type { AnalysisSavedViewActions } from "@/src/components/pages/analysis/savedViews";
import type { AnalysisFilterChoices } from "@/src/components/pages/analysis/widgetEditor";
import type {
  AnalysisViewModel,
  AnalysisWidgetView,
} from "@/src/core/models/analysis";
import type { LanguageMode } from "@/src/lib/navigation";

import { Component } from "react";

import { PageHeader } from "@/src/components/layout/pageHeader";
import { AnalysisWorkspace } from "@/src/components/pages/analysis/workspace";

type AnalysisPageViewProps = AnalysisSavedViewActions & {
  choices: AnalysisFilterChoices;
  items: AnalysisWidgetView[];
  language: LanguageMode;
  savedViews: AnalysisViewModel[];
  /** Admins and above make and change shared templates. */
  canManageShared: boolean;
  /** Super admins download every purchase line. */
  canExportRawData: boolean;
};

export class AnalysisPageView extends Component<AnalysisPageViewProps> {
  render() {
    const {
      choices,
      deleteView,
      items,
      language,
      savedViews,
      canManageShared,
      canExportRawData,
      saveView,
      updateView,
    } = this.props;

    return (
      <>
        <PageHeader language={language} pageKey="analysis" />
        <AnalysisWorkspace
          canExportRawData={canExportRawData}
          canManageShared={canManageShared}
          choices={choices}
          deleteView={deleteView}
          items={items}
          language={language}
          saveView={saveView}
          savedViews={savedViews}
          updateView={updateView}
        />
      </>
    );
  }
}
