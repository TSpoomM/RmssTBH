"use client";

import { Component, type ReactNode } from "react";

export class SandboxFrame extends Component<{ children: ReactNode }> {
  render() {
    return (
      <section className="flex min-h-[calc(100vh-12rem)] w-full flex-col items-center justify-center gap-4 py-8 md:py-10">
        {this.props.children}
      </section>
    );
  }
}
