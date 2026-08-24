"use client";

import { Component } from "react";
import { PageHeading } from "@/src/components/page-heading";
import { application } from "@/src/core/application";

class BlogPage extends Component {
  render() {
    const page = application.pages.getRequired("blog");

    return (
      <div>
        <PageHeading page={page} />
      </div>
    );
  }
}

export default BlogPage;
