import { Notice, TFile, TFolder, WorkspaceLeaf, normalizePath, setIcon } from "obsidian";
import { EntitySuggestModal } from "../components/entitySuggestModal";
import type ProjectManagementPlugin from "../main";
import { AppendHeaderConfig, DialogTarget, Task } from "../types";
import { formatDateTimePattern, now, toDateKey } from "../utils/date";
import { applyPmThemeMode } from "../utils/themeMode";
import { BaseProjectView } from "./base";
import { formatTaskRecurrenceSummary, statusLabel } from "../domain/taskRules";

export const DIALOG_VIEW_TYPE = "project-management-dialog-view";

type MindmapInsertMode = "inside" | "child";

type QuickTargetOption = {
  value: DialogTarget;
  label: string;
  submitLabel: string;
  icon: string;
};

type MindmapAnchorOption = {
  taskId: string;
  commentId: string | null;
  projectId: string;
  label: string;
  note: string;
  taskTitle: string;
  pathLabel: string;
  kind: "task" | "comment";
};

type MindmapProjectOption = {
  id: string;
  label: string;
  note: string;
};

type RecentMindmapTarget = {
  taskId: string;
  commentId: string | null;
};

const TARGET_OPTIONS: QuickTargetOption[] = [
  { value: "daily-note", label: "写日记", submitLabel: "写入日记", icon: "book-open-check" },
  { value: "task-note", label: "追加笔记", submitLabel: "追加内容", icon: "file-pen-line" },
  { value: "quick-task", label: "创建任务", submitLabel: "执行导入", icon: "list-plus" },
  { value: "mindmap", label: "补充导图", submitLabel: "保存导图", icon: "git-branch-plus" }
];

export class QuickDialogView extends BaseProjectView {
  private static recentMindmapTargets: RecentMindmapTarget[] = [];

  private target: DialogTarget;
  private lastSyncedDefaultTarget: DialogTarget;
  private selectedMindmapProjectId = "";
  private selectedTaskId = "";
  private selectedCommentId = "";
  private selectedNotePath = "";
  private draftContent = "";
  private mindmapInsertMode: MindmapInsertMode = "child";

  constructor(leaf: WorkspaceLeaf, plugin: ProjectManagementPlugin) {
    super(leaf, plugin);
    const initialDefault = plugin.settings.defaultDialogTarget || "daily-note";
    this.target = initialDefault;
    this.lastSyncedDefaultTarget = initialDefault;
  }

  getViewType(): string {
    return DIALOG_VIEW_TYPE;
  }

  getDisplayText(): string {
    return this.config.dialogTabName || "快速记录";
  }

  getIcon(): string {
    return "message-square-plus";
  }

