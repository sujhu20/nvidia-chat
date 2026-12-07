"use client";

import React, { useEffect, useRef, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import * as Slider from "@radix-ui/react-slider";
import {
  Check,
  Download,
  Film,
  FlipHorizontal,
  FlipVertical,
  Image as ImageIcon,
  Loader2,
  RotateCcw,
  RotateCw,
  Scissors,
  Sparkles,
  Type,
  Upload,
  X,
} from "lucide-react";
import { ImageAttachment } from "@/types/chat";
import { generateId } from "@/lib/chat-utils";
import { useToast } from "./ToastProvider";

interface MediaEditorModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialImage?: { name: string; dataUrl: string } | null;
  onSaveEditedImage: (attachment: ImageAttachment) => void;
}

interface PhotoFilters {
  brightness: number;
  contrast: number;
  saturation: number;
  blur: number;
  grayscale: number;
  sepia: number;
  rotateDeg: number;
  flipH: boolean;
  flipV: boolean;
  aspect: "free" | "1:1" | "16:9" | "9:16" | "4:3";
  overlayText: string;
  overlayColor: string;
}

const DEFAULT_FILTERS: PhotoFilters = {
  brightness: 100,
  contrast: 100,
  saturation: 100,
  blur: 0,
  grayscale: 0,
  sepia: 0,
  rotateDeg: 0,
  flipH: false,
  flipV: false,
  aspect: "free",
  overlayText: "",
  overlayColor: "#ffffff",
};

