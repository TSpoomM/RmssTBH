// @vitest-environment jsdom
import type { AnchorHTMLAttributes, ImgHTMLAttributes } from "react";

import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

// The Next.js parts the sidebar uses, without a Next.js app around it.
vi.mock("next/navigation", () => ({
  usePathname: () => "/purchasing",
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }),
}));
vi.mock("next/link", () => ({
  default: ({
    href,
    children,
    ...props
  }: AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));
vi.mock("next/image", () => ({
  // eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text
  default: (props: ImgHTMLAttributes<HTMLImageElement>) => <img {...props} />,
}));
vi.mock("next-themes", () => ({
  useTheme: () => ({ theme: "light", setTheme: vi.fn() }),
}));
vi.mock("@/src/app/login/actions", () => ({ logout: vi.fn() }));

import { Sidebar } from "@/src/components/layout/sidebar";
import { type Role } from "@/src/lib/auth/roles";
import { type LanguageMode } from "@/src/lib/navigation";

const user = {
  fsId: "1001",
  name: "สมชาย ใจดี",
  nameEn: "Somchai Jaidee",
  email: "somchai@example.com",
};

const show = (as: Role, language: LanguageMode = "en") =>
  render(<Sidebar initialLanguage={language} user={user} userRole={as} />);

const hrefs = () =>
  screen.getAllByRole("link").map((link) => link.getAttribute("href") ?? "");
const opens = (path: string) =>
  hrefs().some((href) => href === path || href.startsWith(`${path}?`));

describe("Sidebar", () => {
  afterEach(cleanup);

  it("shows a user the dashboards, not the tools for admins", () => {
    show("user");
    expect(opens("/purchasing")).toBe(true);
    expect(opens("/storage")).toBe(true);
    expect(opens("/import")).toBe(false);
    expect(opens("/logs")).toBe(false);
    expect(opens("/roles")).toBe(false);
  });

  it("shows an admin the import page only", () => {
    show("admin");
    expect(opens("/import")).toBe(true);
    expect(opens("/logs")).toBe(false);
    expect(opens("/roles")).toBe(false);
  });

  it("shows a super admin every tool", () => {
    show("superAdmin");
    expect(opens("/import")).toBe(true);
    expect(opens("/logs")).toBe(true);
    expect(opens("/roles")).toBe(true);
  });

  it("names the user in the page's language", () => {
    show("user");
    expect(screen.getAllByText("Somchai Jaidee").length).toBeGreaterThan(0);
    cleanup();
    show("user", "th");
    expect(screen.getAllByText("สมชาย ใจดี").length).toBeGreaterThan(0);
  });
});