  async render(): Promise<void> {
    const container = this.containerEl.children[1] as HTMLElement;
    container.empty();
    container.addClass("pm-view", "pm-sidebar-view", "pm-dialog-view");

    const cfg = this.config;
    applyPmThemeMode(container, cfg);
    if (cfg.defaultDialogTarget !== this.lastSyncedDefaultTarget) {
      this.lastSyncedDefaultTarget = cfg.defaultDialogTarget;
      if (!this.draftContent.trim()) {
        this.target = cfg.defaultDialogTarget;
      }
    }

    const recentLimit = Math.max(1, Math.min(30, cfg.taskNoteRecentLimit || 8));
    const tasks = sortTasksForMindmapSelection(this.plugin.store.getAllTasks(), (task) => this.projectNameForTask(task));
    const allNoteFiles = this.getAllMarkdownFiles();
    const recentNoteFiles = this.getRecentNoteFiles(allNoteFiles, recentLimit);
    const mindmapProjects = buildMindmapProjectOptions(tasks, (task) => this.projectNameForTask(task));
    this.ensureDialogSelections(tasks, allNoteFiles, recentNoteFiles, mindmapProjects);

    const projectTasks = this.selectedMindmapProjectId
      ? tasks.filter((task) => mindmapProjectKey(task) === this.selectedMindmapProjectId)
      : [];
    const projectNodeOptions = buildMindmapAnchorOptions(projectTasks);
    const selectedNode = this.ensureMindmapNodeSelection(projectNodeOptions);
    const recentNodeOptions = this.resolveRecentMindmapTargets(buildMindmapAnchorOptions(tasks));

    // 1. Compact Editorial Sidebar Header
    const header = container.createDiv({ cls: "pm-sidebar-header" });
    const titleGroup = header.createDiv({ cls: "pm-sidebar-title-group" });
    titleGroup.createEl("h2", { text: cfg.dialogTabName || "快速记录" });
    header.createSpan({ cls: "pm-kbd-hint", text: "Ctrl + Enter" });

    // 2. Warm 4-Mode Segmented Pill Switcher
    const modeBar = container.createDiv({ cls: "pm-dialog-modes" });
    TARGET_OPTIONS.forEach((item) => {
      const btn = modeBar.createEl("button", {
        cls: `pm-dialog-mode-btn ${this.target === item.value ? "is-active" : ""}`,
        attr: { type: "button" }
      });
      btn.dataset.target = item.value;
      btn.createSpan({ cls: "pm-dialog-mode-label", text: item.label });
      btn.addEventListener("click", () => {
        if (this.target === item.value) {
          return;
        }
        this.target = item.value;
        void this.render();
      });
    });

    // 3. Single Unified White Paper Writing Sheet (Context Pills + Toolbar + Textarea + Live Bar + Footer)
    const composer = container.createDiv({ cls: "pm-composer" });
    const sheetHead = composer.createDiv({ cls: "pm-composer-sheet-head" });

    let textarea!: HTMLTextAreaElement;
    let refreshLivePreview = (): void => undefined;

    const updateCount = (): void => {
      this.draftContent = textarea.value;
      const countEl = composer.querySelector(".pm-composer-count");
      if (countEl instanceof HTMLElement) {
        countEl.setText(`${this.draftContent.length} 字`);
      }
      refreshLivePreview();
    };

    if (this.target === "daily-note") {
      this.renderDailyNoteTarget(sheetHead);
    } else if (this.target === "task-note") {
      this.renderTaskNoteControls(sheetHead, allNoteFiles, recentNoteFiles, recentLimit);
    } else if (this.target === "mindmap") {
      this.renderMindmapControls(sheetHead, mindmapProjects, projectNodeOptions, recentNodeOptions, selectedNode);
    }

    const toolbar = sheetHead.createDiv({ cls: "pm-composer-toolbar" });
    if (this.target === "quick-task") {
      buildQuickTaskShortcuts().forEach((item) => {
        const chip = toolbar.createEl("button", {
          text: item.label,
          cls: "pm-composer-snippet-btn",
          attr: { type: "button", title: item.hint }
        });
        chip.addEventListener("click", () => {
          insertQuickTaskSnippet(textarea, item.snippet);
          updateCount();
        });
      });
      this.renderQuickTaskSyntaxDrawer(sheetHead);
    } else {
      const toolActions: Array<{ label: string; title: string; icon: string; action: ToolbarAction }> = [
        { label: "B", title: "加粗", icon: "bold", action: "bold" },
        { label: "I", title: "斜体", icon: "italic", action: "italic" },
        { label: "H", title: "二级标题", icon: "heading-2", action: "heading" },
        { label: "列表", title: "无序列表", icon: "list", action: "list" },
        { label: "待办", title: "待办复选框", icon: "square-check", action: "todo" },
        { label: "引用", title: "引用块", icon: "quote", action: "quote" },
        { label: "代码", title: "行内/代码块", icon: "code", action: "code" }
      ];
      toolActions.forEach((item) => {
        const btn = toolbar.createEl("button", {
          cls: "pm-composer-tool-btn",
          attr: { type: "button", title: item.title, "aria-label": item.title }
        });
        const iconEl = btn.createSpan({ cls: "pm-composer-tool-icon" });
        setIcon(iconEl, item.icon);
        btn.addEventListener("click", () => {
          applyEditorFormat(textarea, item.action);
          updateCount();
        });
      });
    }

    textarea = composer.createEl("textarea", {
      cls: "pm-composer-input",
      placeholder: this.placeholderForTarget()
    });
    textarea.value = this.draftContent;

    if (this.target === "quick-task") {
      const previewContainer = composer.createDiv({ cls: "pm-composer-preview is-hidden" });
      refreshLivePreview = () => this.updateQuickTaskPreview(previewContainer, textarea.value);
    }

    const currentTargetMeta = TARGET_OPTIONS.find((item) => item.value === this.target) ?? TARGET_OPTIONS[0];
    const footer = composer.createDiv({ cls: "pm-composer-footer" });
    const statusLeft = footer.createDiv({ cls: "pm-composer-meta" });
    statusLeft.createSpan({ cls: "pm-composer-count pm-tabular", text: `${this.draftContent.length} 字` });
    statusLeft.createSpan({ cls: "pm-composer-hint", text: this.footerHintForTarget() });

    const submitButton = footer.createEl("button", {
      cls: "pm-button pm-button-primary pm-composer-submit",
      attr: { type: "button", "aria-keyshortcuts": "Ctrl+Enter Meta+Enter" }
    });
    const submitIcon = submitButton.createSpan({ cls: "pm-btn-icon" });
    setIcon(submitIcon, "send");
    submitButton.createSpan({ text: currentTargetMeta.submitLabel });

    textarea.addEventListener("input", updateCount);
    textarea.addEventListener("keydown", (event) => {
      if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
        event.preventDefault();
        submitButton.click();
      }
    });

    submitButton.addEventListener("click", async () => {
      try {
        await this.submit(this.draftContent, tasks);
        this.draftContent = "";
        textarea.value = "";
        updateCount();
        new Notice("已保存");
      } catch (error) {
        new Notice(error instanceof Error ? error.message : "保存失败");
      }
    });

