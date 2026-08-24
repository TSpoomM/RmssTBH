"use client";

import { Component } from "react";
import { PageHeading } from "@/src/components/page-heading";
import { application } from "@/src/core/application";

class AboutPage extends Component {
  render() {
    const page = application.pages.getRequired("about");

    return (
      <div>
        <PageHeading page={page} />
      </div>
    );
  }
}

export default AboutPage;
