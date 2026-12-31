import { Notice, WorkspaceLeaf, setIcon } from "obsidian";
import type ProjectManagementPlugin from "../main";
import { TaskOccurrence } from "../types";
import { formatMinutesToTime, now, parseTimeToMinutes, toDateKey } from "../utils/date";
import { applyPmThemeMode, resolvePastelTone, shortCategoryLabel } from "../utils/themeMode";
import { isActionableOccurrence, isAttentionOccurrence } from "../domain/taskRules";
import { BaseProjectView } from "./base";
import {
  buildCompositeDisplayOccurrences,
  isSyntheticCompositeOccurrence
} from "./compositeDisplay";
import {
  clamp,
  getCurrentTimeMinutes,
  isOccurrenceInCurrentWindow,
  isOccurrenceOverdue
} from "./overview/overviewHelpers";

export const DESKTOP_TIMELINE_VIEW_TYPE = "project-management-desktop-timeline-view";

type ElectronBrowserWindowLike = {
  setAlwaysOnTop?: (flag: boolean, level?: string) => void;
  isAlwaysOnTop?: () => boolean;
  setOpacity?: (opacity: number) => void;
  getOpacity?: () => number;
  setIgnoreMouseEvents?: (ignore: boolean, options?: { forward?: boolean }) => void;
  setMinimumSize?: (width: number, height: number) => void;
  setVisibleOnAllWorkspaces?: (visible: boolean, options?: { visibleOnFullScreen?: boolean }) => void;
  setWindowButtonVisibility?: (visible: boolean) => void;
  focus?: () => void;
  close?: () => void;
  isDestroyed?: () => boolean;
};

type FlatWidgetItem = {
  occurrence: TaskOccurrence;
  categoryLabel: string;
  startMinutes: number | null;
};

export class DesktopTimelineView extends BaseProjectView {
  private clickThrough = false;
  private showOpacityControls = false;
  private includeAttentionTasks = false;
  private liveOpacity = 0.92;
  private clockTimer: number | null = null;
  private effectRetryTimers: number[] = [];
  private boundPopoutDoc: Document | null = null;

  constructor(leaf: WorkspaceLeaf, plugin: ProjectManagementPlugin) {
    super(leaf, plugin);
    this.liveOpacity = clamp(plugin.settings.desktopTimelineOpacity ?? 0.92, 0.3, 1);
  }

  getViewType(): string {
    return DESKTOP_TIMELINE_VIEW_TYPE;
  }

  getDisplayText(): string {
    return "桌面今日时间线";
  }

  getIcon(): string {
    return "pin";
  }

  isClickThroughEnabled(): boolean {
    return this.clickThrough;
  }

  setClickThrough(enabled: boolean, showNotice = true): void {
    this.clickThrough = enabled;
    if (enabled) {
      this.showOpacityControls = false;
    }
    this.purgePopoutTransientOverlays();
    this.applyElectronWindowEffects();
    void this.render();
    this.plugin.notifyDesktopTimelineStateChanged();
    if (showNotice) {
      showMainWindowNotice(
        enabled
          ? "桌面时间线已开启鼠标穿透（可在 Obsidian 主窗口取消穿透）"
          : "桌面时间线已恢复鼠标交互",
        2400
      );
    }
  }

  focusHostWindow(): void {
    const electronWin = this.resolveElectronWindow();
    if (electronWin && !electronWin.isDestroyed?.()) {
      electronWin.focus?.();
    }
  }

  async onOpen(): Promise<void> {
    this.liveOpacity = clamp(this.config.desktopTimelineOpacity ?? 0.92, 0.3, 1);
    this.setupPopoutDocumentListeners();
    this.scheduleElectronWindowEffects();
    this.startClockTicker();
    await super.onOpen();
    this.plugin.notifyDesktopTimelineStateChanged();
  }

  async onClose(): Promise<void> {
    this.stopClockTicker();
    this.clearEffectRetryTimers();
    this.restoreElectronWindowDefaults();
    this.teardownPopoutDocumentListeners();
    this.clickThrough = false;
    window.setTimeout(() => this.plugin.notifyDesktopTimelineStateChanged(), 0);
  }