    refreshLivePreview();
  }

  private renderDailyNoteTarget(container: HTMLElement): void {
    const dailyPath = this.resolveDailyNotePath();
    const row = container.createDiv({ cls: "pm-target-pill-row" });
    const pill = row.createDiv({ cls: "pm-target-pill is-static" });
    const icon = pill.createSpan({ cls: "pm-target-pill-icon" });
    setIcon(icon, "calendar-days");
    pill.createSpan({ cls: "pm-target-pill-text", text: dailyPath, attr: { title: dailyPath } });
    row.createSpan({
      cls: "pm-badge pm-badge-muted",
      text: this.config.dailyNoteMode === "single-file" ? "单文件汇总" : "按日生成"
    });

    const existing = this.app.vault.getAbstractFileByPath(dailyPath);
    if (existing instanceof TFile) {
      const openBtn = row.createEl("button", {
        cls: "pm-icon-button",
        attr: { type: "button", title: "在主编辑区打开该日记", "aria-label": "打开笔记" }
      });
      setIcon(openBtn, "external-link");
      openBtn.addEventListener("click", () => {
        void this.app.workspace.getLeaf(false).openFile(existing);
      });
    }
  }

  private renderTaskNoteControls(
    container: HTMLElement,
    allFiles: TFile[],
    recentFiles: TFile[],
    recentLimit: number
  ): void {
    const row = container.createDiv({ cls: "pm-target-pill-row" });
    const openPicker = (): void => {
      new EntitySuggestModal<TFile>(this.app, {
        items: allFiles,
        placeholder: "搜索 Vault 内 Markdown 笔记…",
        emptyStateText: "没有可选的 Markdown 文件",
        getItemText: (file) => file.basename,
        getItemNote: (file) => file.path,
        onChoose: (file) => {
          this.selectedNotePath = file.path;
          void this.render();
        }
      }).open();
    };

    const pickerPill = row.createEl("button", {
      cls: "pm-target-pill",
      attr: { type: "button", title: this.selectedNotePath || "选择 Markdown 文件" }
    });
    const icon = pickerPill.createSpan({ cls: "pm-target-pill-icon" });
    setIcon(icon, "file-text");
    pickerPill.createSpan({
      cls: "pm-target-pill-text",
      text: this.selectedNotePath ? `笔记：${this.selectedNotePath}` : "选择目标 Markdown 文件…"
    });
    const chevron = pickerPill.createSpan({ cls: "pm-target-pill-icon" });
    setIcon(chevron, "chevron-down");
    pickerPill.addEventListener("click", openPicker);

    const currentFile = this.selectedNotePath ? this.app.vault.getAbstractFileByPath(this.selectedNotePath) : null;
    if (currentFile instanceof TFile) {
      const openBtn = row.createEl("button", {
        cls: "pm-icon-button",
        attr: { type: "button", title: "打开当前目标文件", "aria-label": "打开目标文件" }
      });
      setIcon(openBtn, "external-link");
      openBtn.addEventListener("click", () => {
        void this.app.workspace.getLeaf(false).openFile(currentFile);
      });
    }

    if (recentFiles.length > 0) {
      const chips = container.createDiv({ cls: "pm-chip-list" });
      recentFiles.slice(0, recentLimit).forEach((file) => {
        const chip = chips.createEl("button", {
          text: file.basename,
          cls: `pm-chip ${file.path === this.selectedNotePath ? "is-active" : ""}`,
          attr: { type: "button", title: file.path }
        });
        chip.addEventListener("click", () => {
          this.selectedNotePath = file.path;
          void this.render();
        });
      });
    }
  }

  private renderMindmapControls(
    container: HTMLElement,
    projects: MindmapProjectOption[],
    nodeOptions: MindmapAnchorOption[],
    recentNodeOptions: MindmapAnchorOption[],
    selectedNode?: MindmapAnchorOption
  ): void {
    const project = projects.find((item) => item.id === this.selectedMindmapProjectId);
    const pillRow = container.createDiv({ cls: "pm-target-pill-row" });

    const projectPill = pillRow.createEl("button", {
      cls: "pm-target-pill",
      attr: { type: "button", title: "选择所属项目" }
    });
    const projIcon = projectPill.createSpan({ cls: "pm-target-pill-icon" });
    setIcon(projIcon, "folder");
    projectPill.createSpan({ cls: "pm-target-pill-text", text: project?.label ?? "选择项目…" });
    projectPill.addEventListener("click", () => {
      new EntitySuggestModal<MindmapProjectOption>(this.app, {
        items: projects,
        placeholder: "选择目标项目…",
        emptyStateText: "暂无含任务的项目",
        getItemText: (item) => item.label,
        getItemNote: (item) => item.note,
        onChoose: (item) => {
          this.selectedMindmapProjectId = item.id;
          this.selectedTaskId = "";
          this.selectedCommentId = "";
          void this.render();
        }
      }).open();
    });

    const nodePill = pillRow.createEl("button", {
      cls: "pm-target-pill",
      attr: { type: "button", title: "选择任务或评语节点" }
    });
    nodePill.disabled = nodeOptions.length === 0;
    const nodeIcon = nodePill.createSpan({ cls: "pm-target-pill-icon" });
    setIcon(nodeIcon, "git-commit-horizontal");
    nodePill.createSpan({
      cls: "pm-target-pill-text",
      text: selectedNode
        ? `${selectedNode.taskTitle}${selectedNode.kind === "comment" ? ` / ${selectedNode.pathLabel}` : ""}`
        : "暂无可用节点"
    });
    if (nodeOptions.length > 0) {
      nodePill.addEventListener("click", () => {
        new EntitySuggestModal<MindmapAnchorOption>(this.app, {
          items: nodeOptions,
          placeholder: "选择任务或评语节点…",
          emptyStateText: "当前项目下暂无节点",
          getItemGroup: (item) => item.taskTitle,
          getItemText: (item) => item.label,
          getItemNote: (item) => item.note,
          onChoose: (item) => {
            this.selectMindmapNode(item);
            void this.render();
          }
        }).open();
      });
    }

    const modeTabs = container.createDiv({ cls: "pm-segmented-control is-compact is-full" });
    (
      [
        ["child", "每行新建子评语"],
        ["inside", "追加至节点正文"]
      ] as const
    ).forEach(([value, label]) => {
      const btn = modeTabs.createEl("button", {
        text: label,
        cls: `pm-segmented-item ${this.mindmapInsertMode === value ? "is-active" : ""}`,
        attr: { type: "button" }
      });
      btn.addEventListener("click", () => {
        this.mindmapInsertMode = value;
        void this.render();
      });
    });

    if (recentNodeOptions.length > 0) {
      const chips = container.createDiv({ cls: "pm-chip-list" });
      recentNodeOptions.forEach((option) => {
        const isCurrent = selectedNode?.taskId === option.taskId && selectedNode?.commentId === option.commentId;
        const chip = chips.createEl("button", {
          text: option.kind === "task" ? option.taskTitle : `${option.taskTitle} · ${truncateText(option.note, 10)}`,
          cls: `pm-chip ${isCurrent ? "is-active" : ""}`,
          attr: { type: "button", title: `${option.taskTitle} · ${option.note}` }
        });
        chip.addEventListener("click", () => {
          this.selectedMindmapProjectId = option.projectId;
          this.selectMindmapNode(option);
          void this.render();
        });
      });
    }
  }

  private renderQuickTaskSyntaxDrawer(container: HTMLElement): void {
    const drawer = container.createEl("details", { cls: "pm-syntax-drawer" });
    const summary = drawer.createEl("summary", { cls: "pm-syntax-drawer-summary" });
    summary.createSpan({ text: "语法速查 ▾（支持迁移 JSON / - [x] 完成 / + 任务：计划）" });

    const list = drawer.createEl("ul", { cls: "pm-syntax-drawer-list" });
    [
      "数据迁移：直接粘贴“导出全部数据”复制的 JSON 即可完整恢复项目与任务。",
      "计划创建：+ 任务：标题 @YYYY-MM-DD 09:00-10:00 !high status:doing repeat:daily count:5",
      "组合容器：+ 组合：阶段名 @YYYY-MM-DD 09:00-11:00，下接两空格缩进 + 子任务：…",
      "今日勾选：仅粘贴 - [x] 今日已有任务标题，自动完成当天实例。"
    ].forEach((text) => list.createEl("li", { text }));
  }

  private updateQuickTaskPreview(container: HTMLElement, rawText: string): void {
    container.empty();
    if (!rawText.trim()) {
      container.addClass("is-hidden");
      return;
    }
    container.removeClass("is-hidden");

    const preview = this.plugin.store.previewFormattedTasks(rawText, {
      defaultDate: toDateKey(now())
    });

    const summaryBar = container.createDiv({ cls: "pm-preview-summary-bar" });
    if (preview.sourceFormat === "data-migration" && preview.dataMigration) {
      summaryBar.createSpan({ text: `✓ 已识别数据迁移 JSON · 项目 ${preview.dataMigration.projects} · 任务 ${preview.dataMigration.tasks}` });
    } else {
      const formatText = preview.sourceFormat === "markdown-minimal" ? "今日完成清单" : "计划任务";
      summaryBar.createSpan({
        text: `✓ 已识别 ${preview.summary.total} 项${formatText}${
          preview.summary.createCount > 0 ? `（新增 ${preview.summary.createCount}）` : ""
        }${preview.summary.overwriteCount > 0 ? `（覆盖 ${preview.summary.overwriteCount}）` : ""}`
      });
    }

    if (preview.tasks.length > 0) {
      const rows = container.createDiv({ cls: "pm-preview-compact-list" });
      preview.tasks.slice(0, 5).forEach((task) => {
        const row = rows.createDiv({ cls: "pm-preview-compact-row" });
        row.createSpan({ cls: "pm-preview-compact-title", text: task.input.title });
        row.createSpan({
          cls: "pm-preview-compact-meta pm-tabular",
          text: `${task.input.date} · ${importActionText(task.action)}`
        });
      });
      if (preview.tasks.length > 5) {
        rows.createDiv({ cls: "pm-muted", text: `…另有 ${preview.tasks.length - 5} 项` });
      }
    }

    if (preview.issues.length > 0) {
      const issueList = container.createEl("ul", { cls: "pm-import-issues" });
      preview.issues.slice(0, 4).forEach((issue) => {
        issueList.createEl("li", { text: `第 ${issue.line} 行：${issue.message}${issue.blocking ? "（阻止提交）" : ""}` });
      });
    }
  }

  private footerHintForTarget(): string {
    if (this.target === "daily-note") {
      return this.config.dailyNoteHeader.enabled ? "自动附带时间标题" : "直接追加正文";
    }
    if (this.target === "task-note") {
      return this.config.noteAppendHeader.enabled ? "自动附带追加标题" : "直接追加正文";
    }
    if (this.target === "quick-task") {
      return "自动识别 JSON 与 Markdown";
    }
    return this.mindmapInsertMode === "inside" ? "并入节点描述" : "按行生成评语节点";
  }

  private ensureDialogSelections(
    tasks: Task[],
    allFiles: TFile[],
    recentFiles: TFile[],
    projects: MindmapProjectOption[]
  ): void {
    if ((!this.selectedTaskId || !tasks.some((task) => task.id === this.selectedTaskId)) && tasks.length > 0) {
      this.selectedTaskId = tasks[0].id;
      this.selectedCommentId = "";
    }
    const noteFiles = recentFiles.length > 0 ? recentFiles : allFiles;
    if ((!this.selectedNotePath || !allFiles.some((file) => file.path === this.selectedNotePath)) && noteFiles.length > 0) {
      this.selectedNotePath = noteFiles[0].path;
    }
    if ((!this.selectedMindmapProjectId || !projects.some((project) => project.id === this.selectedMindmapProjectId)) && tasks.length > 0) {
      const selectedTask = tasks.find((task) => task.id === this.selectedTaskId);
      this.selectedMindmapProjectId = selectedTask ? mindmapProjectKey(selectedTask) : projects[0]?.id ?? "";
    }
  }

  private projectNameForTask(task: Task): string {
    return task.projectId ? this.plugin.store.getProject(task.projectId)?.name ?? "未归属项目" : "未归属项目";
  }

  private placeholderForTarget(): string {
    const today = toDateKey(now());
    if (this.target === "quick-task") {
      return [
        "#项目：本周计划",
        `+ 任务：重点推进任务 @${today} 09:00-10:00 !high status:doing`,
        `+ 组合：阶段模块 @${today} 14:00-15:00`,
        `  + 子任务：拆分步骤一 @${today} 14:00-14:30 status:todo`,
        "",
        "也可直接粘贴数据迁移 JSON 或 - [x] 今日已完成任务标题"
      ].join("\n");
    }
    if (this.target === "mindmap") {
      return this.mindmapInsertMode === "inside"
        ? "输入补充说明，提交后将追加到所选节点正文…"
        : "每行会创建一个评语子节点，例如：\n核心逻辑已梳理完成\n边界条件需补充单测";
    }
    if (this.target === "task-note") {
      return "输入要追加到目标笔记的 Markdown 内容…";
    }
    return "随手记录想法、进展或今日日记…";
  }

  private async submit(content: string, tasks: Task[]): Promise<void> {
    const trimmed = content.trim();
    if (!trimmed) {
      throw new Error("内容不能为空");
    }
    if (this.target === "daily-note") {
      await this.appendDailyNote(trimmed);
      return;
    }
    if (this.target === "quick-task") {
      await this.plugin.store.importFormattedTasks(trimmed, {
        defaultDate: toDateKey(now()),
        source: {
          id: crypto.randomUUID(),
          type: "dialog",
          syncMode: "import-only",
          lastSyncedAt: new Date().toISOString()
        },
        historySummary: "从快速记录导入任务"
      });
      this.plugin.settings = this.plugin.store.getConfig();
      return;
    }
    if (this.target === "task-note") {
      await this.appendMarkdownNote(this.selectedNotePath, trimmed, this.config.noteAppendHeader);
      return;
    }
    const selected = this.plugin.store.getTask(this.selectedTaskId) ?? tasks.find((task) => task.id === this.selectedTaskId);
    if (!selected) {
      throw new Error("请先选择导图节点");
    }
    if (this.mindmapInsertMode === "inside") {
      await this.appendToMindmapNode(selected, trimmed);
      this.recordRecentMindmapTarget(selected.id, this.selectedCommentId || null);
      return;
    }
    const lines = trimmed
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean);
    for (const line of lines) {
      await this.plugin.store.addTaskMindmapComment(selected.id, line.replace(/^-\s*/, ""), this.selectedCommentId || null);
    }
    this.recordRecentMindmapTarget(selected.id, this.selectedCommentId || null);
  }

  private ensureMindmapNodeSelection(options: MindmapAnchorOption[]): MindmapAnchorOption | undefined {
    const selected =
      options.find((option) => option.taskId === this.selectedTaskId && option.commentId === (this.selectedCommentId || null)) ??
      options[0];
    if (!selected) {
      this.selectedTaskId = "";
      this.selectedCommentId = "";
      return undefined;
    }
    this.selectMindmapNode(selected);
    return selected;
  }

  private selectMindmapNode(option: MindmapAnchorOption): void {
    this.selectedTaskId = option.taskId;
    this.selectedCommentId = option.commentId ?? "";
  }

  private resolveRecentMindmapTargets(allNodeOptions: MindmapAnchorOption[]): MindmapAnchorOption[] {
    const lookup = new Map(allNodeOptions.map((option) => [`${option.taskId}::${option.commentId ?? ""}`, option]));
    QuickDialogView.recentMindmapTargets = QuickDialogView.recentMindmapTargets.filter((item) =>
      lookup.has(`${item.taskId}::${item.commentId ?? ""}`)
    );
    return QuickDialogView.recentMindmapTargets
      .map((item) => lookup.get(`${item.taskId}::${item.commentId ?? ""}`))
      .filter((item): item is MindmapAnchorOption => Boolean(item))
      .slice(0, 6);
  }

  private recordRecentMindmapTarget(taskId: string, commentId: string | null): void {
    const key = `${taskId}::${commentId ?? ""}`;
    QuickDialogView.recentMindmapTargets = [
      { taskId, commentId },
      ...QuickDialogView.recentMindmapTargets.filter((item) => `${item.taskId}::${item.commentId ?? ""}` !== key)
    ].slice(0, 6);
  }

  private async appendToMindmapNode(task: Task, content: string): Promise<void> {
    const latestTask = this.plugin.store.getTask(task.id);
    if (!latestTask) {
      throw new Error("目标任务不存在");
    }
    if (this.selectedCommentId) {
      const comment = latestTask.mindmapComments.find((item) => item.id === this.selectedCommentId);
      if (!comment) {
        throw new Error("评语节点不存在");
      }
      await this.plugin.store.updateTaskMindmapComment(latestTask.id, comment.id, {
        content: joinParagraphs(comment.content, content)
      });
      return;
    }
    await this.plugin.store.updateTask(latestTask.id, {
      description: joinParagraphs(latestTask.description ?? "", content)
    });
  }

  private resolveDailyNotePath(): string {
    const cfg = this.config;
    const fileName = formatDateTimePattern(now(), cfg.dailyNoteDateFormat || "YYYY-MM-DD");
    return cfg.dailyNoteMode === "single-file"
      ? normalizePath(cfg.dailyNoteSingleFilePath || "日记/快速记录.md")
      : normalizePath(`${cfg.dailyNoteFolder || "日记"}/${fileName}.md`);
  }

  private async appendDailyNote(content: string): Promise<void> {
    await this.appendMarkdownNote(this.resolveDailyNotePath(), content, this.config.dailyNoteHeader);
  }

  private async appendMarkdownNote(path: string, content: string, headerConfig: AppendHeaderConfig): Promise<void> {
    const filePath = normalizePath(path.trim());
    if (!filePath || filePath.endsWith("/")) {
      throw new Error("请选择有效的 Markdown 文件");
    }
    await this.ensureParentFolder(filePath);
    const existing = await this.app.vault.adapter.read(filePath).catch(() => "");
    const header = buildAppendHeader(headerConfig, now());
    const blocks = [existing.trimEnd(), header, content].filter((part) => part.trim().length > 0);
    const next = `${blocks.join("\n\n")}\n`;
    const file = this.app.vault.getAbstractFileByPath(filePath);
    if (file instanceof TFile) {
      await this.app.vault.modify(file, next);
    } else {
      await this.app.vault.adapter.write(filePath, next);
    }
    await this.plugin.store.recordDialogWrite(filePath, `快速记录写入 ${filePath}`);
  }

  private async ensureParentFolder(filePath: string): Promise<void> {
    const parts = filePath.split("/");
    parts.pop();
    const folder = normalizePath(parts.join("/"));
    if (folder) {
      await this.ensureFolder(folder);
    }
  }

  private getAllMarkdownFiles(): TFile[] {
    return this.app.vault.getMarkdownFiles().sort((left, right) => {
      const basenameCompare = left.basename.localeCompare(right.basename, "zh-Hans-CN");
      if (basenameCompare !== 0) {
        return basenameCompare;
      }
      return left.path.localeCompare(right.path, "zh-Hans-CN");
    });
  }

  private getRecentNoteFiles(allFiles: TFile[], limit: number): TFile[] {
    const byPath = new Map(allFiles.map((file) => [file.path, file]));
    const operated = this.plugin.store
      .getRecentDialogFilePaths(limit)
      .map((path) => byPath.get(path))
      .filter((file): file is TFile => Boolean(file));
    if (operated.length >= limit) {
      return operated.slice(0, limit);
    }
    const used = new Set(operated.map((file) => file.path));
    const fallback = [...allFiles]
      .sort((left, right) => right.stat.mtime - left.stat.mtime)
      .filter((file) => !used.has(file.path))
      .slice(0, Math.max(0, limit - operated.length));
    return [...operated, ...fallback];
  }

  private async ensureFolder(path: string): Promise<void> {
    const normalized = normalizePath(path);
    const parts = normalized.split("/").filter(Boolean);
    let cursor = "";
    for (const part of parts) {
      cursor = cursor ? `${cursor}/${part}` : part;
      const folder = this.app.vault.getAbstractFileByPath(cursor);
      if (folder instanceof TFolder) {
        continue;
      }
      const stat = await this.app.vault.adapter.stat(cursor);
      if (stat?.type === "folder") {
        continue;
      }
      await this.app.vault.createFolder(cursor);
    }
  }
}

