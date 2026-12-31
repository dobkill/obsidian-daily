import { Notice, Platform, Plugin, TFile, WorkspaceLeaf } from "obsidian";
import { DEFAULT_CONFIG, ProjectManagementStore } from "./storage/store";
import { ProjectManagementSettingTab } from "./settings";
import { PluginConfig } from "./types";
import { normalizeUiThemeMode } from "./utils/themeMode";
import { DESKTOP_TIMELINE_VIEW_TYPE, DesktopTimelineView } from "./views/desktopTimelineView";
import { DIALOG_VIEW_TYPE, QuickDialogView } from "./views/dialogView";
import { OVERVIEW_VIEW_TYPE, OverviewView } from "./views/overviewView";
import { TODAY_VIEW_TYPE, TodayTasksView } from "./views/todayView";

export default class ProjectManagementPlugin extends Plugin {
  settings: PluginConfig = { ...DEFAULT_CONFIG };
  pendingSettings: Partial<PluginConfig> = {};
  store!: ProjectManagementStore;

  async onload(): Promise<void> {
    await this.loadPluginSettings();
    this.store = new ProjectManagementStore(this.app, this.settings);

    try {
      await this.store.initialize();
      this.settings = this.store.getConfig();
      await this.savePluginSettings();
    } catch (error) {
      console.error(error);
      new Notice(error instanceof Error ? error.message : "插件初始化失败");
    }

    this.app.workspace.onLayoutReady(() => {
      void this.refreshStoreFromDisk(false);
      void this.scanNoteTasksInBackground();
    });

    this.registerView(OVERVIEW_VIEW_TYPE, (leaf) => new OverviewView(leaf, this));
    this.registerView(TODAY_VIEW_TYPE, (leaf) => new TodayTasksView(leaf, this));
    this.registerView(DIALOG_VIEW_TYPE, (leaf) => new QuickDialogView(leaf, this));
    this.registerView(DESKTOP_TIMELINE_VIEW_TYPE, (leaf) => new DesktopTimelineView(leaf, this));

    this.addRibbonIcon("layout-dashboard", "打开项目总览", async () => {
      await this.activateOverviewView();
    });
    this.addRibbonIcon("check-square", "打开今日任务", async () => {
      await this.activateTodayView();
    });
    this.addRibbonIcon("message-square-plus", "打开快速记录", async () => {
      await this.activateDialogView();
    });
    this.addRibbonIcon("pin", "桌面今日时间线（打开 / 取消穿透）", async () => {
      if (this.isDesktopTimelineOpen() && this.isDesktopTimelineClickThrough()) {
        this.toggleDesktopTimelineClickThrough(false);
        return;
      }
      await this.openDesktopTimeline();
    });

    this.addCommand({
      id: "open-project-overview",
      name: "打开项目总览",
      callback: async () => this.activateOverviewView()
    });

    this.addCommand({
      id: "open-today-tasks",
      name: "打开今日任务",
      callback: async () => this.activateTodayView()
    });

    this.addCommand({
      id: "open-quick-dialog",
      name: "打开快速记录",
      callback: async () => this.activateDialogView()
    });

    this.addCommand({
      id: "open-desktop-timeline",
      name: "打开桌面今日时间线悬浮窗",
      callback: async () => this.openDesktopTimeline()
    });

    this.addCommand({
      id: "toggle-desktop-timeline-click-through",
      name: "切换桌面时间线鼠标点击穿透",
      callback: () => this.toggleDesktopTimelineClickThrough()
    });

    this.addCommand({
      id: "close-desktop-timeline",
      name: "关闭桌面今日时间线悬浮窗",
      callback: async () => this.closeDesktopTimeline()
    });

    this.addCommand({
      id: "scan-note-tasks",
      name: "扫描全库项目任务块",
      callback: async () => this.scanNoteTasksInBackground(true)
    });

    this.registerEvent(
      this.app.vault.on("modify", (file) => {
        if (file instanceof TFile && file.extension === "md") {
          window.setTimeout(() => {
            void this.store.syncNoteFile(file).catch((error) => console.error("Failed to sync note tasks", error));
          }, 600);
        }
      })
    );

    this.addSettingTab(new ProjectManagementSettingTab(this.app, this));
  }

