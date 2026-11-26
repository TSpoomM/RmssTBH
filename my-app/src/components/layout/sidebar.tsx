"use client";

import type { LanguageMode } from "@/src/lib/navigation";
import type { MenuItem } from "@/src/core/models/pages";
import type { SessionUser } from "@/src/lib/auth/token";

import { Component } from "react";
import Image from "next/image";
import NextLink from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import clsx from "clsx";
import { LogOut, Menu, PanelLeftClose, PanelLeftOpen, X } from "lucide-react";

import { Button } from "@/src/components/ui/button";
import { ThemeSwitch } from "@/src/components/layout/themeSwitch";
import { navigationIcons } from "@/src/components/layout/navigationIcons";
import { siteConfig } from "@/src/config/site";
import { useLanguagePreference } from "@/src/hooks/language";
import {
  buildFilterQuery,
  parseFilterRecord,
  searchParamsToRecord,
} from "@/src/lib/dashboard/filter";
import { getDictionary } from "@/src/i18n/dictionary";
import { logout } from "@/src/app/login/actions";
import { canOpenPage, type Role } from "@/src/lib/auth/roles";
import { displayName } from "@/src/lib/auth/displayName";

type SidebarProps = {
  language: LanguageMode;
  pathname: string;
  filterQuery: string;
  setLanguage: (language: LanguageMode) => void;
  user: SessionUser | null;
  /** The signed-in user's role: the menu shows only what it may open. */
  userRole: Role | null;
};

type SidebarState = {
  isCollapsed: boolean;
  isMobileOpen: boolean;
};

const collapsedStorageKey = "rmss-sidebar-collapsed";
const navGroups = ["dashboard", "tools"] as const;

class SidebarComponent extends Component<SidebarProps, SidebarState> {
  state: SidebarState = {
    isCollapsed: false,
    isMobileOpen: false,
  };

  componentDidMount() {
    try {
      if (window.localStorage.getItem(collapsedStorageKey) === "1") {
        this.setState({ isCollapsed: true });
      }
    } catch {
      // Storage can be unavailable (private mode); default to expanded.
    }
  }

  componentDidUpdate(prevProps: SidebarProps) {
    if (prevProps.pathname !== this.props.pathname && this.state.isMobileOpen) {
      this.setState({ isMobileOpen: false });
    }
  }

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

  private openMobile = () => {
    this.setState({ isMobileOpen: true });
  };

  private closeMobile = () => {
    this.setState({ isMobileOpen: false });
  };

  private isActive(href: string) {
    return (
      this.props.pathname === href || this.props.pathname.startsWith(`${href}/`)
    );
  }

  private getNavLabel(item: MenuItem) {
    return getDictionary(this.props.language).sidebar.items[item.key];
  }

  private renderBrand(isCollapsed: boolean) {
    return (
      <NextLink
        className={clsx(
          "flex min-w-0 items-center gap-3 rounded-xl text-[var(--sidebar-foreground)] no-underline",
          // Alone in the narrow rail, the logo sits in its middle, in line
          // with the icons under it.
          isCollapsed && "justify-center",
        )}
        href={`/purchasing${this.props.filterQuery}`}
      >
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-white/95 p-1">
          <Image
            priority
            alt={`${siteConfig.name} logo`}
            className="h-8 w-8 object-contain"
            height={100}
            src="/Logo.png"
            width={100}
          />
        </span>
        {isCollapsed ? null : (
          <span className="min-w-0">
            <span className="block truncate text-lg font-extrabold leading-tight">
              {siteConfig.name}
            </span>
            <span className="block truncate text-xs text-[var(--sidebar-muted)]">
              Raw Material Smart System
            </span>
          </span>
        )}
      </NextLink>
    );
  }

