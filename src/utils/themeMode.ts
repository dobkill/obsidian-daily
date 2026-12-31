import { PluginConfig, UiThemeMode } from "../types";

export type PastelTone = "accent" | "blue" | "emerald" | "violet" | "amber" | "rose" | "cyan" | "slate";

const TONE_ROTATION: PastelTone[] = ["accent", "blue", "emerald", "violet", "amber", "cyan", "rose"];

export function normalizeUiThemeMode(raw?: unknown): UiThemeMode {
  if (raw === "light" || raw === "dark" || raw === "obsidian") {
    return raw;
  }
  return "obsidian";
}

export function applyPmThemeMode(element: HTMLElement, config?: Pick<PluginConfig, "uiThemeMode">): void {
  const mode = normalizeUiThemeMode(config?.uiThemeMode);
  element.toggleClass("pm-theme-obsidian", mode === "obsidian");
  element.toggleClass("pm-theme-light", mode === "light");
  element.toggleClass("pm-theme-dark", mode === "dark");
  element.removeClass("pm-theme-daylight", "pm-theme-follow");
}

export function resolveObsidianAccentHex(fallback = "#3b82f6"): string {
  if (typeof document === "undefined" || typeof getComputedStyle === "undefined") {
    return fallback;
  }
  const probe = document.createElement("span");
  probe.style.color = "var(--interactive-accent)";
  probe.style.display = "none";
  document.body.appendChild(probe);
  const computed = getComputedStyle(probe).color;
  probe.remove();
  const match = computed.match(/^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
  if (!match) {
    return fallback;
  }
  const toHex = (val: string) => Math.max(0, Math.min(255, Number(val))).toString(16).padStart(2, "0");
  return `#${toHex(match[1])}${toHex(match[2])}${toHex(match[3])}`;
}

export function resolvePastelTone(label?: string | null, fallbackIndex?: number): PastelTone {
  const text = (label ?? "").trim();
  if (!text) {
    return fallbackIndex !== undefined ? TONE_ROTATION[Math.abs(fallbackIndex) % TONE_ROTATION.length] : "slate";
  }
  const lower = text.toLowerCase();
  if (/python|agent|ai|算法|八股|模型|llm/.test(lower)) {
    return "violet";
  }
  if (/java|后端|架构|系统|会议|部署|开题|学业/.test(lower)) {
    return "blue";
  }
  if (/论文|科研|实验|文献|vue|前端|开发|linknest|健康|减肥|运动|生活/.test(lower)) {
    return "emerald";
  }
  if (/量化|金融|数学|项目|数据|语料|兼职|日常/.test(lower)) {
    return "amber";
  }
  let hash = 0;
  for (let i = 0; i < text.length; i++) {
    hash = (hash * 31 + text.charCodeAt(i)) | 0;
  }
  return TONE_ROTATION[Math.abs(hash) % TONE_ROTATION.length];
}

export function shortCategoryLabel(raw?: string | null): string {
  const text = (raw ?? "").trim();
  if (!text) {
    return "";
  }
  const maxUnits = 12;
  let totalUnits = 0;
  for (const ch of text) {
    totalUnits += ch.charCodeAt(0) > 255 ? 2 : 1;
  }
  if (totalUnits <= maxUnits) {
    return text;
  }
  let acc = 0;
  let out = "";
  for (const ch of text) {
    const w = ch.charCodeAt(0) > 255 ? 2 : 1;
    if (acc + w > maxUnits - 2) {
      break;
    }
    out += ch;
    acc += w;
  }
  return `${out.trim()}…`;
}