type ToolbarAction = "bold" | "italic" | "heading" | "list" | "todo" | "quote" | "code";
type QuickTaskShortcut = {
  label: string;
  hint: string;
  snippet: string;
};

function buildAppendHeader(config: AppendHeaderConfig, date: Date): string {
  if (!config.enabled) {
    return "";
  }
  const headingLevel = Math.min(6, Math.max(1, Math.floor(config.headingLevel || 2)));
  const dateText = formatDateTimePattern(date, config.dateFormat || "YYYY-MM-DD");
  const timeText = config.includeTime ? formatDateTimePattern(date, config.timeFormat || "HH:mm:ss") : "";
  const stamp = [dateText, timeText].filter(Boolean).join(config.separator ?? " ");
  const text = `${config.prefix ?? ""}${stamp}${config.suffix ?? ""}`.trim();
  return text ? `${"#".repeat(headingLevel)} ${text}` : "";
}

function sortTasksForMindmapSelection(tasks: Task[], getProjectName: (task: Task) => string): Task[] {
  return [...tasks].sort((left, right) => {
    const projectCompare = getProjectName(left).localeCompare(getProjectName(right), "zh-Hans-CN");
    if (projectCompare !== 0) {
      return projectCompare;
    }
    const titleCompare = left.title.localeCompare(right.title, "zh-Hans-CN");
    if (titleCompare !== 0) {
      return titleCompare;
    }
    return left.date.localeCompare(right.date);
  });
}

