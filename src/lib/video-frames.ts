import { ImageAttachment } from "@/types/chat";
import { generateId } from "./chat-utils";

export async function extractVideoKeyframes(
  file: File,
  frameCount = 4
): Promise<ImageAttachment[]> {
  return new Promise((resolve, reject) => {
    const video = document.createElement("video");
    video.preload = "metadata";
    video.muted = true;
    video.playsInline = true;

    const objectUrl = URL.createObjectURL(file);
    video.src = objectUrl;

    const cleanup = () => {
      URL.revokeObjectURL(objectUrl);
      video.remove();
    };

    video.onerror = () => {
      cleanup();
      reject(new Error(`Could not decode video "${file.name}".`));
    };

    video.onloadedmetadata = async () => {
      try {
        const duration = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 4;
        const canvas = document.createElement("canvas");
        const maxDim = 768;
        const scale = Math.min(
          1,
          maxDim / Math.max(video.videoWidth || 640, video.videoHeight || 360)
        );
        canvas.width = Math.max(1, Math.round((video.videoWidth || 640) * scale));
        canvas.height = Math.max(1, Math.round((video.videoHeight || 360) * scale));
        const ctx = canvas.getContext("2d");
        if (!ctx) throw new Error("Canvas 2D context unavailable.");

        const frames: ImageAttachment[] = [];
        for (let i = 0; i < frameCount; i++) {
          const targetTime = Math.min(
            duration - 0.1,
            ((i + 0.5) / frameCount) * duration
          );
          await new Promise<void>((resSeek) => {
            video.onseeked = () => resSeek();
            video.currentTime = Math.max(0, targetTime);
          });
          ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
          const dataUrl = canvas.toDataURL("image/jpeg", 0.78);
          frames.push({
            id: generateId(),
            kind: "image",
            name: `${file.name}-frame-${i + 1}.jpg`,
            mimeType: "image/jpeg",
            size: Math.round((dataUrl.length * 3) / 4),
            dataUrl,
          });
        }
        cleanup();
        resolve(frames);
      } catch (err) {
        cleanup();
        reject(err);
      }
    };
  });
}
