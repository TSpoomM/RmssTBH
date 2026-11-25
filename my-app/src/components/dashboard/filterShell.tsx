"use client";

import type {
  DashboardFilter,
  DashboardFilterOptions,
} from "@/src/core/models/filter";
import type { LanguageMode } from "@/src/lib/navigation";

import { Component, createRef, useTransition, type ReactNode } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import clsx from "clsx";
import { ChevronDown, ChevronUp, SlidersHorizontal, X } from "lucide-react";

import { FilterFields } from "@/src/components/dashboard/filterFields";
import {
  FilterHeader,
  FilterLoadingToast,
  FilterProgressBar,
} from "@/src/components/dashboard/filterShellParts";
import { DashboardSelectionContext } from "@/src/components/layout/kpiTile";
import { Button } from "@/src/components/ui/button";
import { DashboardNavigationContext } from "@/src/components/ui/dashboardNavigationContext";
import { getDictionary, type Dictionary } from "@/src/i18n/dictionary";
import { normalizeRegionAreaSelections } from "@/src/lib/dashboard/areas";
import {
  buildFilterQuery,
  parseFilterRecord,
  searchParamsToRecord,
} from "@/src/lib/dashboard/filter";

type DashboardFilterShellProps = {
  children: ReactNode;
  language: LanguageMode;
  options: DashboardFilterOptions;
};

type FilterShellComponentProps = DashboardFilterShellProps & {
  filter: DashboardFilter;
  isPending: boolean;
  onApply: (filter: DashboardFilter) => void;
};

type FilterShellComponentState = {
  isAwayFromTop: boolean;
  /** The panel at the top folded to its header; kept between visits. */
  isCollapsed: boolean;
  isOverlayOpen: boolean;
  filter: DashboardFilter;
};

const collapsedStorageKey = "rmss-filter-collapsed";

const filterKeys: (keyof DashboardFilter)[] = [
  "factoryCodes",
  "materialDescriptions",
  "vendors",
  "regions",
  "provinces",
  "districts",
  "subdistricts",
  "fromDate",
  "toDate",
];

class FilterShellComponent extends Component<
  FilterShellComponentProps,
  FilterShellComponentState
