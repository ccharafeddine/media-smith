import { describe, expect, it } from "vitest";
import { actionFor, computeTrimAtPlayhead, resolveSeekTarget } from "./shortcuts";

describe("shortcuts modifier safety & clip controls", () => {
  it("never hijacks Alt, AltGr (Ctrl+Alt), or unrelated Ctrl/Meta combos", () => {
    expect(actionFor({ key: "s", altKey: true })).toBeNull();
    expect(actionFor({ key: "s", ctrlKey: true, altKey: true })).toBeNull();
    expect(actionFor({ key: "ArrowLeft", ctrlKey: true })).toBeNull();
    expect(actionFor({ key: "ArrowRight", metaKey: true })).toBeNull();
    expect(actionFor({ key: "r", ctrlKey: true })).toBeNull();
    expect(actionFor({ key: "c", metaKey: true })).toBeNull();
    expect(actionFor({ key: "s", ctrlKey: true, shiftKey: true })).toBeNull();
  });

  it("maps fine stepping, trim IN/OUT, and standard editor shortcuts", () => {
    expect(actionFor({ key: "ArrowLeft" })).toBe("frameBack");
    expect(actionFor({ key: "ArrowRight" })).toBe("frameFwd");
    expect(actionFor({ key: "ArrowLeft", shiftKey: true })).toBe("secBack");
    expect(actionFor({ key: "ArrowRight", shiftKey: true })).toBe("secFwd");
    expect(actionFor({ key: "i" })).toBe("trimIn");
    expect(actionFor({ key: "o" })).toBe("trimOut");
    expect(actionFor({ key: "Home" })).toBe("home");
    expect(actionFor({ key: "End" })).toBe("end");
    expect(actionFor({ key: "z", ctrlKey: true })).toBe("undo");
    expect(actionFor({ key: "z", ctrlKey: true, shiftKey: true })).toBe("redo");
  });

  it("resolves Home/End to selected clip IN/OUT first, then timeline bounds", () => {
    const clip = { start_ms: 2000, duration_ms: 3000 }; // IN=2000, OUT=5000
    expect(resolveSeekTarget("home", 3500, 10000, clip)).toBe(2000);
    expect(resolveSeekTarget("home", 2000, 10000, clip)).toBe(0);
    expect(resolveSeekTarget("end", 3500, 10000, clip)).toBe(5000);
    expect(resolveSeekTarget("end", 5000, 10000, clip)).toBe(10000);
    expect(resolveSeekTarget("home", 3500, 10000, null)).toBe(0);
    expect(resolveSeekTarget("end", 3500, 10000, null)).toBe(10000);
  });

  it("computes trim IN and trim OUT safely within clip bounds", () => {
    const clip = { start_ms: 1000, duration_ms: 4000 }; // 1000..5000
    expect(computeTrimAtPlayhead(clip, 2200, "in")).toEqual({ start_ms: 2200, duration_ms: 2800 });
    expect(computeTrimAtPlayhead(clip, 3500, "out")).toEqual({ start_ms: 1000, duration_ms: 2500 });
    // Rejects playhead outside clip or too close to opposite edge (<100ms).
    expect(computeTrimAtPlayhead(clip, 1000, "in")).toBeNull();
    expect(computeTrimAtPlayhead(clip, 4950, "in")).toBeNull();
    expect(computeTrimAtPlayhead(clip, 1050, "out")).toBeNull();
    expect(computeTrimAtPlayhead(clip, 5500, "out")).toBeNull();
  });
});
