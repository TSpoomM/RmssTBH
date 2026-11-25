"use client";

import type { LanguageMode } from "@/src/lib/navigation";

import { Component } from "react";

import { Button } from "@/src/components/ui/button";
import { getDictionary } from "@/src/i18n/dictionary";

type RouteErrorProps = {
  error: Error;
  reset: () => void;
};

type RouteErrorState = { language: LanguageMode };

// The root layout sets <html lang> from the language cookie.
const pageLanguage = (): LanguageMode =>
  document.documentElement.lang === "en" ? "en" : "th";

export default class RouteError extends Component<
  RouteErrorProps,
  RouteErrorState
> {
  state: RouteErrorState = { language: "th" };

  componentDidMount() {
    console.error(this.props.error);
    this.setState({ language: pageLanguage() });
  }

  componentDidUpdate(previousProps: RouteErrorProps) {
    if (previousProps.error !== this.props.error) {
      console.error(this.props.error);
    }
  }

  render() {
    const t = getDictionary(this.state.language).errorPage;

    return (
      <div className="flex flex-col items-start gap-3 py-6">
        <h2 className="text-lg font-semibold">{t.title}</h2>
        <Button variant="primary" onClick={() => this.props.reset()}>
          {t.retry}
        </Button>
      </div>
    );
  }
}
