"use client";

import { Component } from "react";

import { ChartSections } from "@/src/components/pages/sandbox/chartSections";
import { FeedbackSections } from "@/src/components/pages/sandbox/feedbackSections";
import { FormSections } from "@/src/components/pages/sandbox/formSections";
import { timeline } from "@/src/components/pages/sandbox/fixtures";
import { PageHeader } from "@/src/components/layout/pageHeader";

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
    return (
      <div className="mx-auto flex w-full flex-col gap-8 py-10">
        {/* Dev-only page: not worth wiring the language toggle here. */}
        <PageHeader language="th" pageKey="sandbox" />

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
