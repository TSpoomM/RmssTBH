"use client";

import { Component, createRef, type ReactNode } from "react";

type ScaleToFitProps = {
  children: ReactNode;
  /** The most it enlarges what it holds. */
  maxScale?: number;
  /** Told the content's own size (at scale 1) whenever it changes. */
  onNaturalSize?: (width: number, height: number) => void;
};

/**
 * Scales what it holds (a table, a summary number) to fill its box, larger
 * or smaller, never cutting anything off: as large as both the box's width
 * and height allow, then laid out wider so it spans the box's width, and
 * centred down the box. It refits whenever the box or the content changes
 * size, so resizing a card on the canvas resizes its table with it.
 */
export class ScaleToFit extends Component<ScaleToFitProps> {
  private boxRef = createRef<HTMLDivElement>();
  private innerRef = createRef<HTMLDivElement>();
  private observer?: ResizeObserver;
  private frame?: number;
  private natural = { width: 0, height: 0 };

  componentDidMount() {
    this.observer = new ResizeObserver(() => this.schedule());
    if (this.boxRef.current) this.observer.observe(this.boxRef.current);
    if (this.innerRef.current) this.observer.observe(this.innerRef.current);
    this.fit();
  }

  componentDidUpdate() {
    this.schedule();
  }

  componentWillUnmount() {
    this.observer?.disconnect();
    if (this.frame) window.cancelAnimationFrame(this.frame);
  }

  private schedule() {
    if (this.frame) window.cancelAnimationFrame(this.frame);
    this.frame = window.requestAnimationFrame(() => this.fit());
  }

  private fit() {
    const box = this.boxRef.current;
    const inner = this.innerRef.current;

    if (!box || !inner) return;
    const boxWidth = box.clientWidth;
    const boxHeight = box.clientHeight;

    if (!boxWidth || !boxHeight) return;
    // The content's own size, laid out as narrow as it can go without
    // wrapping (sizes are before the transform, which offset sizes ignore).
    inner.style.transform = "";
    inner.style.width = "max-content";
    const width = Math.max(inner.offsetWidth, 1);
    const height = Math.max(inner.offsetHeight, 1);

    if (width !== this.natural.width || height !== this.natural.height) {
      this.natural = { width, height };
      this.props.onNaturalSize?.(width, height);
    }
    const max = this.props.maxScale ?? 2;
    const widest = boxWidth / width;
    let scale = Math.min(widest, boxHeight / height, max);

    // Laid out wider (to fill the box once scaled) it may get shorter, and
    // so fit larger: a few rounds settle it.
    for (let round = 0; round < 4; round += 1) {
      inner.style.width = `${boxWidth / scale}px`;
      const next = Math.min(widest, boxHeight / inner.offsetHeight, max);

      if (Math.abs(next - scale) < 0.005) break;
      scale = next;
    }
    inner.style.width = `${boxWidth / scale}px`;
    const top = Math.max((boxHeight - inner.offsetHeight * scale) / 2, 0);

    inner.style.transform = `translate(0, ${top}px) scale(${scale})`;
  }

  render() {
    return (
      <div
        ref={this.boxRef}
        className="relative min-h-0 flex-1 overflow-hidden"
      >
        <div
          ref={this.innerRef}
          className="absolute top-0 left-0 origin-top-left"
        >
          {this.props.children}
        </div>
      </div>
    );
  }
}
