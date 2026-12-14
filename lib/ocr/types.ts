export const CONTENT_LIMITS = {
  bytes: 20 * 1024 ** 2,
  pages: 30,
  characters: 100_000,
  boxes: 100,
  tokens: 4096,
} as const;
export const OCR_LANGUAGES = [{ value: "eng", label: "English" }] as const;
export type OcrLanguage = (typeof OCR_LANGUAGES)[number]["value"];
export type IndexableFile = {
  id: string;
  name: string;
  extension: string;
  size: number;
};
export type ContentBox = {
  text: string;
  confidence: number | null;
  level?: "block" | "line" | "element";
  x0: number;
  y0: number;
  x1: number;
  y1: number;
};
export type ContentPage = {
  page: number;
  text: string;
  source: "text" | "ocr";
  confidence: number | null;
  width: number;
  height: number;
  boxes: ContentBox[];
};
export type ContentResult = IndexableFile & {
  type: string;
  snippet: string;
  page: number;
  confidence: number | null;
  truncated: boolean;
};
export type ContentSearchResponse = {
  results: ContentResult[];
  nextCursor: string | null;
};
export type ContentJob = {
  file: IndexableFile;
  state: "pending" | "processing" | "completed" | "failed";
  progress: number;
  stage: string;
  error?: string;
  confidence?: number | null;
  truncated?: boolean;
};
export function supportsContentIndex(file: IndexableFile) {
  return (
    file.size > 0 &&
    file.size <= CONTENT_LIMITS.bytes &&
    ["jpg", "jpeg", "png", "webp", "pdf"].includes(file.extension.toLowerCase())
  );
}
export function contentFileUrl(id: string) {
  return `${(process.env.NEXT_PUBLIC_API_BASE_URL || "https://api.chefu.co.za").replace(/\/$/, "")}/cloudence/files/${encodeURIComponent(id)}/content`;
}
export function normalizeSearchText(text: string) {
  return text
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

// Trim only at a word boundary, keeping the server's exact-token index complete.
export function budgetContentPages(pages: ContentPage[]) {
  let remaining = CONTENT_LIMITS.characters as number;
  let byteBudget = 120_000;
  let boxBudget = 300;
  const words = new Set<string>();
  let truncated = false;
  const result = pages.map((page) => {
    let text = page.text.slice(0, remaining);
    let length = 0;
    for (const char of text) {
      const point = char.codePointAt(0)!;
      const bytes =
        point <= 0x7f ? 1 : point <= 0x7ff ? 2 : point <= 0xffff ? 3 : 4;
      if (bytes > byteBudget) break;
      byteBudget -= bytes;
      length += char.length;
    }
    text = text.slice(0, length);
    if (text.length < page.text.length) {
      text = text.replace(/\S*$/, "");
      truncated = true;
    }
    const matches = text.matchAll(/[\p{L}\p{N}]+/gu);
    for (const match of matches) {
      // NFKC can expand ligatures into multiple words; count normalized tokens.
      const additions = normalizeSearchText(match[0])
        .split(" ")
        .filter(Boolean);
      if (
        additions.some((word) => !words.has(word)) &&
        words.size + additions.filter((word) => !words.has(word)).length >
          CONTENT_LIMITS.tokens
      ) {
        text = text.slice(0, match.index).trimEnd();
        truncated = true;
        remaining = 0;
        break;
      }
      additions.forEach((word) => words.add(word));
    }
    remaining = Math.max(0, remaining - text.length);
    const boxes = page.boxes
      .slice(0, Math.min(CONTENT_LIMITS.boxes, boxBudget))
      .map((box) => ({ ...box, text: box.text.slice(0, 120) }));
    boxBudget -= boxes.length;
    return { ...page, text, boxes };
  });
  return { pages: result, truncated };
}
