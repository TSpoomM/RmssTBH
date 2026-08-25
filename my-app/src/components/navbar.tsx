"use client";

import { Component } from "react";
import NextLink from "next/link";
import { usePathname } from "next/navigation";
import clsx from "clsx";
import { ChartLine, FlaskConical, House, Menu, X } from "lucide-react";

import { Button } from "@/src/components/button";
import { siteConfig } from "@/src/config/site";
import { ThemeSwitch } from "@/src/components/theme-switch";

const navIcons = {
  "/": House,
  "/analysis": ChartLine,
  "/sandbox": FlaskConical,
};

type NavbarProps = {
  pathname: string;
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

  private renderNavItems(className?: string) {
    return (
      <ul className={className}>
        {siteConfig.navItems.map((item) => {
          const Icon = navIcons[item.href as keyof typeof navIcons];
          const isActive = this.isActive(item.href);

          return (
            <li key={item.href}>
              <NextLink
                className={clsx(
                  "inline-flex h-10 items-center gap-2 rounded-full px-4 text-sm font-medium transition-colors",
                  isActive
                    ? "bg-accent text-accent-foreground shadow-sm"
                    : "text-muted hover:bg-accent-soft hover:text-accent",
                )}
                href={item.href}
                onClick={this.closeMenu}
              >
                {Icon ? <Icon size={17} strokeWidth={2.2} /> : null}
                {item.label}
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
      <nav className="sticky top-0 z-40 w-full border-b border-separator bg-background/85 backdrop-blur-xl">
        <header className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
          <NextLink
            className="inline-flex items-center gap-3 rounded-full pr-3 text-foreground no-underline"
            href="/"
            onClick={this.closeMenu}
          >
            <span className="grid size-9 place-items-center rounded-full bg-accent text-sm font-black text-accent-foreground shadow-sm">
              TBH
            </span>
            <span className="hidden text-sm font-bold sm:inline">
              {siteConfig.name}
            </span>
          </NextLink>

          {this.renderNavItems(
            "hidden items-center gap-1 rounded-full border border-separator bg-surface/80 p-1 lg:flex",
          )}

          <div className="flex items-center gap-2">
            <ThemeSwitch className="size-10 rounded-full border border-separator bg-surface/80" />
            <Button
              aria-expanded={isMenuOpen}
              aria-label="Toggle navigation"
              bordered
              borderColor="separator"
              className="size-10 p-0 lg:hidden"
              isIconOnly
              onPress={this.toggleMenu}
              variant="tertiary"
            >
              {isMenuOpen ? <X size={20} /> : <Menu size={20} />}
            </Button>
          </div>
        </header>

        {isMenuOpen ? (
          <div className="border-t border-separator bg-background/95 px-4 py-3 backdrop-blur-xl lg:hidden">
            {this.renderNavItems("mx-auto flex max-w-7xl flex-col gap-2")}
          </div>
        ) : null}
      </nav>
    );
  }
}

export function Navbar() {
  const pathname = usePathname();

  return <NavbarComponent pathname={pathname} />;
}
