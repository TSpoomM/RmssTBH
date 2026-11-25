"use client";

import { useEffect } from "react";
import { usePathname, useSearchParams } from "next/navigation";

/*
 * Tells the activity log which pages the signed-in user opens and what
 * they click, a few seconds at a time (see app/api/activity). Only what a
 * control says is sent, never what is typed into a field. Anything inside
 * `data-activity="off"` is left out.
 */

type TrackedEvent = {
  type: "view" | "click";
  path: string;
  label?: string;
  kind?: string;
  href?: string;
  /** When it happened, by this browser's clock (sent as an age). */
  time: number;
};

const endpoint = "/api/activity";
const flushDelayMs = 5000;
const maxQueued = 20;
const maxLabelLength = 120;

// What counts as clicking something: links, buttons and their kin.
const clickableSelector = [
  "a[href]",
  "button",
  "summary",
  "label",
  "select",
  'input[type="checkbox"]',
  'input[type="radio"]',
  'input[type="submit"]',
  '[role="button"]',
  '[role="link"]',
  '[role="tab"]',
  '[role="menuitem"]',
  '[role="menuitemradio"]',
  '[role="menuitemcheckbox"]',
  '[role="option"]',
  '[role="switch"]',
  '[role="checkbox"]',
  '[role="radio"]',
  '[role="row"]',
].join(",");

const settleDelayMs = 3000;

const queue: TrackedEvent[] = [];
let timer: number | undefined;
// The page last logged as opened, so a page is logged once per visit.
let lastView = "";

const currentPath = () =>
  `${window.location.pathname}${window.location.search}`;

const flush = (leaving = false) => {
  window.clearTimeout(timer);
  timer = undefined;
  if (!queue.length) return;
  const now = Date.now();
  const body = JSON.stringify({
    events: queue
      .splice(0, queue.length)
      .map(({ time, ...event }) => ({ ...event, age: now - time })),
  });

  // As the tab closes only a beacon still gets through.
  if (leaving && navigator.sendBeacon) {
    navigator.sendBeacon(
      endpoint,
      new Blob([body], { type: "application/json" }),
    );

    return;
  }
  void fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body,
    keepalive: true,
  }).catch(() => {
    // The log is best effort; the page goes on without it.
  });
};

const track = (event: Omit<TrackedEvent, "time">) => {
  queue.push({ ...event, time: Date.now() });
  if (queue.length >= maxQueued) flush();
  else timer ??= window.setTimeout(() => flush(), flushDelayMs);
};

const squeeze = (value: string | null | undefined) =>
  (value ?? "").replace(/\s+/g, " ").trim().slice(0, maxLabelLength);

// What the control says: its accessible name, else its words.
const labelOf = (element: HTMLElement) => {
  const labelledBy = element.getAttribute("aria-labelledby");
  const fromLabelledBy = labelledBy
    ?.split(/\s+/)
    .map((id) => document.getElementById(id)?.innerText ?? "")
    .join(" ");

  return (
    squeeze(element.getAttribute("aria-label")) ||
    squeeze(fromLabelledBy) ||
    squeeze(element.innerText) ||
    squeeze(element.getAttribute("title")) ||
    squeeze(element.querySelector("img")?.getAttribute("alt")) ||
    squeeze((element as HTMLInputElement).name)
  );
};

const kindOf = (element: HTMLElement) =>
  element.getAttribute("role") ?? element.tagName.toLowerCase();

const onClick = (event: MouseEvent) => {
  const origin = event.target;

  if (!(origin instanceof Element)) return;
  const element = origin.closest<HTMLElement>(clickableSelector);

  if (!element || element.closest('[data-activity="off"]')) return;
  // A text field's own label is not a choice; what is typed stays private.
  if (
    element.matches("label") &&
    element.querySelector(
      "input:not([type=checkbox]):not([type=radio]), textarea",
    )
  ) {
    return;
  }
  const label = labelOf(element);

  if (!label) return;
  const href =
    element instanceof HTMLAnchorElement
      ? new URL(element.href, window.location.href).pathname
      : undefined;

  track({
    type: "click",
    path: currentPath(),
    label,
    kind: kindOf(element),
    href,
  });
};

const onHide = () => {
  if (document.visibilityState === "hidden") flush(true);
};

export function ActivityTracker() {
  const pathname = usePathname();
  const search = useSearchParams().toString();

  // Each page opened, with its filter: a new page at once, a changed filter
  // once it settles (the custom page rewrites its address on every edit).
  useEffect(() => {
    const path = `${pathname}${search ? `?${search}` : ""}`;
    const isNewPage = lastView.split("?")[0] !== pathname;
    const view = () => {
      if (path === lastView) return;
      lastView = path;
      track({ type: "view", path });
    };

    if (isNewPage) {
      view();

      return;
    }
    const settle = window.setTimeout(view, settleDelayMs);

    return () => window.clearTimeout(settle);
  }, [pathname, search]);

  useEffect(() => {
    document.addEventListener("click", onClick, { capture: true });
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("pagehide", onHide);

    return () => {
      document.removeEventListener("click", onClick, { capture: true });
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("pagehide", onHide);
      flush();
    };
  }, []);

  return null;
}