  private renderNav(isCollapsed: boolean) {
    const { language, filterQuery } = this.props;
    const t = getDictionary(language).sidebar;

    return (
      <nav aria-label={t.mainNav} className="flex flex-col gap-5">
        {navGroups.map((group) => {
          const items = siteConfig.navItems.filter(
            (item: MenuItem) =>
              (item.group ?? "dashboard") === group &&
              canOpenPage(this.props.userRole, item.key),
          );

          if (items.length === 0) {
            return null;
          }

          return (
            <div key={group} className="flex flex-col gap-1">
              {isCollapsed ? (
                <span className="mx-auto mb-1 h-px w-8 bg-[var(--sidebar-border)]" />
              ) : (
                <p className="px-3 pb-1 text-xs font-semibold text-[var(--sidebar-muted)]">
                  {t.groups[group]}
                </p>
              )}
              <ul className="flex flex-col gap-1">
                {items.map((item: MenuItem) => {
                  const Icon = navigationIcons[item.key];
                  const isActive = this.isActive(item.href);
                  const label = this.getNavLabel(item);

                  return (
                    <li key={item.href}>
                      <NextLink
                        aria-current={isActive ? "page" : undefined}
                        className={clsx(
                          "group flex h-11 items-center gap-3 rounded-xl text-sm font-semibold transition-colors",
                          isCollapsed ? "justify-center px-0" : "px-3",
                          isActive
                            ? "bg-[var(--sidebar-active)] text-[var(--sidebar-active-foreground)] shadow-sm"
                            : "text-[var(--sidebar-foreground)]/85 hover:bg-[var(--sidebar-hover)] hover:text-[var(--sidebar-foreground)]",
                        )}
                        href={`${item.href}${filterQuery}`}
                        title={isCollapsed ? label : undefined}
                        onClick={this.closeMobile}
                      >
                        {Icon ? (
                          <Icon
                            className="shrink-0"
                            size={19}
                            strokeWidth={2.2}
                          />
                        ) : null}
                        {isCollapsed ? null : (
                          <span className="truncate">{label}</span>
                        )}
                      </NextLink>
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </nav>
    );
  }

  private renderLanguageSwitch(isCollapsed: boolean) {
    const { language, setLanguage } = this.props;
    const options = [
      { key: "th" as const, label: "ไทย" },
      { key: "en" as const, label: "EN" },
    ];

    if (isCollapsed) {
      const next = language === "th" ? "en" : "th";

      return (
        <Button.Native
          aria-label="Switch language"
          className="grid size-10 place-items-center rounded-xl text-xs font-bold text-[var(--sidebar-foreground)] hover:bg-[var(--sidebar-hover)]"
          type="button"
          onClick={() => setLanguage(next)}
        >
          {language === "th" ? "ไทย" : "EN"}
        </Button.Native>
      );
    }

    return (
      <div
        aria-label="Language mode"
        className="inline-flex h-10 flex-1 items-center gap-1 rounded-xl bg-[var(--sidebar-hover)] p-1"
        role="group"
      >
        {options.map((option) => {
          const isActive = language === option.key;

          return (
            <Button.Native
              key={option.key}
              aria-pressed={isActive}
              className={clsx(
                "h-8 flex-1 rounded-lg text-xs font-bold transition-colors",
                isActive
                  ? "bg-[var(--sidebar-active)] text-[var(--sidebar-active-foreground)]"
                  : "text-[var(--sidebar-muted)] hover:text-[var(--sidebar-foreground)]",
              )}
              type="button"
              onClick={() => setLanguage(option.key)}
            >
              {option.label}
            </Button.Native>
          );
        })}
      </div>
    );
  }

  // Language and theme controls sit right under the brand so they are always
  // in view without scrolling to the bottom of the sidebar.
  private renderControls(isCollapsed: boolean) {
    return (
      <div
        className={clsx(
          "flex gap-2 border-b border-[var(--sidebar-border)] pb-4",
          isCollapsed ? "flex-col items-center" : "items-center",
        )}
      >
        {this.renderLanguageSwitch(isCollapsed)}
        <ThemeSwitch
          className="size-10 rounded-xl text-[var(--sidebar-foreground)] hover:bg-[var(--sidebar-hover)]"
          size={19}
        />
      </div>
    );
  }

  // Kept on its own row, always flush right above the logo, so repeated
  // clicks land on it reliably — it used to sit in the controls row above,
  // where the language switch's layout change (pill vs. single button)
  // shifted it left/right and made it a moving target.
  private renderCollapseToggle(isCollapsed: boolean) {
    const t = getDictionary(this.props.language).sidebar;

    return (
      <div className="flex">
        <Button.Native
          aria-label={isCollapsed ? t.expandMenu : t.collapseMenu}
          className="grid h-9 w-full place-items-center rounded-lg text-[var(--sidebar-foreground)] hover:bg-[var(--sidebar-hover)]"
          type="button"
          onClick={this.toggleCollapsed}
        >
          {isCollapsed ? (
            <PanelLeftOpen size={17} />
          ) : (
            <PanelLeftClose size={17} />
          )}
        </Button.Native>
      </div>
    );
  }

  // Who is signed in, at the bottom, with the way out. Collapsed, only the
  // sign-out button shows, the name in its tooltip.
  private renderUser(isCollapsed: boolean) {
    const { user } = this.props;
    const t = getDictionary(this.props.language).sidebar;

    if (!user) return null;
    const name = displayName(user, this.props.language);
    const initial = name.trim().charAt(0).toUpperCase() || "?";

    return (
      <form
        action={logout}
        className={clsx(
          "flex items-center gap-2 border-t border-[var(--sidebar-border)] pt-4",
          isCollapsed && "flex-col",
        )}
      >
        <span
          aria-hidden
          className="grid size-10 shrink-0 place-items-center rounded-xl bg-[var(--sidebar-hover)] text-sm font-bold text-[var(--sidebar-foreground)]"
          title={isCollapsed ? name : undefined}
        >
          {initial}
        </span>
        {isCollapsed ? null : (
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-semibold text-[var(--sidebar-foreground)]">
              {name}
            </span>
            {user.email ? (
              <span className="block truncate text-xs text-[var(--sidebar-muted)]">
                {user.email}
              </span>
            ) : null}
          </span>
        )}
        <Button.Native
          aria-label={t.signOut}
          className="grid size-10 shrink-0 place-items-center rounded-xl text-[var(--sidebar-foreground)] hover:bg-[var(--sidebar-hover)]"
          title={t.signOut}
          type="submit"
        >
          <LogOut size={18} />
        </Button.Native>
      </form>
    );
  }

  render() {
    const { isCollapsed, isMobileOpen } = this.state;
    const t = getDictionary(this.props.language).sidebar;

    return (
      <>
        {/* Desktop: fixed vertical sidebar */}
        <aside
          className={clsx(
            "sticky top-0 z-40 hidden h-screen shrink-0 flex-col gap-6 overflow-y-auto bg-[var(--sidebar)] py-5 transition-[width] duration-200 lg:flex",
            isCollapsed ? "w-[4.2222rem] px-3" : "w-64 px-4",
          )}
        >
          <div className="flex flex-col gap-2">
            {this.renderCollapseToggle(isCollapsed)}
            {this.renderBrand(isCollapsed)}
          </div>
          {this.renderControls(isCollapsed)}
          <div className="flex-1">{this.renderNav(isCollapsed)}</div>
          {this.renderUser(isCollapsed)}
        </aside>

        {/* Mobile: top bar + slide-in drawer */}
        <header className="sticky top-0 z-40 flex h-14 items-center justify-between bg-[var(--sidebar)] px-4 lg:hidden">
          {this.renderBrand(false)}
          <Button.Native
            aria-expanded={isMobileOpen}
            aria-label={t.openMenu}
            className="grid size-10 place-items-center rounded-xl text-[var(--sidebar-foreground)] hover:bg-[var(--sidebar-hover)]"
            type="button"
            onClick={this.openMobile}
          >
            <Menu size={22} />
          </Button.Native>
        </header>

        {isMobileOpen ? (
          <div className="fixed inset-0 z-50 lg:hidden">
            <Button.Native
              aria-label={t.closeMenu}
              className="absolute inset-0 bg-black/45"
              type="button"
              onClick={this.closeMobile}
            />
            <aside className="relative flex h-full w-72 max-w-[85vw] flex-col gap-6 overflow-y-auto bg-[var(--sidebar)] px-4 py-5 shadow-2xl">
              <div className="flex items-center justify-between gap-2">
                {this.renderBrand(false)}
                <Button.Native
                  aria-label={t.closeMenu}
                  className="grid size-10 shrink-0 place-items-center rounded-xl text-[var(--sidebar-foreground)] hover:bg-[var(--sidebar-hover)]"
                  type="button"
                  onClick={this.closeMobile}
                >
                  <X size={20} />
                </Button.Native>
              </div>
              {this.renderControls(false)}
              <div className="flex-1">{this.renderNav(false)}</div>
              {this.renderUser(false)}
            </aside>
          </div>
        ) : null}
      </>
    );
  }
}

export function Sidebar({
  initialLanguage,
  userRole,
  user,
}: {
  initialLanguage: LanguageMode;
  userRole: Role | null;
  user: SessionUser | null;
}) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const filterQuery = buildFilterQuery(
    parseFilterRecord(searchParamsToRecord(new URLSearchParams(searchParams))),
  );
  const { language, setLanguage } = useLanguagePreference(initialLanguage);

  return (
    <SidebarComponent
      filterQuery={filterQuery}
      language={language}
      pathname={pathname}
      setLanguage={setLanguage}
      user={user}
      userRole={userRole}
    />
  );
}