> {
  private static countActiveFilters(filter: DashboardFilter) {
    return filterKeys.filter((key) => {
      const value = filter[key];

      return Array.isArray(value) ? value.length > 0 : Boolean(value);
    }).length;
  }
  private topPanelRef = createRef<HTMLElement>();

  state: FilterShellComponentState = {
    isAwayFromTop: false,
    isCollapsed: false,
    isOverlayOpen: false,
    filter: this.props.filter,
  };

  componentDidMount() {
    window.addEventListener("scroll", this.handleScroll, { passive: true });
    window.addEventListener("resize", this.handleScroll);
    window.addEventListener("keydown", this.handleKeyDown);
    this.handleScroll();
    try {
      if (window.localStorage.getItem(collapsedStorageKey) === "1") {
        this.setState({ isCollapsed: true });
      }
    } catch {
      // Storage can be unavailable (private mode); default to expanded.
    }
  }

  componentWillUnmount() {
    window.removeEventListener("scroll", this.handleScroll);
    window.removeEventListener("resize", this.handleScroll);
    window.removeEventListener("keydown", this.handleKeyDown);
  }

  private handleScroll = () => {
    const panel = this.topPanelRef.current;

    if (!panel) {
      return;
    }

    const topOffset = window.innerWidth < 1024 ? 56 : 0;
    const isAwayFromTop = panel.getBoundingClientRect().bottom <= topOffset;

    if (isAwayFromTop !== this.state.isAwayFromTop) {
      this.setState({
        isAwayFromTop,
        isOverlayOpen: isAwayFromTop && this.state.isOverlayOpen,
      });
    }
  };

  private handleKeyDown = (event: KeyboardEvent) => {
    if (event.key === "Escape" && this.state.isOverlayOpen) {
      this.setState({ isOverlayOpen: false });
    }
  };

  private toggleCollapsed = () => {
    this.setState(
      (state) => ({ isCollapsed: !state.isCollapsed }),
      () => {
        try {
          window.localStorage.setItem(
            collapsedStorageKey,
            this.state.isCollapsed ? "1" : "0",
          );
        } catch {
          // Ignore storage failures; the toggle still works for this visit.
        }
      },
    );
  };

  private toggleOverlay = () => {
    this.setState((state) => ({ isOverlayOpen: !state.isOverlayOpen }));
  };

  componentDidUpdate(prevProps: FilterShellComponentProps) {
    if (
      buildFilterQuery(prevProps.filter) !==
        buildFilterQuery(this.props.filter) &&
      buildFilterQuery(this.state.filter) !==
        buildFilterQuery(this.props.filter)
    ) {
      this.setState({ filter: this.props.filter });
    }
  }

  private getDictionary(): Dictionary["filterShell"] {
    return getDictionary(this.props.language).filterShell;
  }

  // Applies a change, dropping areas no longer inside the regions, provinces
  // or districts chosen.
  private update = (patch: Partial<DashboardFilter>) => {
    this.setState(
      (state) => {
        const filter = { ...state.filter, ...patch };

        return {
          filter: {
            ...filter,
            ...normalizeRegionAreaSelections(
              filter.regions,
              filter.provinces,
              filter.districts,
              filter.subdistricts,
            ),
          },
        };
      },
      () => {
        this.props.onApply(this.state.filter);
      },
    );
  };

  private handleReset = () => {
    this.setState({ filter: {} });
    this.props.onApply({});
  };

  private renderFilterPanel(isFloating: boolean) {
    const { isPending, language, options } = this.props;
    const { filter } = this.state;
    const t = this.getDictionary();
    const activeCount = FilterShellComponent.countActiveFilters(filter);
    // The floating panel (opened after scrolling down) is always whole.
    const isCollapsed = !isFloating && this.state.isCollapsed;

    return (
      <section
        ref={isFloating ? undefined : this.topPanelRef}
        aria-hidden={!isFloating && this.state.isAwayFromTop ? true : undefined}
        aria-label={t.header.title}
        className={clsx(
          "relative flex min-w-0 flex-col gap-4 rounded-2xl border border-accent/30 bg-surface shadow-[0_8px_24px_rgba(15,36,23,0.12)]",
          isCollapsed ? "p-3 sm:px-5" : "p-3 sm:p-5",
          isFloating
            ? "max-h-[calc(100dvh-5rem)] w-full overflow-y-auto"
            : "w-full",
        )}
        inert={!isFloating && this.state.isAwayFromTop}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0 flex-1">
            <FilterHeader
              activeCount={activeCount}
              isResetDisabled={activeCount === 0}
              t={t}
              onReset={this.handleReset}
            />
          </div>
          {isFloating ? null : (
            <Button.Native
              aria-expanded={!isCollapsed}
              aria-label={isCollapsed ? t.header.expand : t.header.collapse}
              className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg border border-separator px-3 text-sm font-semibold text-muted transition-colors hover:border-accent hover:text-accent"
              title={isCollapsed ? t.header.expand : t.header.collapse}
              type="button"
              onClick={this.toggleCollapsed}
            >
              {isCollapsed ? (
                <ChevronDown size={16} />
              ) : (
                <ChevronUp size={16} />
              )}
              <span className="hidden sm:inline">
                {isCollapsed ? t.header.expand : t.header.collapse}
              </span>
            </Button.Native>
          )}
          {isFloating ? (
            <Button.Native
              aria-label={language === "th" ? "ปิดตัวกรอง" : "Close filters"}
              className="grid size-9 shrink-0 place-items-center rounded-lg hover:bg-accent-soft"
              type="button"
              onClick={this.toggleOverlay}
            >
              <X size={18} />
            </Button.Native>
          ) : null}
        </div>

        {isCollapsed ? null : (
          <FilterFields
            filter={filter}
            language={language}
            options={options}
            t={t}
            onChange={this.update}
          />
        )}

        {isPending ? <FilterProgressBar /> : null}
      </section>
    );
  }

  render() {
    const { children, isPending, language } = this.props;
    const { filter, isAwayFromTop, isOverlayOpen } = this.state;
    const t = this.getDictionary();
    const activeCount = FilterShellComponent.countActiveFilters(filter);

    return (
      <div className="flex min-w-0 flex-col gap-5">
        {this.renderFilterPanel(false)}

        {isAwayFromTop && !isOverlayOpen ? (
          <Button.Native
            aria-expanded={false}
            aria-label={t.header.title}
            className="fixed right-4 top-16 z-40 flex size-12 items-center justify-center rounded-xl border border-accent/30 bg-surface text-accent shadow-lg lg:right-8 lg:top-4"
            type="button"
            onClick={this.toggleOverlay}
          >
            <SlidersHorizontal size={20} />
            {activeCount > 0 ? (
              <span className="absolute -right-1 -top-1 grid size-5 place-items-center rounded-full bg-accent text-[0.6111rem] font-bold text-accent-foreground">
                {activeCount}
              </span>
            ) : null}
          </Button.Native>
        ) : null}

        {isAwayFromTop && isOverlayOpen ? (
          <div className="fixed inset-0 z-40">
            <Button.Native
              aria-label={language === "th" ? "ปิดตัวกรอง" : "Close filters"}
              className="absolute inset-0 bg-black/20"
              type="button"
              onClick={this.toggleOverlay}
            />
            <div className="absolute left-4 right-4 top-16 sm:left-auto sm:w-[min(48rem,calc(100vw-2rem))] lg:right-8 lg:top-4">
              {this.renderFilterPanel(true)}
            </div>
          </div>
        ) : null}

        <div aria-busy={isPending} className="flex min-w-0 flex-col gap-5">
          {children}
        </div>

        {isPending ? <FilterLoadingToast t={t} /> : null}
      </div>
    );
  }
}

export function DashboardFilterShell(props: DashboardFilterShellProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();
  const filter = parseFilterRecord(
    searchParamsToRecord(new URLSearchParams(searchParams)),
  );

  const handleApply = (filter: DashboardFilter) => {
    startTransition(() => {
      router.replace(
        `${pathname}${buildFilterQuery(filter, new URLSearchParams(searchParams))}`,
        {
          scroll: false,
        },
      );
    });
  };

  return (
    <DashboardNavigationContext.Provider
      value={{ router, pathname, searchParams }}
    >
      <DashboardSelectionContext.Provider value={filter}>
        <FilterShellComponent
          {...props}
          filter={filter}
          isPending={isPending}
          onApply={handleApply}
        />
      </DashboardSelectionContext.Provider>
    </DashboardNavigationContext.Provider>
  );
}
