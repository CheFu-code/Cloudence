export const FOLDER_COLORS = [
  { name: "Teal", value: "#0f766e" },
  { name: "Blue", value: "#2563eb" },
  { name: "Purple", value: "#7c3aed" },
  { name: "Pink", value: "#db2777" },
  { name: "Red", value: "#dc2626" },
  { name: "Orange", value: "#c2410c" },
  { name: "Gold", value: "#a16207" },
  { name: "Green", value: "#15803d" },
  { name: "Slate", value: "#475569" },
] as const;

export function folderColor(color?: string) {
  return color && /^#[0-9a-f]{6}$/i.test(color) ? color.toLowerCase() : "#0f766e";
}
