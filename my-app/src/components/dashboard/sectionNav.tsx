"use client";

import { Component, type MouseEvent } from "react";
import clsx from "clsx";
import type { DashboardSectionId } from "@/src/core/models/dashboard/dashboardSection.model";

export type SectionNavProps = {
  sections: {
    id: DashboardSectionId;
    navLabel: string;
  }[];
  className?: string;
};

type SectionNavState = {
  activeId: string | null;
  navbarHeight: number;
};

export class SectionNav extends Component<SectionNavProps, SectionNavState> {
  state: SectionNavState = {
    activeId: this.props.sections[0]?.id ?? null,
    navbarHeight: 0,
  };

  private observer: IntersectionObserver | null = null;

  componentDidMount() {
    const navbarEl = document.querySelector("nav");
    const navbarHeight = navbarEl?.getBoundingClientRect().height ?? 0;

    this.setState({ navbarHeight });

    this.observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((entry) => entry.isIntersecting);

        if (visible.length === 0) {
          return;
        }

        const topMost = visible.reduce((a, b) =>
          a.boundingClientRect.top < b.boundingClientRect.top ? a : b,
        );

        this.setState({ activeId: topMost.target.id });
      },
      {
        rootMargin: `-${navbarHeight + 56}px 0px -60% 0px`,
        threshold: [0, 0.25, 0.5, 1],
      },
    );

    this.props.sections.forEach((section) => {
      const el = document.getElementById(section.id);

      if (el) {
        this.observer?.observe(el);
      }
    });
  }

  componentWillUnmount() {
    this.observer?.disconnect();
  }

  private handleClick =
    (id: string) => (event: MouseEvent<HTMLAnchorElement>) => {
      event.preventDefault();
      document.getElementById(id)?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
      this.setState({ activeId: id });
      window.history.replaceState(null, "", `#${id}`);
    };

  render() {
    const { sections, className } = this.props;
    const { activeId, navbarHeight } = this.state;

    return (
      <div
        className={clsx(
          "sticky top-16 z-30 max-w-full overflow-hidden rounded-lg border border-black bg-surface/92 px-2 backdrop-blur-xl",
          className,
        )}
        style={navbarHeight ? { top: navbarHeight } : undefined}
      >
        <nav
          aria-label="ส่วนต่าง ๆ ของแดชบอร์ด"
          className="scrollbar-hide flex max-w-full gap-1.5 overflow-x-auto py-2"
        >
          {sections.map((section) => {
            const isActive = section.id === activeId;

            return (
              <a
                key={section.id}
                aria-current={isActive ? "true" : undefined}
                className={clsx(
                  "min-w-fit flex-1 shrink whitespace-nowrap rounded-md px-3 py-1.5 text-center text-xs font-semibold transition-colors sm:text-sm",
                  isActive
                    ? "bg-accent text-accent-foreground shadow-sm"
                    : "text-muted hover:bg-accent-soft hover:text-accent",
                )}
                href={`#${section.id}`}
                onClick={this.handleClick(section.id)}
              >
                {section.navLabel}
              </a>
            );
          })}
        </nav>
      </div>
    );
  }
}
