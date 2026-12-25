/** Guided first-run walkthrough for MediaSmith's offline pipeline. */

export interface TourStep {
  id: "import" | "clip" | "caption" | "export";
  stage: string;
  title: string;
  body: string;
  tip: string;
  suggestedTool: "Home" | "Media" | "Captions" | "Text";
}

export const TOUR_STORAGE_KEY = "mediasmith.tour.v1";

export const TOUR_STEPS: readonly TourStep[] = [
  {
    id: "import",
    stage: "1 · Import / Fetch",
    title: "Bring media in — 100% offline",
    body: "Import local videos, drag-and-drop clips onto the window, or open the bundled 8 s sample. Every clip is automatically saved in your Shared Media Bin for instant reuse.",
    tip: "Everything runs locally on this device — no uploads required.",
    suggestedTool: "Media",
  },
  {
    id: "clip",
    stage: "2 · Clip & Trim",
    title: "Precision clip controls",
    body: "Scrub frame-by-frame with ← / →, jump 1 second with Shift+← / Shift+→, leap to clip IN/OUT with Home / End, split at the playhead with S, or trim IN/OUT right at the playhead with I / O.",
    tip: "Drag clip edges on the timeline or use the transport buttons under the player.",
    suggestedTool: "Media",
  },
  {
    id: "caption",
    stage: "3 · Captions & Text",
    title: "Caption and style in one place",
    body: "Auto-caption locally with Whisper or import .srt / .vtt subtitles, add bold headings, and drag text directly on the canvas with center snap guides.",
    tip: "Use the Next step button on any clip to jump straight from Clip to Captions.",
    suggestedTool: "Captions",
  },
  {
    id: "export",
    stage: "4 · GIF / Export",
    title: "Hand off and export anywhere",
    body: "Export vertical 9:16, YouTube 16:9, square 1:1, or a crisp 480 px GIF. Completed exports register in your Shared Media Bin so you can chain Clip → Caption → GIF/Export without re-picking files.",
    tip: "Replay this tour anytime from the top bar or Help (?).",
    suggestedTool: "Media",
  },
];

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem?(key: string): void;
}

export interface TourState {
  open: boolean;
  step: number;
  completed: boolean;
}

export function isTourCompleted(storage: StorageLike | null | undefined): boolean {
  if (!storage) return false;
  try {
    return storage.getItem(TOUR_STORAGE_KEY) === "done";
  } catch {
    return false;
  }
}

export function markTourCompleted(storage: StorageLike | null | undefined): void {
  if (!storage) return;
  try {
    storage.setItem(TOUR_STORAGE_KEY, "done");
  } catch {
    // Ignore quota / privacy mode errors.
  }
}

export function initialTourState(storage: StorageLike | null | undefined): TourState {
  const completed = isTourCompleted(storage);
  return { open: !completed, step: 0, completed };
}

export function nextTourStep(state: TourState): TourState {
  if (state.step + 1 >= TOUR_STEPS.length) {
    return { open: false, step: TOUR_STEPS.length - 1, completed: true };
  }
  return { ...state, open: true, step: state.step + 1 };
}

export function prevTourStep(state: TourState): TourState {
  return { ...state, open: true, step: Math.max(0, state.step - 1) };
}

export function dismissTour(state: TourState): TourState {
  return { ...state, open: false, completed: true };
}

export function replayTour(state: TourState): TourState {
  return { ...state, open: true, step: 0 };
}
