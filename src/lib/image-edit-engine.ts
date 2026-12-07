export interface PhotoEditParams {
  brightness: number; // 100 = normal
  contrast: number; // 100 = normal
  saturation: number; // 100 = normal
  blur: number; // 0 = none
  grayscale: number; // 0-100
  sepia: number; // 0-100
  hueRotate: number; // degrees
  rotateDeg: number; // 0, 90, 180, 270
  flipH: boolean;
  flipV: boolean;
  aspect: "free" | "1:1" | "16:9" | "9:16" | "4:3";
  overlayText: string;
  overlayColor: string;
  vignette: boolean;
}

export const DEFAULT_EDIT_PARAMS: PhotoEditParams = {
  brightness: 100,
  contrast: 100,
  saturation: 100,
  blur: 0,
  grayscale: 0,
  sepia: 0,
  hueRotate: 0,
  rotateDeg: 0,
  flipH: false,
  flipV: false,
  aspect: "free",
  overlayText: "",
  overlayColor: "#ffffff",
  vignette: false,
};

const EDIT_INTENT_RE =
  /\b(edit|retouch|color\s*grade|brighten|brighter|darken|darker|contrast|saturat|vibrant|vivid|black\s*and\s*white|b&w|grayscale|greyscale|sepia|vintage|retro|cinematic|warm|cool|blur|soften|rotate|flip|mirror|crop|square|1:1|16:9|9:16|4:3|watermark|caption|add\s+text|vignette|filter)\b/i;

export function isImageEditIntent(text: string): boolean {
  return EDIT_INTENT_RE.test(text);
}

export function applyPhotoEditsToDataUrl(
  dataUrl: string,
  partial: Partial<PhotoEditParams>
): Promise<string> {
  const params: PhotoEditParams = { ...DEFAULT_EDIT_PARAMS, ...partial };
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      const w = img.naturalWidth || img.width;
      const h = img.naturalHeight || img.height;
      const rotated = params.rotateDeg % 180 !== 0;
      const srcW = rotated ? h : w;
      const srcH = rotated ? w : h;

      let targetW = srcW;
      let targetH = srcH;
      if (params.aspect !== "free") {
        const [aw, ah] = params.aspect.split(":").map(Number);
        const ratio = aw / ah;
        if (srcW / srcH > ratio) {
          targetW = Math.round(srcH * ratio);
          targetH = srcH;
        } else {
          targetW = srcW;
          targetH = Math.round(srcW / ratio);
        }
      }

      const maxDim = 1280;
      const scale = Math.min(1, maxDim / Math.max(targetW, targetH));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(targetW * scale));
      canvas.height = Math.max(1, Math.round(targetH * scale));
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        reject(new Error("Canvas 2D unavailable"));
        return;
      }

      ctx.save();
      ctx.filter = `brightness(${params.brightness}%) contrast(${params.contrast}%) saturate(${params.saturation}%) blur(${params.blur}px) grayscale(${params.grayscale}%) sepia(${params.sepia}%) hue-rotate(${params.hueRotate}deg)`;
      ctx.translate(canvas.width / 2, canvas.height / 2);
      ctx.rotate((params.rotateDeg * Math.PI) / 180);
      ctx.scale((params.flipH ? -1 : 1) * scale, (params.flipV ? -1 : 1) * scale);
      ctx.drawImage(img, -w / 2, -h / 2);
      ctx.restore();

      if (params.vignette) {
        const grad = ctx.createRadialGradient(
          canvas.width / 2,
          canvas.height / 2,
          Math.min(canvas.width, canvas.height) * 0.3,
          canvas.width / 2,
          canvas.height / 2,
          Math.max(canvas.width, canvas.height) * 0.72
        );
        grad.addColorStop(0, "rgba(0,0,0,0)");
        grad.addColorStop(1, "rgba(0,0,0,0.55)");
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }

      if (params.overlayText?.trim()) {
        const fontSize = Math.max(20, Math.round(canvas.width * 0.055));
        ctx.font = `700 ${fontSize}px Inter, system-ui, sans-serif`;
        ctx.textAlign = "center";
        ctx.fillStyle = "rgba(0,0,0,0.5)";
        ctx.fillText(
          params.overlayText,
          canvas.width / 2 + 2,
          canvas.height - fontSize * 0.85 + 2
        );
        ctx.fillStyle = params.overlayColor || "#ffffff";
        ctx.fillText(
          params.overlayText,
          canvas.width / 2,
          canvas.height - fontSize * 0.85
        );
      }

      resolve(canvas.toDataURL("image/jpeg", 0.86));
    };
    img.onerror = () => reject(new Error("Failed to decode image for editing."));
    img.src = dataUrl;
  });
}