  protected override onThemeCssChange(): void {
    this.setupPopoutDocumentListeners();
    this.applyElectronWindowEffects();
  }

  private isInDedicatedPopout(): boolean {
    const hostWin = this.containerEl.win;
    return Boolean(hostWin && hostWin !== window);
  }

  private setupPopoutDocumentListeners(): void {
    const doc = this.containerEl.doc;
    if (!this.isInDedicatedPopout() || !doc) {
      return;
    }
    if (this.boundPopoutDoc && this.boundPopoutDoc !== doc) {
      this.teardownPopoutDocumentListeners();
    }
    doc.body.classList.add("pm-desktop-widget-window");
    applyPmThemeMode(doc.body, this.config);
    this.boundPopoutDoc = doc;
    this.purgePopoutTransientOverlays();
  }

  private purgePopoutTransientOverlays(): void {
    const doc = this.boundPopoutDoc ?? this.containerEl.doc;
    if (!this.isInDedicatedPopout() || !doc) {
      return;
    }
    doc.querySelectorAll(".notice-container").forEach((el) => el.empty());
    if (this.clickThrough) {
      doc.querySelectorAll(".tooltip").forEach((el) => el.remove());
    }
  }

  private teardownPopoutDocumentListeners(): void {
    if (!this.boundPopoutDoc) {
      return;
    }
    try {
      this.boundPopoutDoc.body.classList.remove(
        "pm-desktop-widget-window",
        "pm-theme-obsidian",
        "pm-theme-light",
        "pm-theme-dark",
        "pm-theme-daylight",
        "is-click-through"
      );
    } catch {
      // Window may already be closing
    }
    this.boundPopoutDoc = null;
  }

  private resolveElectronWindow(): ElectronBrowserWindowLike | null {
    if (!this.isInDedicatedPopout()) {
      return null;
    }
    const hostWin = this.containerEl.win as Window & {
      electronWindow?: ElectronBrowserWindowLike;
      electron?: { remote?: { getCurrentWindow?: () => ElectronBrowserWindowLike } };
      require?: (id: string) => unknown;
    };

    if (hostWin?.electronWindow) {
      return hostWin.electronWindow;
    }

    const leafContainer = this.leaf.getContainer() as unknown as {
      electronWindow?: ElectronBrowserWindowLike;
      win?: { electronWindow?: ElectronBrowserWindowLike };
    };
    if (leafContainer?.electronWindow) {
      return leafContainer.electronWindow;
    }
    if (leafContainer?.win?.electronWindow) {
      return leafContainer.win.electronWindow;
    }

    if (hostWin?.electron?.remote?.getCurrentWindow) {
      return hostWin.electron.remote.getCurrentWindow();
    }

    if (typeof hostWin?.require === "function") {
      try {
        const remoteMod = hostWin.require("@electron/remote") as { getCurrentWindow?: () => ElectronBrowserWindowLike } | undefined;
        if (remoteMod?.getCurrentWindow) {
          return remoteMod.getCurrentWindow();
        }
      } catch {
        // Ignore
      }
      try {
        const electronMod = hostWin.require("electron") as {
          remote?: { getCurrentWindow?: () => ElectronBrowserWindowLike };
        } | undefined;
        if (electronMod?.remote?.getCurrentWindow) {
          return electronMod.remote.getCurrentWindow();
        }
      } catch {
        // Ignore
      }
    }
    return null;
  }

  private scheduleElectronWindowEffects(): void {
    this.clearEffectRetryTimers();
    this.applyElectronWindowEffects();
    [40, 140, 320].forEach((delay) => {
      const id = window.setTimeout(() => {
        this.setupPopoutDocumentListeners();
        this.applyElectronWindowEffects();
      }, delay);
      this.effectRetryTimers.push(id);
    });
  }

  private clearEffectRetryTimers(): void {
    this.effectRetryTimers.forEach((id) => window.clearTimeout(id));
    this.effectRetryTimers = [];
  }

