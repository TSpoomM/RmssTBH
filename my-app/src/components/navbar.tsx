"use client";

import { Component } from "react";
import Image from "next/image";
import NextLink from "next/link";
import { usePathname } from "next/navigation";
import clsx from "clsx";
import { Languages, Menu, X } from "lucide-react";

import { Button } from "@/src/components/ui/button";
import { ThemeSwitch } from "@/src/components/theme-switch";
import { siteConfig } from "@/src/config/site";
import { useLanguagePreference } from "@/src/hooks/use-language-preference";
import { navIcons, navLabels, type LanguageMode } from "@/src/lib/navigation";
import { MenuItem } from "../core/models/site-config.model";

type NavbarProps = {
  language: LanguageMode;
  pathname: string;
  setLanguage: (language: LanguageMode) => void;
};

type NavbarState = {
  isMenuOpen: boolean;
};

class NavbarComponent extends Component<NavbarProps, NavbarState> {
  state: NavbarState = {
    isMenuOpen: false,
  };

  private toggleMenu = () => {
    this.setState((state) => ({ isMenuOpen: !state.isMenuOpen }));
  };

  private closeMenu = () => {
    this.setState({ isMenuOpen: false });
  };

  private isActive(href: string) {
    if (href === "/") {
      return this.props.pathname === "/";
    }

    return this.props.pathname.startsWith(href);
  }

  private getNavLabel(item: { href: string; label: string }) {
    return navLabels[item.href]?.[this.props.language] ?? item.label;
  }

  private renderLanguageSwitch(className?: string) {
    const { language, setLanguage } = this.props;

    return (
      <div
        aria-label="Language mode"
        className={clsx(
          "inline-flex h-11 items-center gap-1 rounded-full border border-separator bg-surface-secondary/85 p-1 shadow-sm",
          className,
        )}
        role="group"
      >
        <span className="grid size-8 place-items-center rounded-full text-accent">
          <Languages size={18} strokeWidth={2.2} />
        </span>
        {[
          { key: "th" as const, label: "ไทย" },
          { key: "en" as const, label: "ENG" },
        ].map((option) => {
          const isActive = language === option.key;

          return (
            <button
              key={option.key}
              aria-pressed={isActive}
              className={clsx(
                "h-8 min-w-12 rounded-full px-3 text-sm font-bold transition-colors",
                isActive
                  ? "bg-accent text-accent-foreground shadow-sm"
                  : "text-muted hover:bg-accent-soft hover:text-accent",
              )}
              type="button"
              onClick={() => setLanguage(option.key)}
            >
              {option.label}
            </button>
          );
        })}
      </div>
    );
  }

  private renderNavItems(className?: string) {
    return (
      <ul className={className}>
        {siteConfig.navItems.map((item: MenuItem) => {
          const Icon = navIcons[item.href as keyof typeof navIcons];
          const isActive = this.isActive(item.href);

          return (
            <li key={item.href}>
              <NextLink
                className={clsx(
                  "inline-flex h-11 items-center gap-2 rounded-full px-5 text-base font-medium transition-colors",
                  isActive
                    ? "bg-accent text-accent-foreground shadow-sm"
                    : "text-muted hover:bg-accent-soft hover:text-accent",
                )}
                href={item.href}
                onClick={this.closeMenu}
              >
                {Icon ? <Icon size={18} strokeWidth={2.2} /> : null}
                {this.getNavLabel(item)}
              </NextLink>
            </li>
          );
        })}
      </ul>
    );
  }

  render() {
    const { isMenuOpen } = this.state;

    return (
      <nav className="sticky top-0 z-40 w-full border-b border-separator bg-surface/88 backdrop-blur-xl">
        <header className="mx-auto grid min-h-16 max-w-7xl grid-cols-[1fr_auto_1fr] items-center gap-3 px-4 py-3 sm:px-6">
          <div className="justify-self-start items-center mt-3">
            <NextLink
              className="inline-flex items-center gap-3 rounded-full pr-3 text-foreground no-underline"
              href="/"
              onClick={this.closeMenu}
            >
              <Image
                alt={`${siteConfig.name} logo`}
                className="h-10 w-10 object-contain"
                height={100}
                width={100}
                priority
                src="/Logo.png"
              />
              <span className="hidden text-xl font-bold sm:inline lg:text-2xl">
                {siteConfig.name}
              </span>
            </NextLink>
          </div>

          <div className="justify-self-center">
            {this.renderNavItems(
              "hidden items-center gap-1 rounded-full border border-separator bg-surface-secondary/80 p-1 shadow-sm lg:flex",
            )}
          </div>

          <div className="flex items-center justify-end gap-2 justify-self-end">
            {this.renderLanguageSwitch("hidden sm:inline-flex")}
            <ThemeSwitch className="size-11 rounded-full bg-surface-secondary/80 text-accent" />
            <Button
              aria-expanded={isMenuOpen}
              aria-label="Toggle navigation"
              bordered
              borderColor="separator"
              className="size-11 p-0 lg:hidden"
              isIconOnly
              onPress={this.toggleMenu}
              variant="tertiary"
            >
              {isMenuOpen ? <X size={20} /> : <Menu size={20} />}
            </Button>
          </div>
        </header>

        {isMenuOpen ? (
          <div className="border-t border-separator bg-surface/95 px-4 py-3 backdrop-blur-xl lg:hidden">
            {this.renderNavItems("mx-auto flex max-w-7xl flex-col gap-2")}
            <div className="mx-auto mt-3 flex max-w-7xl sm:hidden">
              {this.renderLanguageSwitch("w-full justify-center")}
            </div>
          </div>
        ) : null}
      </nav>
    );
  }
}

export function Navbar() {
  const pathname = usePathname();
  const { language, setLanguage } = useLanguagePreference();

  return (
    <NavbarComponent
      language={language}
      pathname={pathname}
      setLanguage={setLanguage}
    />
  );
}
