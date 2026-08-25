"use client";

import { Component } from "react";
import Image from "next/image";
import NextLink from "next/link";
import { usePathname } from "next/navigation";
import clsx from "clsx";
import { ChartLine, FlaskConical, House, Menu, X } from "lucide-react";

import { Button } from "@/src/components/ui/button";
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
                  "inline-flex h-11 items-center gap-2 rounded-full px-5 text-base font-medium transition-colors",
                  isActive
                    ? "bg-accent text-accent-foreground shadow-sm"
                    : "text-muted hover:bg-accent-soft hover:text-accent",
                )}
                href={item.href}
                onClick={this.closeMenu}
              >
                {Icon ? <Icon size={18} strokeWidth={2.2} /> : null}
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
      <nav className="sticky top-0 z-40 w-full border-b border-separator bg-surface/88 backdrop-blur-xl">
        {/* <header className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6"> */}
        <header className="grid grid-cols-[1fr_auto_1fr] items-center mx-20 my-3">
          <div className="justify-self-start items-center mt-3">
            <NextLink
              className="inline-flex items-center gap-3 rounded-full pr-3 text-foreground no-underline"
              href="/"
              onClick={this.closeMenu}
            >
              {/* <span className="grid size-10 place-items-center overflow-hidden rounded-full border border-separator bg-white shadow-sm"> */}
              <Image
                alt={`${siteConfig.name} logo`}
                className="h-10 w-10 object-contain"
                height={100}
                width={100}
                priority
                src="/Logo.png"
              />
              {/* </span> */}
              <span className="hidden text-2xl font-bold sm:inline">
                {siteConfig.name}
              </span>
            </NextLink>
          </div>

          <div className="justify-self-center">
            {this.renderNavItems(
              "hidden items-center gap-1 rounded-full border border-separator bg-surface-secondary/80 p-1 shadow-sm lg:flex",
            )}
          </div>

          <div className="justify-self-end mt-2">
            <ThemeSwitch className="size-60 bg-surface-secondary/80" />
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