function buildMindmapProjectOptions(tasks: Task[], getProjectName: (task: Task) => string): MindmapProjectOption[] {
  const projects = new Map<string, MindmapProjectOption>();
  tasks.forEach((task) => {
    const key = mindmapProjectKey(task);
    if (projects.has(key)) {
      return;
    }
    projects.set(key, {
      id: key,
      label: getProjectName(task),
      note: key === UNASSIGNED_PROJECT_KEY ? "未归属项目的独立任务" : "展示该项目下的任务与评语节点"
    });
  });
  return [...projects.values()].sort((left, right) => {
    if (left.id === UNASSIGNED_PROJECT_KEY) {
      return 1;
    }
    if (right.id === UNASSIGNED_PROJECT_KEY) {
      return -1;
    }
    return left.label.localeCompare(right.label, "zh-Hans-CN");
  });
}

function buildMindmapAnchorOptions(tasks: Task[]): MindmapAnchorOption[] {
  if (tasks.length === 0) {
    return [];
  }

  const taskById = new Map(tasks.map((task) => [task.id, task]));
  const taskChildrenByParent = new Map<string | null, Task[]>();
  tasks.forEach((task) => {
    const parentId = task.viewState.mindmap.parentTaskId ?? null;
    const key = parentId && taskById.has(parentId) ? parentId : null;
    taskChildrenByParent.set(key, [...(taskChildrenByParent.get(key) ?? []), task]);
  });
  taskChildrenByParent.forEach((items) =>
    items.sort((a, b) => a.viewState.mindmap.childOrder - b.viewState.mindmap.childOrder || compareTaskTitles(a, b))
  );

  const options: MindmapAnchorOption[] = [];
  const visitComments = (task: Task, parentCommentId: string | null, depth: number): void => {
    const comments = task.mindmapComments
      .filter((comment) => (comment.parentCommentId ?? null) === parentCommentId)
      .sort((left, right) => left.childOrder - right.childOrder);
    comments.forEach((comment) => {
      const prefix = depth > 0 ? "· ".repeat(depth) : "";
      options.push({
        taskId: task.id,
        commentId: comment.id,
        projectId: mindmapProjectKey(task),
        label: `${prefix}评语 · ${truncateText(comment.content, 20)}`,
        note: comment.content,
        taskTitle: task.title,
        pathLabel: `评语 · ${truncateText(comment.content, 20)}`,
        kind: "comment"
      });
      visitComments(task, comment.id, depth + 1);
    });
  };

  const visitTasks = (parentTaskId: string | null, depth: number): void => {
    (taskChildrenByParent.get(parentTaskId) ?? []).forEach((task) => {
      const prefix = depth > 0 ? "· ".repeat(depth) : "";
      options.push({
        taskId: task.id,
        commentId: null,
        projectId: mindmapProjectKey(task),
        label: `${prefix}${task.title}`,
        note: `${task.date} · ${task.kind === "composite" ? "组合容器" : statusLabel(task.status)} · ${formatTaskRecurrenceSummary(task.recurrence, task.recurrenceCount, task.recurrenceUntil, true)}`,
        taskTitle: task.title,
        pathLabel: task.title,
        kind: "task"
      });
      visitComments(task, null, depth + 1);
      visitTasks(task.id, depth + 1);
    });
  };
  visitTasks(null, 0);
  return options;
}