  private applyElectronWindowEffects(): void {
    const electronWin = this.resolveElectronWindow();
    if (!electronWin || electronWin.isDestroyed?.()) {
      return;
    }
    const alwaysOnTop = this.config.desktopTimelineAlwaysOnTop ?? true;
    const opacity = clamp(this.liveOpacity, 0.3, 1);

    try {
      electronWin.setMinimumSize?.(260, 220);
      electronWin.setWindowButtonVisibility?.(false);
      electronWin.setAlwaysOnTop?.(alwaysOnTop, alwaysOnTop ? "floating" : "normal");
      electronWin.setVisibleOnAllWorkspaces?.(alwaysOnTop, { visibleOnFullScreen: true });
      electronWin.setOpacity?.(opacity);
      electronWin.setIgnoreMouseEvents?.(this.clickThrough);
    } catch (error) {
      console.warn("Failed to apply Electron window attributes", error);
    }

    if (this.boundPopoutDoc) {
      this.boundPopoutDoc.body.classList.toggle("is-click-through", this.clickThrough);
      applyPmThemeMode(this.boundPopoutDoc.body, this.config);
    }
  }

  private restoreElectronWindowDefaults(): void {
    const electronWin = this.resolveElectronWindow();
    if (!electronWin || electronWin.isDestroyed?.()) {
      return;
    }
    try {
      electronWin.setIgnoreMouseEvents?.(false);
      electronWin.setAlwaysOnTop?.(false);
      electronWin.setOpacity?.(1);
    } catch {
      // Closing
    }
  }

  private startClockTicker(): void {
    this.stopClockTicker();
    this.clockTimer = window.setInterval(() => {
      if (!this.showOpacityControls) {
        void this.render();
      }
    }, 20_000);
  }

  private stopClockTicker(): void {
    if (this.clockTimer !== null) {
      window.clearInterval(this.clockTimer);
      this.clockTimer = null;
    }
  }

