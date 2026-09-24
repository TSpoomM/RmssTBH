"use client";

import { Component } from "react";
import { PageHeader } from "@/src/components/layout/pageHeader";
import { Toast } from "@/src/components/ui/toast";
import { application } from "@/src/core/application";
import { ChartSections } from "./_components/chartSections";
import { FeedbackSections } from "./_components/feedbackSections";
import { FormSections } from "./_components/formSections";
import { timeline } from "./_components/fixtures";

type SandboxPageState = {
  raceIndex: number;
};

class SandboxPage extends Component<object, SandboxPageState> {
  private raceInterval?: number;

  state: SandboxPageState = {
    raceIndex: 0,
  };

  componentDidMount() {
    this.raceInterval = window.setInterval(() => {
      this.setState((state) => ({
        raceIndex: (state.raceIndex + 1) % timeline.length,
      }));
    }, 1500);
  }

  componentWillUnmount() {
    if (this.raceInterval) {
      window.clearInterval(this.raceInterval);
    }
  }

  render() {
    const page = application.pages.getRequired("sandbox");

    return (
      <div className="mx-auto flex w-full flex-col gap-8 py-10">
        <Toast />
        <PageHeader page={page} />

        <section className="grid gap-6 lg:grid-cols-2">
          <FormSections />
          <FeedbackSections />
          <ChartSections raceIndex={this.state.raceIndex} />
        </section>
      </div>
    );
  }
}

export default SandboxPage;
