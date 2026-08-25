"use client";

import { Component } from "react";
import { Button } from "@/src/components/ui/button";
import { application } from "@/src/core/application";

class HomePage extends Component {
  render() {
    const page = application.pages.getRequired("home");
    return (
      <div className="flex min-h-[calc(100vh-8rem)] w-full items-center justify-center">
        <Button variant="tertiary">{page.title}</Button>
      </div>
    );
  }
}

export default HomePage;
