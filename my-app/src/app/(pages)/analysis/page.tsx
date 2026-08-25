"use client";

import { Component } from "react";
import { Card } from "@/src/components/ui/card";
import { PageHeading } from "@/src/components/page-heading";
import { application } from "@/src/core/application";

class AnalysisPage extends Component {
  render() {
    const page = application.pages.getRequired("analysis");

    return (
      <div className="mx-auto flex w-full max-w-5xl flex-col items-center justify-center gap-8 px-6 py-10">
        <PageHeading page={page} />
        <Card
          borderColor="accent"
          contentAlign="center"
          description="พื้นที่สำหรับวาง dashboard, chart, หรือผลวิเคราะห์ต่อไป"
          title="Analysis"
          variant="secondary"
        />
      </div>
    );
  }
}

export default AnalysisPage;
