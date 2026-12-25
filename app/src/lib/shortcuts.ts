/** Keyboard shortcut map and pure key -> action resolver. */

export type Action =
  | "play" | "split" | "delete" | "duplicate"
  | "undo" | "redo" | "save" | "open" | "export"
  | "frameBack" | "frameFwd" | "secBack" | "secFwd"
  | "home" | "end" | "trimIn" | "trimOut"
  | "zoomIn" | "zoomOut" | "help";

export const SHORTCUTS: { action: Action; keys: string; label: string }[] = [
  { action: "play", keys: "Space", label: "Play / Pause" },
  { action: "split", keys: "S", label: "Split selected clip at playhead" },
  { action: "trimIn", keys: "I", label: "Trim clip IN to playhead" },
  { action: "trimOut", keys: "O", label: "Trim clip OUT to playhead" },
  { action: "delete", keys: "Del / ⌫", label: "Delete selected item" },
  { action: "duplicate", keys: "Ctrl+D", label: "Duplicate selected item" },
  { action: "undo", keys: "Ctrl+Z", label: "Undo" },
  { action: "redo", keys: "Ctrl+Shift+Z", label: "Redo" },
  { action: "save", keys: "Ctrl+S", label: "Save project" },
  { action: "open", keys: "Ctrl+O", label: "Open project" },
  { action: "export", keys: "Ctrl+E", label: "Export" },
  { action: "frameBack", keys: "←", label: "Back one frame" },
  { action: "frameFwd", keys: "→", label: "Forward one frame" },
  { action: "secBack", keys: "Shift+←", label: "Back 1 second" },
  { action: "secFwd", keys: "Shift+→", label: "Forward 1 second" },
  { action: "home", keys: "Home", label: "Jump to clip IN / start" },
  { action: "end", keys: "End", label: "Jump to clip OUT / end" },
  { action: "zoomIn", keys: "+", label: "Zoom timeline in" },
  { action: "zoomOut", keys: "−", label: "Zoom timeline out" },
  { action: "help", keys: "?", label: "Show shortcuts" },
];

export interface KeyLike { key: string; ctrlKey?: boolean; metaKey?: boolean; shiftKey?: boolean; altKey?: boolean }

/** The action for a key press, or null. Ctrl and ⌘ are treated alike, and
 *  Alt / AltGr / browser-reserved combos are never hijacked. */
export function actionFor(ev: KeyLike): Action | null {
  if (ev.altKey) return null;
  const mod = !!(ev.ctrlKey || ev.metaKey);
  const k = ev.key.length === 1 ? ev.key.toLowerCase() : ev.key;
  if (mod) {
    if (k === "z") return ev.shiftKey ? "redo" : "undo";
    if (k === "y" && !ev.shiftKey) return "redo";
    if (k === "s" && !ev.shiftKey) return "save";
    if (k === "o" && !ev.shiftKey) return "open";
    if (k === "d" && !ev.shiftKey) return "duplicate";
    if (k === "e" && !ev.shiftKey) return "export";
    return null;
  }
  switch (k) {
    case " ": return "play";
    case "s": return "split";
    case "i": return "trimIn";
    case "o": return "trimOut";
    case "Delete": case "Backspace": return "delete";
    case "ArrowLeft": return ev.shiftKey ? "secBack" : "frameBack";
    case "ArrowRight": return ev.shiftKey ? "secFwd" : "frameFwd";
    case "Home": return "home";
    case "End": return "end";
    case "+": case "=": return "zoomIn";
    case "-": case "_": return "zoomOut";
    case "?": return "help";
  }
  return null;
}

export interface ClipSpan {
  start_ms: number;
  duration_ms: number;
}

/** Smart Home/End seek: jumps to selected clip IN/OUT first, and if already
 *  there (or nothing selected), jumps to timeline start (0) / end (duration). */
export function resolveSeekTarget(
  action: "home" | "end",
  playheadMs: number,
  durationMs: number,
  selected: ClipSpan | null | undefined,
): number {
  const dur = Math.max(0, Math.round(durationMs));
  if (action === "home") {
    if (selected && Math.abs(playheadMs - selected.start_ms) > 1) {
      return Math.max(0, selected.start_ms);
    }
    return 0;
  }
  if (selected) {
    const outMs = selected.start_ms + selected.duration_ms;
    if (Math.abs(playheadMs - outMs) > 1) {
      return Math.min(dur, outMs);
    }
  }
  return dur;
}

const MIN_TRIM_MS = 100;

/** Computes new { start_ms, duration_ms } when trimming a clip's IN or OUT edge
 *  to the playhead. Returns null if the playhead is outside the valid trim range. */
export function computeTrimAtPlayhead(
  item: ClipSpan,
  playheadMs: number,
  edge: "in" | "out",
): ClipSpan | null {
  const ph = Math.round(playheadMs);
  const endMs = item.start_ms + item.duration_ms;
  if (edge === "in") {
    if (ph <= item.start_ms || ph >= endMs - MIN_TRIM_MS) return null;
    return { start_ms: ph, duration_ms: endMs - ph };
  }
  if (ph <= item.start_ms + MIN_TRIM_MS || ph >= endMs) return null;
  return { start_ms: item.start_ms, duration_ms: ph - item.start_ms };
}

/** Typing in a field must never trigger editor shortcuts. */
export function isTypingTarget(t: EventTarget | null): boolean {
  const el = t as HTMLElement | null;
  if (!el || !el.tagName) return false;
  return el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.tagName === "SELECT" || el.isContentEditable === true;
}
