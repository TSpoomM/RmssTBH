"use client";

import { Component, createRef, type ReactNode } from "react";

type FitBoxProps = { children: ReactNode };

/**
 * Shrinks what it holds to fit its box, for the parts of a report taller
 * than a slide (long tables, a bar per province); what fits is untouched.
 */
export class FitBox extends Component<FitBoxProps> {
  private boxRef = createRef<HTMLDivElement>();
  private innerRef = createRef<HTMLDivElement>();
  private observer?: ResizeObserver;
  // The scale applied now; each fit starts from it, so a chart redrawing
  // at the new width does not set off another round.
  private scale = 1;

  componentDidMount() {
    const inner = this.innerRef.current;

    if (!inner) return;
    this.observer = new ResizeObserver(() => this.fit());
    this.observer.observe(inner);
    this.fit();
  }

  componentWillUnmount() {
    this.observer?.disconnect();
  }

  private fit() {
    const box = this.boxRef.current;
    const inner = this.innerRef.current;

    if (!box || !inner) return;
    // Shrunk content is laid out wider by as much, so once scaled it still
    // fills the box's width; its height at that width sets the scale. Sizes
    // are before the transform, which offset sizes ignore. A few pixels
    // spare keep borders at the edge from being cut.
    let scale = this.scale;

    for (let round = 0; round < 4; round += 1) {
      inner.style.width = scale < 1 ? `${box.clientWidth / scale}px` : "";
      // Wide content (a table that does not wrap) shrinks to fit across too.
      const width = box.clientWidth / scale;
      const next = Math.min(
        1,
        (box.clientHeight - 6) / Math.max(inner.offsetHeight, 1),
        (scale * width) / Math.max(inner.scrollWidth, width),
      );

      if (Math.abs(next - scale) < 0.01) break;
      scale = next;
    }
    this.scale = scale;
    inner.style.width = scale < 1 ? `${box.clientWidth / scale}px` : "";
    inner.style.transform = scale < 1 ? `scale(${scale})` : "";
  }

  render() {
    return (
      <div
        ref={this.boxRef}
        className="relative min-h-0 flex-1 overflow-hidden"
      >
        <div ref={this.innerRef} className="w-full origin-top-left">
          {this.props.children}
        </div>
      </div>
    );
  }
}
