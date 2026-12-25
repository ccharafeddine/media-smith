import { describe, expect, it } from "vitest";
import { addItem, defaultStyle, newProject } from "../store/model";
import { postExportHandoffs, projectPipelineStatus } from "./pipeline";

describe("pipeline handoff", () => {
  it("guides empty projects to import a clip first", () => {
    const p = newProject("empty");
    const st = projectPipelineStatus(p, "Media", "vertical");
    expect(st.hasClips).toBe(false);
    expect(st.next.stage).toBe("clip");
    expect(st.next.targetTool).toBe("Media");
  });

  it("recommends Clip -> Caption when a clip exists without captions", () => {
    const p0 = newProject("demo");
    const vTrack = p0.tracks.find((t) => t.kind === "video")!.id;
    const p1 = addItem(p0, vTrack, 0, 5000, { type: "clip", source: "a.mp4", source_in_ms: 0, volume: 1 }).project;
    const st = projectPipelineStatus(p1, "Media", "vertical");
    expect(st.currentStage).toBe("clip");
    expect(st.next.stage).toBe("caption");
    expect(st.next.targetTool).toBe("Captions");
    expect(st.alternatives.map((a) => a.stage)).toEqual(["gif", "export"]);
  });

  it("recommends Caption -> Export (and GIF alternative) once captions are present", () => {
    const p0 = newProject("demo");
    const vTrack = p0.tracks.find((t) => t.kind === "video")!.id;
    const cTrack = p0.tracks.find((t) => t.kind === "caption")!.id;
    const p1 = addItem(p0, vTrack, 0, 5000, { type: "clip", source: "a.mp4", source_in_ms: 0, volume: 1 }).project;
    const p2 = addItem(p1, cTrack, 0, 2000, { type: "caption", text: "hi", style: defaultStyle() }).project;
    const st = projectPipelineStatus(p2, "Captions", "vertical");
    expect(st.currentStage).toBe("caption");
    expect(st.next.stage).toBe("export");
    expect(st.next.openExport).toBe(true);
    expect(st.alternatives[0].stage).toBe("gif");
  });

  it("offers post-export handoffs into Captions and GIF", () => {
    expect(postExportHandoffs("vertical", false).map((h) => h.stage)).toEqual(["caption", "gif"]);
    expect(postExportHandoffs("vertical", true).map((h) => h.stage)).toEqual(["gif"]);
    expect(postExportHandoffs("gif", true).map((h) => h.stage)).toEqual(["caption"]);
  });
});