  async render(): Promise<void> {
    this.setupPopoutDocumentListeners();
    const cfg = this.config;
    if (!this.showOpacityControls) {
      this.liveOpacity = clamp(cfg.desktopTimelineOpacity ?? 0.92, 0.3, 1);
    }
    this.applyElectronWindowEffects();

    const container = this.containerEl.children[1] as HTMLElement;
    const prevScrollTop = container.querySelector(".pm-hud-timeline")?.scrollTop ?? null;
    container.empty();
    container.addClass("pm-view", "pm-hud-view");
    container.classList.toggle("is-click-through", this.clickThrough);
    applyPmThemeMode(container, cfg);

    const stamp = now();
    const today = toDateKey(stamp);
    const currentMinute = getCurrentTimeMinutes();
    const clockText = `${String(stamp.getHours()).padStart(2, "0")}:${String(stamp.getMinutes()).padStart(2, "0")}`;

    const rawTodayTasks = this.plugin.store.getTasksForDate(today);
    const allSeriesTasks = this.plugin.store.getAllTasks();
    const displayItems = buildCompositeDisplayOccurrences(rawTodayTasks, allSeriesTasks);
    const showCompleted = Boolean(cfg.desktopTimelineShowCompleted);

    // Flatten executable occurrences with parent container / project pastel tags
    const flatItems: FlatWidgetItem[] = [];
    const seenIds = new Set<string>();

    const considerOcc = (occ: TaskOccurrence, catLabel: string): void => {
      if (seenIds.has(occ.id) || isSyntheticCompositeOccurrence(occ)) {
        return;
      }
      const isDone = occ.completed || occ.status === "done";
      if (isDone) {
        if (!showCompleted) return;
      } else if (!isActionableOccurrence(occ)) {
        if (!(this.includeAttentionTasks && isAttentionOccurrence(occ))) {
          return;
        }
      }
      seenIds.add(occ.id);
      flatItems.push({
        occurrence: occ,
        categoryLabel: catLabel,
        startMinutes: parseTimeToMinutes(occ.startTime)
      });
    };

    displayItems.forEach((item) => {
      const proj = this.plugin.store.getProject(item.occurrence.projectId);
      if (item.occurrence.kind === "simple") {
        considerOcc(item.occurrence, proj?.name || item.occurrence.tags[0] || "");
      } else {
        item.childOccurrences.forEach((child) => {
          considerOcc(child, item.occurrence.title || proj?.name || "");
        });
      }
    });

    flatItems.sort((a, b) => (a.startMinutes ?? 9999) - (b.startMinutes ?? 9999));

    const overdueItems = flatItems.filter(
      (entry) =>
        !(entry.occurrence.completed || entry.occurrence.status === "done") &&
        isOccurrenceOverdue(entry.occurrence, today, currentMinute)
    );
    const activeNow = flatItems.find(
      (entry) =>
        !(entry.occurrence.completed || entry.occurrence.status === "done") &&
        isOccurrenceInCurrentWindow(entry.occurrence, currentMinute)
    );
    const upcomingNext = flatItems.find(
      (entry) =>
        !(entry.occurrence.completed || entry.occurrence.status === "done") &&
        entry.startMinutes !== null &&
        entry.startMinutes > currentMinute
    );

    // 1. Draggable Daylight Frosted Header
    const topbar = container.createDiv({ cls: "pm-hud-topbar" });
    const brand = topbar.createDiv({ cls: "pm-hud-brand" });
    brand.createSpan({
      cls: `pm-hud-pulse ${overdueItems.length > 0 && !activeNow ? "is-overdue" : ""}`
    });
    brand.createSpan({ cls: "pm-hud-title", text: "今日时间线" });
    brand.createSpan({ cls: "pm-hud-clock pm-tabular", text: clockText });

    if (!this.clickThrough) {
      const controls = topbar.createDiv({ cls: "pm-hud-controls" });
      const isPinned = cfg.desktopTimelineAlwaysOnTop ?? true;
      const pinBtn = controls.createEl("button", {
        cls: `pm-hud-icon-btn ${isPinned ? "is-active" : ""}`,
        attr: {
          type: "button",
          title: isPinned ? "已钉在最前（点击取消置顶）" : "点击钉在桌面最前",
          "aria-label": "切换置顶"
        }
      });
      setIcon(pinBtn, isPinned ? "pin" : "pin-off");
      pinBtn.addEventListener("click", async () => {
        await this.plugin.updateSettings({ desktopTimelineAlwaysOnTop: !isPinned });
      });

      const opacityBtn = controls.createEl("button", {
        cls: `pm-hud-icon-btn ${this.showOpacityControls ? "is-active" : ""}`,
        attr: {
          type: "button",
          title: `调节不透明度（当前 ${Math.round(this.liveOpacity * 100)}%）`,
          "aria-label": "调节不透明度"
        }
      });
      setIcon(opacityBtn, "droplets");
      opacityBtn.addEventListener("click", () => {
        this.showOpacityControls = !this.showOpacityControls;
        void this.render();
      });

      const doneToggleBtn = controls.createEl("button", {
        cls: `pm-hud-icon-btn ${showCompleted ? "is-active" : ""}`,
        attr: {
          type: "button",
          title: showCompleted ? "隐藏已完成项" : "显示今日已完成项",
          "aria-label": "切换已完成显示"
        }
      });
      setIcon(doneToggleBtn, showCompleted ? "check-check" : "list-filter");
      doneToggleBtn.addEventListener("click", async () => {
        await this.plugin.updateSettings({ desktopTimelineShowCompleted: !showCompleted });
      });

      const ghostBtn = controls.createEl("button", {
        cls: "pm-hud-icon-btn",
        attr: {
          type: "button",
          title: "开启鼠标点击穿透（在 Obsidian 主窗口取消穿透）",
          "aria-label": "开启鼠标点击穿透"
        }
      });
      setIcon(ghostBtn, "mouse-pointer-click");
      ghostBtn.addEventListener("click", () => {
        this.setClickThrough(true);
      });

      const closeBtn = controls.createEl("button", {
        cls: "pm-hud-icon-btn",
        attr: { type: "button", title: "关闭桌面悬浮窗", "aria-label": "关闭悬浮窗" }
      });
      setIcon(closeBtn, "x");
      closeBtn.addEventListener("click", () => {
        void this.plugin.closeDesktopTimeline();
      });
    } else {
      topbar.createSpan({
        cls: "pm-hud-ghost-pill",
        text: "穿透中 · 主窗恢复"
      });
    }

    if (!this.isInDedicatedPopout()) {
      const warn = container.createDiv({ cls: "pm-hud-notice" });
      warn.createSpan({ text: "当前位于主窗口标签页" });
      const popBtn = warn.createEl("button", {
        text: "弹出为独立桌面小组件",
        cls: "pm-button pm-button-primary pm-xs-button"
      });
      popBtn.addEventListener("click", () => {
        void this.plugin.openDesktopTimeline(true);
      });
    }

    // 2. Opacity Slider Bar
    if (this.showOpacityControls && !this.clickThrough) {
      const opacityBar = container.createDiv({ cls: "pm-hud-opacity-bar" });
      const valText = opacityBar.createSpan({
        cls: "pm-tabular",
        text: `不透明度 ${Math.round(this.liveOpacity * 100)}%`
      });
      const slider = opacityBar.createEl("input", {
        cls: "pm-hud-opacity-slider",
        attr: {
          type: "range",
          min: "30",
          max: "100",
          step: "2",
          value: String(Math.round(this.liveOpacity * 100))
        }
      });
      slider.addEventListener("input", () => {
        const pct = clamp(Number(slider.value) || 92, 30, 100);
        this.liveOpacity = Math.round(pct) / 100;
        valText.setText(`不透明度 ${Math.round(pct)}%`);
        this.applyElectronWindowEffects();
      });
      slider.addEventListener("change", async () => {
        await this.plugin.updateSettings({ desktopTimelineOpacity: this.liveOpacity });
      });
    }

    // 3. Highlighted Mint Focus Countdown Card + Overdue Quick-Postpone Strip
    const focusEntry = activeNow ?? upcomingNext;
    if (focusEntry || overdueItems.length > 0) {
      const banner = container.createDiv({ cls: "pm-hud-now-banner" });
      if (focusEntry) {
        const occ = focusEntry.occurrence;
        if (activeNow) {
          const endMin = parseTimeToMinutes(occ.endTime);
          const remain = endMin !== null ? Math.max(0, endMin - currentMinute) : null;
          banner.createDiv({
            cls: "pm-hud-now-top pm-tabular",
            text: remain !== null ? `☀️ 当前专注 · 剩余 ${remain} 分钟` : "☀️ 当前专注"
          });
        } else if (upcomingNext && upcomingNext.startMinutes !== null) {
          const waitMin = Math.max(1, upcomingNext.startMinutes - currentMinute);
          banner.createDiv({
            cls: "pm-hud-now-top pm-tabular",
            text: `☀️ 下一专注时段 · ${waitMin} 分钟后开始`
          });
        }
        const timePrefix =
          occ.startTime && occ.endTime ? `${occ.startTime} - ${occ.endTime} ` : occ.startTime ? `${occ.startTime} ` : "";
        banner.createDiv({ cls: "pm-hud-now-title pm-tabular", text: `${timePrefix}${occ.title}` });
      }

      if (overdueItems.length > 0) {
        const overdueStrip = banner.createDiv({ cls: "pm-hud-overdue-strip" });
        overdueStrip.createSpan({ cls: "pm-tabular", text: `⚡ ${overdueItems.length} 项已过时段待补勾` });
        if (!this.clickThrough) {
          const postponeBtn = overdueStrip.createEl("button", {
            text: "顺延",
            cls: "pm-button pm-xs-button",
            attr: { type: "button", title: "顺延至今日后续空闲时段" }
          });
          postponeBtn.addEventListener("click", () => void this.postponeOverdue(overdueItems));
        }
      }
    }

    // 4. Crisp Schedule List with Rounded-Square Checkboxes & Pastel Domain Pills
    if (flatItems.length === 0) {
      const empty = container.createDiv({ cls: "pm-hud-empty" });
      const icon = empty.createDiv();
      setIcon(icon, "sparkles");
      empty.createDiv({ text: "今日排期任务已全部完成" });
      return;
    }

    const timeline = container.createDiv({ cls: "pm-hud-timeline" });
    let focusRow = null as HTMLElement | null;

    flatItems.forEach((entry) => {
      const occ = entry.occurrence;
      const isComplete = occ.completed || occ.status === "done";
      const isCurrent = !isComplete && isOccurrenceInCurrentWindow(occ, currentMinute);

      const row = timeline.createDiv({
        cls: `pm-hud-row ${isCurrent ? "is-current" : ""} ${isComplete ? "is-complete" : ""}`.trim()
      });
      if (isCurrent && !focusRow) {
        focusRow = row;
      }

      row.createDiv({
        cls: "pm-hud-time pm-tabular",
        text: occ.startTime ?? "待定"
      });

      if (!this.clickThrough) {
        const check = row.createEl("input", { type: "checkbox", cls: "pm-square-check" });
        check.checked = isComplete;
        check.addEventListener("change", async () => {
          try {
            await this.plugin.store.updateTaskOccurrenceCompletion(occ.taskId, occ.date, check.checked);
          } catch {
            check.checked = !check.checked;
          }
        });
      } else {
        row.createSpan({ cls: `pm-square-mark ${isComplete ? "is-done" : ""}` });
      }

      row.createDiv({
        cls: `pm-hud-card-title ${isComplete ? "is-complete" : ""}`,
        text: occ.title
      });

      const cat = shortCategoryLabel(entry.categoryLabel);
      if (cat) {
        const tone = resolvePastelTone(entry.categoryLabel);
        row.createSpan({ cls: `pm-pastel-pill is-${tone}`, text: cat });
      }
    });

    if (prevScrollTop !== null) {
      timeline.scrollTop = prevScrollTop;
    } else if (focusRow) {
      const target = focusRow;
      window.setTimeout(() => {
        if (timeline.isConnected && target.isConnected) {
          target.scrollIntoView({ block: "center", behavior: "auto" });
        }
      }, 0);
    }
  }