export function MediaEditorModal({
  open,
  onOpenChange,
  initialImage,
  onSaveEditedImage,
}: MediaEditorModalProps) {
  const { toast } = useToast();
  const [tab, setTab] = useState<"photo" | "video">("photo");

  // Photo state
  const [photoSrc, setPhotoSrc] = useState<string | null>(
    initialImage?.dataUrl ?? null
  );
  const [photoName, setPhotoName] = useState<string>(
    initialImage?.name ?? "edited-photo.png"
  );
  const [filters, setFilters] = useState<PhotoFilters>(DEFAULT_FILTERS);
  const [aiPrompt, setAiPrompt] = useState("");
  const [aiLoading, setAiLoading] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const loadedImgRef = useRef<HTMLImageElement | null>(null);
  const photoInputRef = useRef<HTMLInputElement>(null);

  // Sync initialImage when opened with a specific photo
  const [prevInitUrl, setPrevInitUrl] = useState<string | null>(
    initialImage?.dataUrl ?? null
  );
  if (
    initialImage?.dataUrl &&
    initialImage.dataUrl !== prevInitUrl
  ) {
    setPrevInitUrl(initialImage.dataUrl);
    setPhotoSrc(initialImage.dataUrl);
    setPhotoName(initialImage.name);
    setFilters(DEFAULT_FILTERS);
    setTab("photo");
  }

  // Video state
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [videoName, setVideoName] = useState("edited-video.webm");
  const [videoDuration, setVideoDuration] = useState(0);
  const [trimStart, setTrimStart] = useState(0);
  const [trimEnd, setTrimEnd] = useState(0);
  const [videoSpeed, setVideoSpeed] = useState(1);
  const [videoFilter, setVideoFilter] = useState<"none" | "bw" | "warm" | "vivid">("none");
  const [exportingVideo, setExportingVideo] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);

  const videoRef = useRef<HTMLVideoElement>(null);
  const videoInputRef = useRef<HTMLInputElement>(null);

  // Render photo onto canvas whenever photoSrc or filters change
  useEffect(() => {
    if (!photoSrc || tab !== "photo") return;
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      loadedImgRef.current = img;
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      const rotated = filters.rotateDeg % 180 !== 0;
      const srcW = rotated ? img.height : img.width;
      const srcH = rotated ? img.width : img.height;

      let targetW = srcW;
      let targetH = srcH;
      if (filters.aspect !== "free") {
        const [aw, ah] = filters.aspect.split(":").map(Number);
        const ratio = aw / ah;
        if (srcW / srcH > ratio) {
          targetW = Math.round(srcH * ratio);
          targetH = srcH;
        } else {
          targetW = srcW;
          targetH = Math.round(srcW / ratio);
        }
      }

      canvas.width = Math.max(1, targetW);
      canvas.height = Math.max(1, targetH);

      ctx.save();
      ctx.filter = `brightness(${filters.brightness}%) contrast(${filters.contrast}%) saturate(${filters.saturation}%) blur(${filters.blur}px) grayscale(${filters.grayscale}%) sepia(${filters.sepia}%)`;

      ctx.translate(canvas.width / 2, canvas.height / 2);
      ctx.rotate((filters.rotateDeg * Math.PI) / 180);
      ctx.scale(filters.flipH ? -1 : 1, filters.flipV ? -1 : 1);
      ctx.drawImage(img, -img.width / 2, -img.height / 2);
      ctx.restore();

      if (filters.overlayText.trim()) {
        const fontSize = Math.max(22, Math.round(canvas.width * 0.055));
        ctx.font = `700 ${fontSize}px Inter, system-ui, sans-serif`;
        ctx.textAlign = "center";
        ctx.fillStyle = "rgba(0,0,0,0.45)";
        ctx.fillText(
          filters.overlayText,
          canvas.width / 2 + 2,
          canvas.height - fontSize * 0.9 + 2
        );
        ctx.fillStyle = filters.overlayColor;
        ctx.fillText(
          filters.overlayText,
          canvas.width / 2,
          canvas.height - fontSize * 0.9
        );
      }
    };
    img.src = photoSrc;
  }, [photoSrc, filters, tab]);

  const handlePhotoUpload = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      setPhotoSrc(String(reader.result));
      setPhotoName(file.name);
      setFilters(DEFAULT_FILTERS);
    };
    reader.readAsDataURL(file);
  };

  const applyAiPresetOrGenerate = async () => {
    const p = aiPrompt.trim().toLowerCase();
    if (!p) return;

    // Smart instant local presets for common photo editing commands
    if (p.includes("black and white") || p.includes("grayscale") || p.includes("b&w")) {
      setFilters((f) => ({ ...f, grayscale: 100, contrast: 115 }));
      toast("Applied Black & White look", "success");
      return;
    }
    if (p.includes("vintage") || p.includes("sepia") || p.includes("retro")) {
      setFilters((f) => ({ ...f, sepia: 70, contrast: 108, saturation: 90 }));
      toast("Applied Vintage look", "success");
      return;
    }
    if (p.includes("bright") || p.includes("vivid") || p.includes("pop")) {
      setFilters((f) => ({ ...f, brightness: 115, contrast: 112, saturation: 130 }));
      toast("Applied Vivid Boost", "success");
      return;
    }
    if (p.includes("blur") || p.includes("soft")) {
      setFilters((f) => ({ ...f, blur: 4 }));
      toast("Applied Soft Blur", "success");
      return;
    }

    // Otherwise try NVIDIA image generation if enabled
    setAiLoading(true);
    try {
      const res = await fetch("/api/image", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: aiPrompt.trim() }),
      });
      const data = (await res.json()) as { imageUrl?: string; error?: string };
      if (res.ok && data.imageUrl) {
        setPhotoSrc(data.imageUrl);
        setFilters(DEFAULT_FILTERS);
        toast("Generated AI image into editor", "success");
      } else {
        toast(
          data.error || "Try keywords like 'black and white', 'vintage', 'vivid', or use the sliders.",
          "info"
        );
      }
    } catch {
      toast("Could not reach AI image service.", "error");
    } finally {
      setAiLoading(false);
    }
  };

  const handleAttachPhotoToChat = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    // Downscale if needed so the attached image stays well under Vercel/API 4.5 MB limits
    const maxDim = 1280;
    const scale = Math.min(1, maxDim / Math.max(canvas.width, canvas.height));
    let dataUrl: string;
    if (scale < 1) {
      const scaled = document.createElement("canvas");
      scaled.width = Math.max(1, Math.round(canvas.width * scale));
      scaled.height = Math.max(1, Math.round(canvas.height * scale));
      const sCtx = scaled.getContext("2d");
      sCtx?.drawImage(canvas, 0, 0, scaled.width, scaled.height);
      dataUrl = scaled.toDataURL("image/jpeg", 0.84);
    } else {
      dataUrl = canvas.toDataURL("image/jpeg", 0.84);
    }

    const outName = photoName.replace(/\.[^.]+$/, "") + "-edited.jpg";
    onSaveEditedImage({
      id: generateId(),
      kind: "image",
      name: outName,
      mimeType: "image/jpeg",
      size: Math.round((dataUrl.length * 3) / 4),
      dataUrl,
    });
    toast(`Attached "${outName}" to chat`, "success");
    onOpenChange(false);
  };

  const handleDownloadPhoto = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const a = document.createElement("a");
    a.href = canvas.toDataURL("image/png");
    a.download = photoName.replace(/\.[^.]+$/, "") + "-edited.png";
    a.click();
  };

  const handleVideoUpload = (file: File) => {
    if (videoUrl) URL.revokeObjectURL(videoUrl);
    const url = URL.createObjectURL(file);
    setVideoUrl(url);
    setVideoName(file.name);
  };

  const getCssVideoFilter = () => {
    if (videoFilter === "bw") return "grayscale(100%) contrast(115%)";
    if (videoFilter === "warm") return "sepia(45%) saturate(125%)";
    if (videoFilter === "vivid") return "contrast(115%) saturate(140%) brightness(105%)";
    return "none";
  };

  const grabVideoFrameToPhotoEditor = () => {
    const vid = videoRef.current;
    if (!vid) return;
    const c = document.createElement("canvas");
    c.width = vid.videoWidth || 640;
    c.height = vid.videoHeight || 360;
    const ctx = c.getContext("2d");
    if (!ctx) return;
    ctx.filter = getCssVideoFilter();
    ctx.drawImage(vid, 0, 0, c.width, c.height);
    setPhotoSrc(c.toDataURL("image/png"));
    setPhotoName(`${videoName.replace(/\.[^.]+$/, "")}-frame.png`);
    setFilters(DEFAULT_FILTERS);
    setTab("photo");
    toast("Captured video frame into Photo Editor", "success");
  };

  const exportTrimmedVideo = async () => {
    const vid = videoRef.current;
    if (!vid || !videoUrl) return;
    if (typeof MediaRecorder === "undefined") {
      toast("Video export is not supported in this browser.", "error");
      return;
    }

    setExportingVideo(true);
    setExportProgress(0);
    try {
      const c = document.createElement("canvas");
      c.width = vid.videoWidth || 640;
      c.height = vid.videoHeight || 360;
      const ctx = c.getContext("2d");
      if (!ctx) throw new Error("Canvas unavailable");

      const stream = c.captureStream(30);
      const recorder = new MediaRecorder(stream, {
        mimeType: MediaRecorder.isTypeSupported("video/webm;codecs=vp9")
          ? "video/webm;codecs=vp9"
          : "video/webm",
      });

      const chunks: BlobPart[] = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunks.push(e.data);
      };

      const donePromise = new Promise<Blob>((resolve) => {
        recorder.onstop = () => resolve(new Blob(chunks, { type: "video/webm" }));
      });

      vid.currentTime = trimStart;
      vid.playbackRate = videoSpeed;
      await new Promise<void>((r) => {
        vid.onseeked = () => r();
      });

      recorder.start();
      await vid.play();

      const total = Math.max(0.2, trimEnd - trimStart);
      const drawLoop = () => {
        if (vid.paused || vid.ended || vid.currentTime >= trimEnd) {
          vid.pause();
          recorder.stop();
          return;
        }
        ctx.filter = getCssVideoFilter();
        ctx.drawImage(vid, 0, 0, c.width, c.height);
        setExportProgress(
          Math.min(99, Math.round(((vid.currentTime - trimStart) / total) * 100))
        );
        requestAnimationFrame(drawLoop);
      };
      drawLoop();

      const blob = await donePromise;
      const dlUrl = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = dlUrl;
      a.download = `${videoName.replace(/\.[^.]+$/, "")}-edited.webm`;
      a.click();
      URL.revokeObjectURL(dlUrl);
      setExportProgress(100);
      toast("Exported edited video (.webm)", "success");
    } catch {
      toast("Video export failed.", "error");
    } finally {
      setExportingVideo(false);
    }
  };

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs" />
        <Dialog.Content className="fixed top-1/2 left-1/2 z-50 flex max-h-[92vh] w-[95vw] max-w-4xl -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] shadow-2xl focus:outline-none">
          {/* Header */}
          <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-5 py-3">
            <div className="flex items-center gap-3">
              <Dialog.Title className="text-sm font-semibold text-[var(--text-primary)]">
                Photo &amp; Video Studio
              </Dialog.Title>
              <div className="flex rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-main)] p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => setTab("photo")}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1 font-medium ${
                    tab === "photo"
                      ? "bg-[var(--bg-sidebar-active)] text-[var(--text-primary)]"
                      : "text-[var(--text-secondary)]"
                  }`}
                >
                  <ImageIcon className="h-3.5 w-3.5" />
                  Photo Editor
                </button>
                <button
                  type="button"
                  onClick={() => setTab("video")}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1 font-medium ${
                    tab === "video"
                      ? "bg-[var(--bg-sidebar-active)] text-[var(--text-primary)]"
                      : "text-[var(--text-secondary)]"
                  }`}
                >
                  <Film className="h-3.5 w-3.5" />
                  Video Editor
                </button>
              </div>
            </div>
            <Dialog.Close asChild>
              <button
                type="button"
                aria-label="Close studio"
                className="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-sidebar-hover)] hover:text-[var(--text-primary)]"
              >
                <X className="h-4 w-4" />
              </button>
            </Dialog.Close>
          </div>

          {/* Photo Editor Body */}
          {tab === "photo" ? (
            <div className="flex flex-1 flex-col overflow-hidden md:flex-row">
              {/* Preview */}
              <div className="flex flex-1 flex-col items-center justify-center overflow-auto bg-[#0d0d0d] p-4">
                <input
                  ref={photoInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handlePhotoUpload(f);
                  }}
                />
                {photoSrc ? (
                  <canvas
                    ref={canvasRef}
                    className="max-h-[55vh] max-w-full rounded-xl border border-white/10 object-contain shadow-lg"
                  />
                ) : (
                  <button
                    type="button"
                    onClick={() => photoInputRef.current?.click()}
                    className="flex flex-col items-center gap-2 rounded-2xl border-2 border-dashed border-white/20 px-8 py-10 text-zinc-300 hover:border-[var(--accent-primary)]"
                  >
                    <Upload className="h-8 w-8 text-[var(--accent-primary)]" />
                    <span className="text-sm font-medium">Upload a Photo to Edit</span>
                    <span className="text-xs text-zinc-500">PNG, JPG, WEBP</span>
                  </button>
                )}
              </div>

              {/* Controls */}
              <div className="w-full md:w-72 shrink-0 overflow-y-auto border-t md:border-t-0 md:border-l border-[var(--border-subtle)] p-4 space-y-4">
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => photoInputRef.current?.click()}
                    className="flex-1 rounded-xl border border-[var(--border-subtle)] py-1.5 text-xs font-medium hover:bg-[var(--bg-sidebar-hover)]"
                  >
                    Replace Photo
                  </button>
                  <button
                    type="button"
                    onClick={() => setFilters(DEFAULT_FILTERS)}
                    className="inline-flex items-center gap-1 rounded-xl border border-[var(--border-subtle)] px-2.5 py-1.5 text-xs hover:bg-[var(--bg-sidebar-hover)]"
                  >
                    <RotateCcw className="h-3 w-3" />
                    Reset
                  </button>
                </div>

                {/* AI Prompt preset / edit */}
                <div className="space-y-1.5">
                  <div className="text-[11px] font-medium text-[var(--text-secondary)]">
                    Quick AI / Preset Edit
                  </div>
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      value={aiPrompt}
                      onChange={(e) => setAiPrompt(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") void applyAiPresetOrGenerate();
                      }}
                      placeholder="e.g. vintage, vivid, b&w..."
                      className="flex-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-main)] px-2.5 py-1.5 text-xs focus:outline-none"
                    />
                    <button
                      type="button"
                      disabled={aiLoading || !aiPrompt.trim()}
                      onClick={() => void applyAiPresetOrGenerate()}
                      className="rounded-lg bg-[var(--accent-primary)] px-2.5 py-1.5 text-xs font-semibold text-white disabled:opacity-40"
                    >
                      {aiLoading ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Sparkles className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>
                </div>

                {/* Transform */}
                <div className="flex items-center justify-between gap-1">
                  <button
                    type="button"
                    onClick={() =>
                      setFilters((f) => ({ ...f, rotateDeg: (f.rotateDeg + 270) % 360 }))
                    }
                    title="Rotate Left"
                    className="flex-1 rounded-lg border border-[var(--border-subtle)] p-2 hover:bg-[var(--bg-sidebar-hover)]"
                  >
                    <RotateCcw className="mx-auto h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setFilters((f) => ({ ...f, rotateDeg: (f.rotateDeg + 90) % 360 }))
                    }
                    title="Rotate Right"
                    className="flex-1 rounded-lg border border-[var(--border-subtle)] p-2 hover:bg-[var(--bg-sidebar-hover)]"
                  >
                    <RotateCw className="mx-auto h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setFilters((f) => ({ ...f, flipH: !f.flipH }))}
                    title="Flip Horizontal"
                    className="flex-1 rounded-lg border border-[var(--border-subtle)] p-2 hover:bg-[var(--bg-sidebar-hover)]"
                  >
                    <FlipHorizontal className="mx-auto h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setFilters((f) => ({ ...f, flipV: !f.flipV }))}
                    title="Flip Vertical"
                    className="flex-1 rounded-lg border border-[var(--border-subtle)] p-2 hover:bg-[var(--bg-sidebar-hover)]"
                  >
                    <FlipVertical className="mx-auto h-3.5 w-3.5" />
                  </button>
                </div>

                {/* Aspect crop */}
                <div>
                  <div className="mb-1 text-[11px] font-medium text-[var(--text-secondary)]">
                    Crop Aspect Ratio
                  </div>
                  <div className="grid grid-cols-5 gap-1 text-[11px]">
                    {(["free", "1:1", "16:9", "9:16", "4:3"] as const).map((a) => (
                      <button
                        key={a}
                        type="button"
                        onClick={() => setFilters((f) => ({ ...f, aspect: a }))}
                        className={`rounded-lg border py-1 capitalize ${
                          filters.aspect === a
                            ? "border-[var(--accent-primary)] bg-[var(--bg-sidebar-active)] font-semibold"
                            : "border-[var(--border-subtle)]"
                        }`}
                      >
                        {a}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Sliders */}
                {(
                  [
                    ["brightness", "Brightness", 30, 200, "%"],
                    ["contrast", "Contrast", 30, 200, "%"],
                    ["saturation", "Saturation", 0, 200, "%"],
                    ["blur", "Blur", 0, 12, "px"],
                    ["grayscale", "Grayscale", 0, 100, "%"],
                    ["sepia", "Sepia", 0, 100, "%"],
                  ] as const
                ).map(([key, label, min, max, unit]) => (
                  <div key={key}>
                    <div className="mb-1 flex justify-between text-[11px]">
                      <span className="text-[var(--text-secondary)]">{label}</span>
                      <span className="font-mono">
                        {filters[key]}
                        {unit}
                      </span>
                    </div>
                    <Slider.Root
                      value={[filters[key]]}
                      min={min}
                      max={max}
                      step={1}
                      onValueChange={([v]) =>
                        setFilters((f) => ({ ...f, [key]: v }))
                      }
                      className="relative flex h-4 w-full touch-none items-center"
                    >
                      <Slider.Track className="relative h-1 grow rounded-full bg-[var(--border-strong)]">
                        <Slider.Range className="absolute h-full rounded-full bg-[var(--accent-primary)]" />
                      </Slider.Track>
                      <Slider.Thumb className="block h-3.5 w-3.5 rounded-full bg-white shadow" />
                    </Slider.Root>
                  </div>
                ))}

                {/* Text overlay */}
                <div className="space-y-1.5">
                  <div className="flex items-center gap-1 text-[11px] font-medium text-[var(--text-secondary)]">
                    <Type className="h-3 w-3" />
                    Caption / Watermark
                  </div>
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      value={filters.overlayText}
                      onChange={(e) =>
                        setFilters((f) => ({ ...f, overlayText: e.target.value }))
                      }
                      placeholder="Add text..."
                      className="flex-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-main)] px-2.5 py-1.5 text-xs focus:outline-none"
                    />
                    <input
                      type="color"
                      value={filters.overlayColor}
                      onChange={(e) =>
                        setFilters((f) => ({ ...f, overlayColor: e.target.value }))
                      }
                      aria-label="Text color"
                      className="h-8 w-8 cursor-pointer rounded border border-[var(--border-subtle)] bg-transparent"
                    />
                  </div>
                </div>

                {photoSrc && (
                  <div className="flex gap-2 pt-2">
                    <button
                      type="button"
                      onClick={handleDownloadPhoto}
                      className="inline-flex flex-1 items-center justify-center gap-1 rounded-xl border border-[var(--border-subtle)] py-2 text-xs font-medium hover:bg-[var(--bg-sidebar-hover)]"
                    >
                      <Download className="h-3.5 w-3.5" />
                      Save
                    </button>
                    <button
                      type="button"
                      onClick={handleAttachPhotoToChat}
                      className="inline-flex flex-1 items-center justify-center gap-1 rounded-xl bg-[var(--accent-primary)] py-2 text-xs font-semibold text-white"
                    >
                      <Check className="h-3.5 w-3.5" />
                      Attach
                    </button>
                  </div>
                )}
              </div>
            </div>
          ) : (
            /* Video Editor Body */
            <div className="flex flex-1 flex-col overflow-y-auto p-5 space-y-4">
              <input
                ref={videoInputRef}
                type="file"
                accept="video/mp4,video/webm,video/quicktime"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleVideoUpload(f);
                }}
              />

              {!videoUrl ? (
                <button
                  type="button"
                  onClick={() => videoInputRef.current?.click()}
                  className="mx-auto my-8 flex flex-col items-center gap-2 rounded-2xl border-2 border-dashed border-[var(--border-strong)] px-10 py-12 hover:border-[var(--accent-primary)]"
                >
                  <Film className="h-9 w-9 text-[var(--accent-primary)]" />
                  <span className="text-sm font-medium">Upload a Video to Edit</span>
                  <span className="text-xs text-[var(--text-muted)]">
                    Trim, adjust speed, apply color filters, or grab frames
                  </span>
                </button>
              ) : (
                <>
                  <video
                    ref={videoRef}
                    src={videoUrl}
                    controls
                    style={{ filter: getCssVideoFilter() }}
                    onLoadedMetadata={(e) => {
                      const d = e.currentTarget.duration || 0;
                      setVideoDuration(d);
                      setTrimStart(0);
                      setTrimEnd(d);
                    }}
                    className="max-h-[42vh] w-full rounded-xl bg-black"
                  />

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div className="space-y-2 rounded-xl border border-[var(--border-subtle)] p-3">
                      <div className="flex items-center gap-1.5 text-xs font-semibold">
                        <Scissors className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                        Trim Range ({trimStart.toFixed(1)}s – {trimEnd.toFixed(1)}s)
                      </div>
                      <div className="space-y-2 text-xs">
                        <label className="block">
                          Start: {trimStart.toFixed(1)}s
                          <input
                            type="range"
                            min={0}
                            max={Math.max(0.1, trimEnd - 0.1)}
                            step={0.1}
                            value={trimStart}
                            onChange={(e) => {
                              const v = Number(e.target.value);
                              setTrimStart(v);
                              if (videoRef.current) videoRef.current.currentTime = v;
                            }}
                            className="w-full"
                          />
                        </label>
                        <label className="block">
                          End: {trimEnd.toFixed(1)}s
                          <input
                            type="range"
                            min={Math.min(videoDuration, trimStart + 0.1)}
                            max={videoDuration}
                            step={0.1}
                            value={trimEnd}
                            onChange={(e) => setTrimEnd(Number(e.target.value))}
                            className="w-full"
                          />
                        </label>
                      </div>
                    </div>

                    <div className="space-y-3 rounded-xl border border-[var(--border-subtle)] p-3">
                      <div>
                        <div className="mb-1 text-xs font-semibold">Playback Speed</div>
                        <div className="grid grid-cols-4 gap-1 text-xs">
                          {[0.5, 1, 1.5, 2].map((sp) => (
                            <button
                              key={sp}
                              type="button"
                              onClick={() => {
                                setVideoSpeed(sp);
                                if (videoRef.current) videoRef.current.playbackRate = sp;
                              }}
                              className={`rounded-lg border py-1 ${
                                videoSpeed === sp
                                  ? "border-[var(--accent-primary)] bg-[var(--bg-sidebar-active)] font-semibold"
                                  : "border-[var(--border-subtle)]"
                              }`}
                            >
                              {sp}x
                            </button>
                          ))}
                        </div>
                      </div>

                      <div>
                        <div className="mb-1 text-xs font-semibold">Color Grade</div>
                        <div className="grid grid-cols-4 gap-1 text-xs">
                          {(["none", "vivid", "warm", "bw"] as const).map((vf) => (
                            <button
                              key={vf}
                              type="button"
                              onClick={() => setVideoFilter(vf)}
                              className={`rounded-lg border py-1 uppercase ${
                                videoFilter === vf
                                  ? "border-[var(--accent-primary)] bg-[var(--bg-sidebar-active)] font-semibold"
                                  : "border-[var(--border-subtle)]"
                              }`}
                            >
                              {vf}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => videoInputRef.current?.click()}
                        className="rounded-xl border border-[var(--border-subtle)] px-3 py-2 text-xs font-medium hover:bg-[var(--bg-sidebar-hover)]"
                      >
                        Change Video
                      </button>
                      <button
                        type="button"
                        onClick={grabVideoFrameToPhotoEditor}
                        className="rounded-xl border border-[var(--border-subtle)] px-3 py-2 text-xs font-medium hover:bg-[var(--bg-sidebar-hover)]"
                      >
                        Edit Current Frame as Photo
                      </button>
                    </div>

                    <button
                      type="button"
                      disabled={exportingVideo}
                      onClick={() => void exportTrimmedVideo()}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent-primary)] px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
                    >
                      {exportingVideo ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Download className="h-3.5 w-3.5" />
                      )}
                      {exportingVideo
                        ? `Exporting (${exportProgress}%)...`
                        : "Export Edited Video (.webm)"}
                    </button>
                  </div>
                </>
              )}
            </div>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
