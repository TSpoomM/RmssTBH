"use client";

import { Component } from "react";
import { PageHeading } from "@/src/components/page-heading";
import { application } from "@/src/core/application";

class PricingPage extends Component {
  render() {
    const page = application.pages.getRequired("pricing");

    return (
      <div>
        <PageHeading page={page} />
      </div>
    );
  }
}

export default PricingPage;
