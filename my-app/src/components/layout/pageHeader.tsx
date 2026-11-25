"use client";

import type { LanguageMode } from "@/src/lib/navigation";
import type { PageKey } from "@/src/core/models/pages";

import { Component } from "react";

import { getDictionary } from "@/src/i18n/dictionary";

type PageHeaderProps = {
  language: LanguageMode;
  pageKey: PageKey;
};

export class PageHeader extends Component<PageHeaderProps> {
  render() {
    const { language, pageKey } = this.props;

    const dictionary = getDictionary(language);
    const page = dictionary.pages[pageKey];
    const description = "description" in page ? page.description : undefined;

    return (
      <header className="flex flex-col gap-1 border-b border-separator/70 pb-4">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-accent">
          {dictionary.pageHeader.brand}
        </p>
        <h1 className="text-2xl font-extrabold leading-tight text-foreground sm:text-3xl">
          {page.title}
        </h1>
        {description ? (
          <p className="text-sm text-muted sm:text-base">{description}</p>
        ) : null}
      </header>
    );
  }
}