function buildQuickTaskShortcuts(): QuickTaskShortcut[] {
  const today = toDateKey(now());
  return [
    {
      label: "+ 单次任务",
      hint: "插入普通单次任务模板",
      snippet: `+ 任务：任务名称 @${today} 09:00-09:30 status:doing`
    },
    {
      label: "+ 每日冲刺",
      hint: "插入每日重复冲刺任务模板",
      snippet: `+ 任务：每日冲刺学习 @${today} 19:00-19:35 repeat:daily count:30 status:doing`
    },
    {
      label: "+ 阶段容器",
      hint: "插入阶段容器与两个子任务",
      snippet: `+ 组合：阶段模块 @${today} 10:00-11:00\n  + 子任务：步骤一 @${today} 10:00-10:30 status:todo\n  + 子任务：步骤二 @${today} 10:30-11:00 status:todo`
    },
    {
      label: "#项目",
      hint: "插入项目声明头",
      snippet: "#项目：项目名称"
    }
  ];
}

function insertQuickTaskSnippet(textarea: HTMLTextAreaElement, snippet: string): void {
  const value = textarea.value.trimEnd();
  const next = value ? `${value}\n${snippet}` : snippet;
  textarea.value = next;
  textarea.dispatchEvent(new Event("input"));
  textarea.focus();
  textarea.selectionStart = textarea.selectionEnd = textarea.value.length;
}

