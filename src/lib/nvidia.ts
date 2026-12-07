import { ModelInfo } from "@/types/chat";

export const NVIDIA_BASE_URL = "https://integrate.api.nvidia.com/v1";

export const DEFAULT_TEXT_MODEL = "nvidia/nemotron-3.5-lightning-30b-a3b";
export const DEFAULT_VISION_MODEL = "nvidia/nemotron-3.5-super-vl-120b-a12b";

const VISION_PATTERNS = [
  "vision",
  "-vl-",
  "-vl",
  "vlm",
  "omni",
  "vila",
  "neva",
  "kosmos",
  "paligemma",
  "pixtral",
  "qwen2-vl",
  "qwen2.5-vl",
  "internvl",
  "phi-3.5-vision",
  "phi-4-multimodal",
  "gemma-3",
];

const NON_CHAT_PATTERNS = [
  "embed",
  "nvclip",
  "rerank",
  "nemoguard",
  "safety-guard",
  "content-safety",
  "gliner",
  "video-detector",
  "ising-calibration",
  "riva-translate",
];

const FEATURED_ORDER = [
  "nvidia/nemotron-3.5-lightning-30b-a3b",
  "nvidia/nemotron-3-ultra-550b-a55b",
  "nvidia/nemotron-3.5-super-vl-120b-a12b",
  "nvidia/nemotron-3-nano-omni-30b-a3b-reasoning",
  "nvidia/nemotron-3.5-bolt-e4b",
  "mistralai/mistral-large-4-1t-a52b",
  "moonshotai/kimi-k3.1-pro",
  "google/gemma-3-12b-it",
  "google/gemma-3-4b-it",
  "minimaxai/minimax-m3.1-flash",
  "z-ai/glm-5.3-flash",
  "meta/llama-3.1-70b-instruct",
  "meta/llama-3.3-70b-instruct",
  "nvidia/llama-3.1-nemotron-70b-instruct",
  "meta/llama-3.2-90b-vision-instruct",
  "deepseek-ai/deepseek-r1",
];

export function isVisionModel(modelId: string): boolean {
  const lower = modelId.toLowerCase();
  return VISION_PATTERNS.some((pattern) => lower.includes(pattern));
}

function isNonChatModel(modelId: string): boolean {
  const lower = modelId.toLowerCase();
  return NON_CHAT_PATTERNS.some((pattern) => lower.includes(pattern));
}

export function formatModelName(modelId: string): string {
  const parts = modelId.split("/");
  const raw = parts.length > 1 ? parts[1] : parts[0];
  return raw
    .split("-")
    .map((word) => {
      if (/^\d+(\.\d+)?[bmkt]?$/i.test(word)) return word.toUpperCase();
      if (/^a\d+b$/i.test(word)) return word.toUpperCase();
      if (word === "vl" || word === "r1" || word === "v2" || word === "v3") {
        return word.toUpperCase();
      }
      return word.charAt(0).toUpperCase() + word.slice(1);
    })
    .join(" ");
}

export function normalizeModels(
  rawModels: Array<{ id: string; owned_by?: string }>
): ModelInfo[] {
  const seen = new Set<string>();
  const models: ModelInfo[] = [];

  for (const item of rawModels) {
    if (!item.id || seen.has(item.id) || isNonChatModel(item.id)) continue;
    seen.add(item.id);
    models.push({
      id: item.id,
      name: formatModelName(item.id),
      ownedBy: item.owned_by,
      isVision: isVisionModel(item.id),
    });
  }

  models.sort((a, b) => {
    const idxA = FEATURED_ORDER.indexOf(a.id);
    const idxB = FEATURED_ORDER.indexOf(b.id);
    if (idxA !== -1 && idxB !== -1) return idxA - idxB;
    if (idxA !== -1) return -1;
    if (idxB !== -1) return 1;
    return a.id.localeCompare(b.id);
  });

  return models;
}

export function pickDefaultTextModel(models: ModelInfo[]): string {
  const preferredText = [
    "nvidia/nemotron-3.5-bolt-e4b",
    "google/gemma-3-12b-it",
    "mistralai/mistral-large-4-1t-a52b",
    "meta/llama-3.1-70b-instruct",
    "meta/llama-3.3-70b-instruct",
    "nvidia/llama-3.1-nemotron-70b-instruct",
    "nvidia/nemotron-3.5-lightning-30b-a3b",
  ];
  for (const preferred of preferredText) {
    if (models.some((m) => m.id === preferred)) {
      return preferred;
    }
  }
  const firstText = models.find((m) => !m.isVision);
  return firstText?.id || models[0]?.id || DEFAULT_TEXT_MODEL;
}

export function pickDefaultVisionModel(models: ModelInfo[]): string {
  const preferredVision = [
    "nvidia/nemotron-3.5-super-vl-120b-a12b",
    "meta/llama-3.2-90b-vision-instruct",
    "google/gemma-3-12b-it",
    "meta/llama-3.2-11b-vision-instruct",
    "google/gemma-3-4b-it",
  ];
  for (const preferred of preferredVision) {
    if (models.some((m) => m.id === preferred)) {
      return preferred;
    }
  }
  const firstVision = models.find((m) => m.isVision);
  return firstVision?.id || DEFAULT_VISION_MODEL;
}