  async onunload(): Promise<void> {
    try {
      await this.store?.flushPendingWrites();
    } catch (error) {
      console.error("Failed to flush project management data before unload", error);
    }
    await this.app.workspace.detachLeavesOfType(DESKTOP_TIMELINE_VIEW_TYPE);
    await this.app.workspace.detachLeavesOfType(OVERVIEW_VIEW_TYPE);
    await this.app.workspace.detachLeavesOfType(TODAY_VIEW_TYPE);
    await this.app.workspace.detachLeavesOfType(DIALOG_VIEW_TYPE);
  }

  async updateSettings(patch: Partial<PluginConfig>): Promise<void> {
    const previousSettings = { ...this.settings };
    const nextSettings = { ...this.settings, ...patch };
    this.pendingSettings = {};
    this.settings = nextSettings;
    try {
      await this.store.setConfig(nextSettings);
      this.settings = this.store.getConfig();
      await this.savePluginSettings();
      this.refreshOpenViewHeaders();
    } catch (error) {
      this.settings = previousSettings;
      throw error;
    }
  }

  getDesktopTimelineViews(): DesktopTimelineView[] {
    return this.app.workspace
      .getLeavesOfType(DESKTOP_TIMELINE_VIEW_TYPE)
      .map((leaf) => leaf.view)
      .filter((view): view is DesktopTimelineView => view instanceof DesktopTimelineView);
  }

  isDesktopTimelineOpen(): boolean {
    return this.app.workspace
      .getLeavesOfType(DESKTOP_TIMELINE_VIEW_TYPE)
      .some((leaf) => leaf.view?.containerEl?.win && leaf.view.containerEl.win !== window);
  }

  isDesktopTimelineClickThrough(): boolean {
    return this.getDesktopTimelineViews().some((view) => view.isClickThroughEnabled());
  }

  async openDesktopTimeline(forceNewPopout = false): Promise<void> {
    if (!Platform.isDesktopApp) {
      new Notice("桌面悬浮时间线仅支持桌面端 Obsidian");
      return;
    }

    const leaves = this.app.workspace.getLeavesOfType(DESKTOP_TIMELINE_VIEW_TYPE);
    const inMainLeaves = leaves.filter((leaf) => !leaf.view?.containerEl?.win || leaf.view.containerEl.win === window);
    if (inMainLeaves.length > 0) {
      await Promise.all(inMainLeaves.map((leaf) => leaf.detach()));
    }

    const existingPopoutLeaf = this.app.workspace
      .getLeavesOfType(DESKTOP_TIMELINE_VIEW_TYPE)
      .find((leaf) => leaf.view?.containerEl?.win && leaf.view.containerEl.win !== window);

    if (existingPopoutLeaf && !forceNewPopout) {
      const view = existingPopoutLeaf.view;
      if (view instanceof DesktopTimelineView) {
        view.focusHostWindow();
      }
      this.notifyDesktopTimelineStateChanged();
      return;
    }

    const popoutLeaf = this.app.workspace.openPopoutLeaf({
      size: {
        width: 340,
        height: 500
      }
    });
    await popoutLeaf.setViewState({
      type: DESKTOP_TIMELINE_VIEW_TYPE,
      active: true
    });
    this.notifyDesktopTimelineStateChanged();
  }

  async closeDesktopTimeline(): Promise<void> {
    const views = this.getDesktopTimelineViews();
    views.forEach((view) => {
      if (view.isClickThroughEnabled()) {
        view.setClickThrough(false, false);
      }
    });
    await this.app.workspace.detachLeavesOfType(DESKTOP_TIMELINE_VIEW_TYPE);
    this.notifyDesktopTimelineStateChanged();
  }

  toggleDesktopTimelineClickThrough(forceState?: boolean): void {
    const views = this.getDesktopTimelineViews();
    if (views.length === 0) {
      new Notice("请先打开桌面今日时间线悬浮窗");
      return;
    }
    const targetState = forceState ?? !this.isDesktopTimelineClickThrough();
    views.forEach((view) => view.setClickThrough(targetState));
    this.notifyDesktopTimelineStateChanged();
  }

