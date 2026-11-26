/*
 * The canvas's keys for the box selected, as commands: the editor carries
 * them out. Pure, so the key map is tested on its own.
 */

export type CanvasKeyCommand =
  /** Moves the box by steps (Shift: five at a time). */
  | { kind: "nudge"; dx: number; dy: number }
  /** Moves the box to the page before or after. */
  | { kind: "page"; step: -1 | 1 }
  | { kind: "remove" }
  | { kind: "deselect" }
  | { kind: "open" }
  | { kind: "duplicate" };

type KeyPress = {
  key: string;
  shiftKey: boolean;
  ctrlKey: boolean;
  metaKey: boolean;
  /** The tag of the element the key was pressed in, if any. */
  targetTag?: string;
};

/** What a key does to the selected box, or null for nothing. */
export const canvasKeyCommand = ({
  key,
  shiftKey,
  ctrlKey,
  metaKey,
  targetTag,
}: KeyPress): CanvasKeyCommand | null => {
  const step = shiftKey ? 5 : 1;
  const nudge = {
    ArrowLeft: [-step, 0],
    ArrowRight: [step, 0],
    ArrowUp: [0, -step],
    ArrowDown: [0, step],
  }[key];

  if (nudge) return { kind: "nudge", dx: nudge[0], dy: nudge[1] };
  if (key === "PageUp") return { kind: "page", step: -1 };
  if (key === "PageDown") return { kind: "page", step: 1 };
  if (key === "Delete" || key === "Backspace") return { kind: "remove" };
  if (key === "Escape") return { kind: "deselect" };
  // Enter on a button presses the button instead.
  if (key === "Enter" && targetTag !== "BUTTON") return { kind: "open" };
  if ((ctrlKey || metaKey) && key === "d") return { kind: "duplicate" };

  return null;
};

/**
 * Whether a key pressed in `target` is the canvas's: on the canvas or the
 * page itself, never in a field or a dialog.
 */
export const isCanvasKeyTarget = (
  target: HTMLElement | null,
  canvas: HTMLElement | null,
) => {
  const inCanvas =
    !target || target === document.body || !!canvas?.contains(target);

  return inCanvas && !/^(INPUT|TEXTAREA|SELECT)$/.test(target?.tagName ?? "");
};
