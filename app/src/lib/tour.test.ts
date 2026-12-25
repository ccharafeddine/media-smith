import { describe, expect, it } from "vitest";
import {
  dismissTour,
  initialTourState,
  isTourCompleted,
  markTourCompleted,
  nextTourStep,
  prevTourStep,
  replayTour,
  TOUR_STEPS,
  TOUR_STORAGE_KEY,
  type StorageLike,
} from "./tour";

function memStorage(): StorageLike {
  const m = new Map<string, string>();
  return {
    getItem: (k) => m.get(k) ?? null,
    setItem: (k, v) => { m.set(k, v); },
    removeItem: (k) => { m.delete(k); },
  };
}

describe("guided tour", () => {
  it("opens on first run and stays closed once completed", () => {
    const s = memStorage();
    expect(initialTourState(s)).toEqual({ open: true, step: 0, completed: false });
    markTourCompleted(s);
    expect(s.getItem(TOUR_STORAGE_KEY)).toBe("done");
    expect(isTourCompleted(s)).toBe(true);
    expect(initialTourState(s)).toEqual({ open: false, step: 0, completed: true });
  });

  it("steps forward, backward, finishes on last step, and replays from step 0", () => {
    let st = initialTourState(memStorage());
    st = nextTourStep(st);
    expect(st.step).toBe(1);
    st = prevTourStep(st);
    expect(st.step).toBe(0);
    st = prevTourStep(st);
    expect(st.step).toBe(0);

    for (let i = 0; i < TOUR_STEPS.length; i++) st = nextTourStep(st);
    expect(st.open).toBe(false);
    expect(st.completed).toBe(true);

    const replayed = replayTour(st);
    expect(replayed).toEqual({ open: true, step: 0, completed: true });
    expect(dismissTour(replayed)).toEqual({ open: false, step: 0, completed: true });
  });

  it("handles throwing storage safely", () => {
    const broken: StorageLike = {
      getItem: () => { throw new Error("blocked"); },
      setItem: () => { throw new Error("blocked"); },
    };
    expect(isTourCompleted(broken)).toBe(false);
    expect(() => markTourCompleted(broken)).not.toThrow();
  });
});