  notifyDesktopTimelineStateChanged(): void {
    for (const type of [OVERVIEW_VIEW_TYPE, TODAY_VIEW_TYPE]) {
      for (const leaf of this.app.workspace.getLeavesOfType(type)) {
        const view = leaf.view as { render?: () => Promise<void> };
        void view.render?.();
      }
    }
  }

  private refreshOpenViewHeaders(): void {
    for (const type of [OVERVIEW_VIEW_TYPE, TODAY_VIEW_TYPE, DIALOG_VIEW_TYPE, DESKTOP_TIMELINE_VIEW_TYPE]) {
      for (const leaf of this.app.workspace.getLeavesOfType(type)) {
        (leaf as WorkspaceLeaf & { updateHeader?: () => void }).updateHeader?.();
      }
    }
  }

  private async loadPluginSettings(): Promise<void> {
    const loaded = await this.loadData();
    const merged = { ...DEFAULT_CONFIG, ...(loaded ?? {}) };
    this.settings = { ...merged, uiThemeMode: normalizeUiThemeMode(merged.uiThemeMode) };
  }

  private async savePluginSettings(): Promise<void> {
    await this.saveData(this.settings);
  }

  private async activateOverviewView(): Promise<void> {
    await this.activateInMainArea(OVERVIEW_VIEW_TYPE);
    void this.refreshStoreFromDisk();
  }

  private async activateTodayView(): Promise<void> {
    await this.activateInRightSidebar(TODAY_VIEW_TYPE);
    void this.refreshStoreFromDisk();
  }

  private async activateDialogView(): Promise<void> {
    await this.activateInRightSidebar(DIALOG_VIEW_TYPE);
    void this.refreshStoreFromDisk();
  }

  private async activateInMainArea(type: string): Promise<void> {
    const leaves = this.app.workspace.getLeavesOfType(type);
    const misplacedLeaves = leaves.filter((leaf) => leaf.getRoot() === this.app.workspace.rightSplit);
    await Promise.all(misplacedLeaves.map((leaf) => leaf.detach()));

    const existingLeaf = leaves.find((leaf) => leaf.getRoot() !== this.app.workspace.rightSplit);
    const leaf = existingLeaf ?? this.app.workspace.getLeaf(true);
    if (!leaf) {
      return;
    }
    await leaf.setViewState({ type, active: true });
    await this.app.workspace.revealLeaf(leaf);
  }

  private async activateInRightSidebar(type: string): Promise<void> {
    const leaves = this.app.workspace.getLeavesOfType(type);
    const misplacedLeaves = leaves.filter((leaf) => leaf.getRoot() !== this.app.workspace.rightSplit);
    await Promise.all(misplacedLeaves.map((leaf) => leaf.detach()));

    const existingLeaf = leaves.find((leaf) => leaf.getRoot() === this.app.workspace.rightSplit);
    const leaf = existingLeaf ?? this.app.workspace.getRightLeaf(false);
    if (!leaf) {
      return;
    }
    await leaf.setViewState({ type, active: true });
    await this.app.workspace.revealLeaf(leaf);
  }

  private async refreshStoreFromDisk(notifyOnError = true): Promise<void> {
    if (!this.store) {
      return;
    }
    try {
      await this.store.refreshFromDisk();
      this.settings = this.store.getConfig();
      this.refreshOpenViewHeaders();
    } catch (error) {
      console.error("Failed to refresh project management data from disk", error);
      if (notifyOnError) {
        new Notice(error instanceof Error ? error.message : "刷新数据失败");
      }
    }
  }

  private async scanNoteTasksInBackground(notify = false): Promise<void> {
    if (!this.store) {
      return;
    }
    try {
      const count = await this.store.syncAllNoteTasks();
      if (notify) {
        new Notice(`已同步 ${count} 个笔记任务`);
      }
    } catch (error) {
      console.error("Failed to scan note tasks", error);
      if (notify) {
        new Notice(error instanceof Error ? error.message : "扫描笔记任务失败");
      }
    }
  }
}