function applyEditorFormat(textarea: HTMLTextAreaElement, action: ToolbarAction): void {
  const start = textarea.selectionStart;
  const end = textarea.selectionEnd;
  const selected = textarea.value.slice(start, end);
  let next = selected;
  if (action === "bold") {
    next = `**${selected || "加粗文本"}**`;
  } else if (action === "italic") {
    next = `*${selected || "斜体文本"}*`;
  } else if (action === "heading") {
    next = `## ${selected || "标题"}`;
  } else if (action === "list") {
    next = prefixEachLine(selected || "列表项", "- ");
  } else if (action === "todo") {
    next = prefixEachLine(selected || "待办事项", "- [ ] ");
  } else if (action === "quote") {
    next = prefixEachLine(selected || "引用内容", "> ");
  } else if (action === "code") {
    next = selected.includes("\n") ? `\`\`\`\n${selected || "代码"}\n\`\`\`` : `\`${selected || "代码"}\``;
  }
  textarea.setRangeText(next, start, end, "end");
  textarea.dispatchEvent(new Event("input"));
  textarea.focus();
}

function prefixEachLine(value: string, prefix: string): string {
  return value
    .split(/\r?\n/)
    .map((line) => `${prefix}${line}`)
    .join("\n");
}

function joinParagraphs(current: string, addition: string): string {
  const trimmedCurrent = current.trim();
  const trimmedAddition = addition.trim();
  if (!trimmedCurrent) {
    return trimmedAddition;
  }
  return `${trimmedCurrent}\n${trimmedAddition}`;
}

const UNASSIGNED_PROJECT_KEY = "__pm-unassigned-project__";

function mindmapProjectKey(task: Task): string {
  return task.projectId ?? UNASSIGNED_PROJECT_KEY;
}

function compareTaskTitles(left: Task, right: Task): number {
  const titleCompare = left.title.localeCompare(right.title, "zh-Hans-CN");
  if (titleCompare !== 0) {
    return titleCompare;
  }
  return left.date.localeCompare(right.date);
}

function importActionText(action: "create" | "overwrite" | "complete-today" | "complete-series"): string {
  if (action === "complete-series") {
    return "结束系列";
  }
  if (action === "complete-today") {
    return "完成今日";
  }
  if (action === "overwrite") {
    return "覆盖";
  }
  return "新增";
}

function truncateText(value: string, maxLength: number): string {
  return value.length > maxLength ? `${value.slice(0, Math.max(1, maxLength - 1))}…` : value;
}