  private async postponeOverdue(overdueItems: FlatWidgetItem[]): Promise<void> {
    const slot = Math.max(5, this.config.timeSlotMinutes || 15);
    let cursor = Math.ceil((getCurrentTimeMinutes() + 5) / slot) * slot;
    let moved = 0;

    for (const item of overdueItems) {
      const occ = item.occurrence;
      const s = parseTimeToMinutes(occ.startTime);
      const e = parseTimeToMinutes(occ.endTime);
      const duration = s !== null && e !== null && e > s ? e - s : this.config.defaultTaskDurationMinutes || 30;
      if (cursor + duration > 23 * 60 + 55) {
        break;
      }
      await this.plugin.store.updateTaskOccurrenceDetails(occ.taskId, occ.date, {
        title: occ.title,
        description: occ.description,
        startTime: formatMinutesToTime(cursor),
        endTime: formatMinutesToTime(cursor + duration)
      });
      cursor = Math.ceil((cursor + duration + 5) / slot) * slot;
      moved += 1;
    }
    showMainWindowNotice(moved > 0 ? `已顺延 ${moved} 项任务至后续时段` : "今日剩余时段不足", 2400);
  }
}

function showMainWindowNotice(message: string, durationMs = 2400): void {
  const globalWin = window as Window & { activeDocument?: Document; activeWindow?: Window };
  const prevDoc = globalWin.activeDocument;
  const prevWin = globalWin.activeWindow;
  try {
    globalWin.activeDocument = window.document;
    globalWin.activeWindow = window;
    const notice = new Notice(message, durationMs);
    window.setTimeout(() => {
      try {
        notice.hide();
      } catch {
        // Notice already dismissed
      }
    }, durationMs + 120);
  } finally {
    if (prevDoc) {
      globalWin.activeDocument = prevDoc;
    }
    if (prevWin) {
      globalWin.activeWindow = prevWin;
    }
  }
}
