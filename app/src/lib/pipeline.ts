/** Next-step pipeline handoff logic: Clip -> Caption -> GIF / Export. */
import type { ExportPreset } from "@mediasmith/platform";
import type { Project } from "../store/model";
import type { Tool } from "../mock";

export type PipelineStage = "clip" | "caption" | "gif" | "export";

export interface PipelineHandoff {
  stage: PipelineStage;
  label: string;
  description: string;
  targetTool?: Tool;
  targetPreset?: ExportPreset;
  openExport?: boolean;
}

export interface PipelineStatus {
  hasClips: boolean;
  hasCaptions: boolean;
  currentStage: PipelineStage;
  next: PipelineHandoff;
  alternatives: PipelineHandoff[];
}

export function projectPipelineStatus(project: Project, activeTool: Tool, preset: ExportPreset): PipelineStatus {
  const hasClips = project.tracks.some((t) => t.kind === "video" && t.items.length > 0);
  const hasCaptions = project.tracks.some((t) => t.kind === "caption" && t.items.length > 0);

  if (!hasClips) {
    return {
      hasClips,
      hasCaptions,
      currentStage: "clip",
      next: {
        stage: "clip",
        label: "Import a clip",
        description: "Add a video clip to start the Clip → Caption → GIF/Export pipeline.",
        targetTool: "Media",
      },
      alternatives: [],
    };
  }

  const captionHandoff: PipelineHandoff = {
    stage: "caption",
    label: "Next: Captions",
    description: "Send this clip straight to Captions for auto-captions or .srt/.vtt subtitles.",
    targetTool: "Captions",
  };
  const gifHandoff: PipelineHandoff = {
    stage: "gif",
    label: "Next: Make GIF",
    description: "Switch to the GIF preset and open Export for a quick looping GIF.",
    targetPreset: "gif",
    openExport: true,
  };
  const exportHandoff: PipelineHandoff = {
    stage: "export",
    label: "Next: Export video",
    description: "Render your edited clip and captions to MP4.",
    openExport: true,
  };

  if (activeTool === "Captions" || hasCaptions) {
    const currentStage: PipelineStage = preset === "gif" ? "gif" : "caption";
    return {
      hasClips,
      hasCaptions,
      currentStage,
      next: preset === "gif" ? gifHandoff : exportHandoff,
      alternatives: preset === "gif" ? [exportHandoff] : [gifHandoff],
    };
  }

  return {
    hasClips,
    hasCaptions,
    currentStage: "clip",
    next: captionHandoff,
    alternatives: [gifHandoff, exportHandoff],
  };
}

/** Recommended one-click handoffs right after a finished export. */
export function postExportHandoffs(preset: ExportPreset, hasCaptions: boolean): PipelineHandoff[] {
  if (preset === "gif") {
    return [
      {
        stage: "caption",
        label: "Add Captions",
        description: "Jump to Captions to build a subtitled video version.",
        targetTool: "Captions",
      },
    ];
  }
  const actions: PipelineHandoff[] = [];
  if (!hasCaptions) {
    actions.push({
      stage: "caption",
      label: "Next: Add Captions",
      description: "Continue into Captions with this project and bin item ready.",
      targetTool: "Captions",
    });
  }
  actions.push({
    stage: "gif",
    label: "Next: Export as GIF",
    description: "Switch to GIF preset to cut a shareable looping GIF.",
    targetPreset: "gif",
    openExport: true,
  });
  return actions;
}
