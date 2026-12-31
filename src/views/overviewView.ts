import { Menu, Notice, WorkspaceLeaf, setIcon } from "obsidian";
import { BulkImportModal } from "../components/bulkImportModal";
import { ProjectModal } from "../components/projectModal";
import { TaskModal } from "../components/taskModal";
import { TextEntryModal } from "../components/textEntryModal";
import type ProjectManagementPlugin from "../main";
import {
  ProgressPage,
  Project,
  ProjectStatus,
  Task,
  TaskInput,
  TaskMindmapComment,
  TaskOccurrence,
  TaskStatus
} from "../types";
import { copyTextToClipboard } from "../utils/clipboard";
import { addDays, formatMinutesToTime, now, parseDateKey, parseTimeToMinutes, toDateKey } from "../utils/date";
import { applyPmThemeMode, resolveObsidianAccentHex } from "../utils/themeMode";
import { SINGLE_TASK_RECURRENCE_COUNT } from "../domain/taskRules";
import { BaseProjectView } from "./base";
import { renderActivityTabContent } from "./overview/activityPanel";
import { renderMiniWeekRingsStrip } from "./overview/daylightDashboard";
import { buildProjectTaskHierarchy, compareSeriesTasks, getCurrentTimeMinutes } from "./overview/overviewHelpers";
import { ProjectGanttController } from "./overview/projectGantt";
import { ProjectMindmapController } from "./overview/projectMindmap";
import { renderProjectBoardView, renderProjectTableView } from "./overview/projectTableAndBoard";

export const OVERVIEW_VIEW_TYPE = "project-management-overview-view";

const PROJECT_STATUS_TEXT: Record<ProjectStatus, string> = {
  active: "进行中",
  paused: "已暂停",
  completed: "已完成",
  archived: "已归档"
};

export class OverviewView extends BaseProjectView {
  private activePrimaryTab: "activity" | "projects" = "activity";
  private activeProjectView: "table" | "board" | "gantt" | "mindmap" = "table";
  private selectedProjectId: string | null = null;
  private weekAnchor: Date = now();
  private selectedDateKey: string = toDateKey(now());
  private heatmapExpanded = false;
  private collapsedContainerIds = new Set<string>();
  private projectTablePage = 1;
  private readonly projectTablePageSize = 8;
  private readonly ganttController = new ProjectGanttController();
  private readonly mindmapController = new ProjectMindmapController();

  constructor(leaf: WorkspaceLeaf, plugin: ProjectManagementPlugin) {
    super(leaf, plugin);
  }

  getViewType(): string {
    return OVERVIEW_VIEW_TYPE;
  }

  getDisplayText(): string {
    return this.config.overviewTab1Name || "任务总览";
  }

  getIcon(): string {
    return "layout-dashboard";
  }

  async onClose(): Promise<void> {
    this.mindmapController.destroy();
  }

  async render(): Promise<void> {
    this.mindmapController.destroy();

    const container = this.containerEl.children[1] as HTMLElement;
    container.empty();
    container.addClass("pm-view", "pm-overview-view");

    const snapshot = this.plugin.store.getSnapshot();
    const cfg = snapshot.config;
    applyPmThemeMode(container, cfg);

    if (!this.selectedProjectId && snapshot.progressPages.length > 0) {
      this.selectedProjectId = snapshot.progressPages[0].projectId;
    }
    if (this.selectedProjectId && !snapshot.projects.some((project) => project.id === this.selectedProjectId)) {
      this.selectedProjectId = snapshot.progressPages[0]?.projectId ?? null;
    }

    const isActivity = this.activePrimaryTab === "activity";
    const todayKey = toDateKey(now());

    // Unified Crisp Daylight Top Bar
    const topbar = container.createDiv({ cls: "pm-topbar" });
    const titleBlock = topbar.createDiv({ cls: "pm-topbar-title" });
    const titleIcon = titleBlock.createSpan({ cls: "pm-btn-icon" });
    setIcon(titleIcon, isActivity ? "calendar-range" : "folder-kanban");
    titleBlock.createEl("h1", {
      cls: "pm-tabular",
      text: `${todayKey} / ${isActivity ? cfg.overviewTab1Name || "任务总览" : cfg.overviewTab2Name || "项目进度"}`
    });

    const topbarRight = topbar.createDiv({ cls: "pm-topbar-actions" });
    const primaryTabs = topbarRight.createDiv({ cls: "pm-segmented-control pm-primary-switcher" });
    this.createPrimaryTab(primaryTabs, cfg.overviewTab1Name || "任务总览", "activity");
    this.createPrimaryTab(primaryTabs, cfg.overviewTab2Name || "项目进度", "projects");

    if (isActivity) {
      const addTaskBtn = topbarRight.createEl("button", {
        text: "+ 新建任务",
        cls: "pm-button pm-button-primary pm-compact-button",
        attr: { type: "button" }
      });
      addTaskBtn.addEventListener("click", () => {
        this.openCreateTaskModal("新建任务", snapshot.projects, {
          title: "",
          description: "",
          date: this.selectedDateKey,
          status: "doing",
          tags: [],
          recurrence: "daily",
          recurrenceCount: SINGLE_TASK_RECURRENCE_COUNT,
          completed: false,
          ...this.plugin.store.getSuggestedTaskWindow(this.selectedDateKey)
        });
      });
    } else {
      const exportAllBtn = topbarRight.createEl("button", {
        text: "导出全部数据",
        cls: "pm-button pm-button-ghost pm-compact-button",
        attr: { type: "button", title: "复制完整数据迁移 JSON 到剪贴板" }
      });
      exportAllBtn.addEventListener("click", async () => {
        await copyTextToClipboard(this.plugin.store.exportAllRecordsAsDataMigrationJson());
        new Notice("已复制完整数据迁移 JSON");
      });

      const createProjectBtn = topbarRight.createEl("button", {
        text: "+ 新增项目",
        cls: "pm-button pm-button-primary pm-compact-button",
        attr: { type: "button" }
      });
      createProjectBtn.addEventListener("click", () => this.openCreateProjectModal());
    }

    if (isActivity) {
      renderActivityTabContent(container, snapshot.occurrences, snapshot.projects, snapshot.tasks, {
        app: this.app,
        uiThemeMode: cfg.uiThemeMode,
        weekAnchor: this.weekAnchor,
        selectedDateKey: this.selectedDateKey,
        heatmapExpanded: this.heatmapExpanded,
        showCompletedTasks: cfg.showCompletedTasks,
        flattenSingleChildContainers: cfg.flattenSingleChildContainers ?? true,
        desktopTimelineOpen: this.plugin.isDesktopTimelineOpen(),
        desktopTimelineClickThrough: this.plugin.isDesktopTimelineClickThrough(),
        getProject: (projectId) => this.plugin.store.getProject(projectId),
        getTask: (taskId) => this.plugin.store.getTask(taskId),
        getSuggestedTaskWindow: (date) => this.plugin.store.getSuggestedTaskWindow(date),
        onSelectDate: (dateKey) => {
          this.selectedDateKey = dateKey;
          void this.render();
        },
        onShiftWeek: (delta) => {
          if (delta === "today") {
            const current = now();
            this.weekAnchor = current;
            this.selectedDateKey = toDateKey(current);
          } else {
            this.weekAnchor = addDays(this.weekAnchor, delta);
            this.selectedDateKey = toDateKey(addDays(parseDateKey(this.selectedDateKey), delta));
          }
          void this.render();
        },
        onToggleHeatmap: () => {
          this.heatmapExpanded = !this.heatmapExpanded;
          void this.render();
        },
        onToggleShowCompleted: async () => {
          await this.plugin.updateSettings({ showCompletedTasks: !this.config.showCompletedTasks });
        },
        onPostponeOverdueTasks: (overdueList) => this.postponeOverdueTasksToday(overdueList),
        onOpenDesktopTimeline: async () => {
          await this.plugin.openDesktopTimeline();
        },
        onCloseDesktopTimeline: async () => {
          await this.plugin.closeDesktopTimeline();
        },
        onUnlockDesktopTimelineClickThrough: () => {
          this.plugin.toggleDesktopTimelineClickThrough(false);
        },
        onToggleOccurrenceCompletion: async (taskId, date, completed) => {
          await this.plugin.store.updateTaskOccurrenceCompletion(taskId, date, completed);
        },
        onOpenCreateTask: (title, projects, initial) => this.openCreateTaskModal(title, projects, initial),
        onOpenEditSeries: (task) => this.openEditTaskModal(task),
        onOpenEditOccurrence: (occ) => this.openEditOccurrenceModal(occ)
      });
    } else {
      this.renderProjectsWorkspace(
        container,
        snapshot.progressPages,
        snapshot.projects,
        snapshot.tasks,
        snapshot.occurrences,
        cfg.showCompletedTasks
      );
    }
  }

  private async postponeOverdueTasksToday(overdueList: TaskOccurrence[]): Promise<void> {
    if (overdueList.length === 0) {
      return;
    }
    const slot = Math.max(5, this.config.timeSlotMinutes || 15);
    let cursor = Math.ceil((getCurrentTimeMinutes() + 5) / slot) * slot;
    let movedCount = 0;

    for (const occ of overdueList) {
      const s = parseTimeToMinutes(occ.startTime);
      const e = parseTimeToMinutes(occ.endTime);
      const duration = s !== null && e !== null && e > s ? e - s : this.config.defaultTaskDurationMinutes || 30;
      if (cursor + duration > 23 * 60 + 55) {
        break;
      }
      const nextStart = formatMinutesToTime(cursor);
      const nextEnd = formatMinutesToTime(cursor + duration);
      await this.plugin.store.updateTaskOccurrenceDetails(occ.taskId, occ.date, {
        title: occ.title,
        description: occ.description,
        startTime: nextStart,
        endTime: nextEnd
      });
      cursor = Math.ceil((cursor + duration + 5) / slot) * slot;
      movedCount += 1;
    }

    new Notice(movedCount > 0 ? `已将 ${movedCount} 项逾期任务顺延至今日后续时段` : "今日剩余时段不足，请手动调整日期");
  }

  private createPrimaryTab(container: HTMLElement, label: string, key: "activity" | "projects"): void {
    const button = container.createEl("button", {
      text: label,
      cls: `pm-segmented-item ${this.activePrimaryTab === key ? "is-active" : ""}`,
      attr: { type: "button" }
    });
    button.addEventListener("click", () => {
      if (this.activePrimaryTab === key) {
        return;
      }
      this.activePrimaryTab = key;
      void this.render();
    });
  }

  private renderProjectsWorkspace(
    container: HTMLElement,
    pages: ProgressPage[],
    projects: Project[],
    allTasks: Task[],
    allOccurrences: TaskOccurrence[],
    showCompletedTasks: boolean
  ): void {
    if (pages.length === 0 || projects.length === 0) {
      const empty = container.createDiv({ cls: "pm-empty-card" });
      empty.createEl("strong", { text: "还没有创建任何项目" });
      empty.createDiv({ cls: "pm-muted", text: "创建第一个项目后即可使用树形表格、四泳道看板、阶段甘特图与思维导图。" });
      const btn = empty.createEl("button", { text: "+ 创建项目", cls: "pm-button pm-button-primary" });
      btn.addEventListener("click", () => this.openCreateProjectModal());
      return;
    }

    // 1. Pill-Style Project Switcher Bar
    const tabBarWrap = container.createDiv({ cls: "pm-project-tabs-bar" });
    const tabs = tabBarWrap.createDiv({ cls: "pm-project-tabs" });
    pages.forEach((page, idx) => {
      const proj = projects.find((item) => item.id === page.projectId);
      const count = allTasks.filter((task) => task.projectId === page.projectId && task.kind === "simple").length;
      const isSelected = this.selectedProjectId === page.projectId;
      const tab = tabs.createEl("button", {
        cls: `pm-project-tab ${isSelected ? "is-active" : ""}`,
        attr: { type: "button", title: "点击切换项目，右键可排序或编辑项目" }
      });
      const dot = tab.createSpan({ cls: "pm-project-dot" });
      if (proj?.color) {
        dot.style.backgroundColor = proj.color;
      }
      tab.createSpan({ cls: "pm-project-tab-name", text: page.name });
      tab.createSpan({ cls: "pm-project-tab-count pm-tabular", text: String(count) });

      tab.addEventListener("click", () => {
        if (this.selectedProjectId === page.projectId) {
          return;
        }
        this.selectedProjectId = page.projectId;
        this.projectTablePage = 1;
        this.mindmapController.resetForProjectSwitch();
        void this.render();
      });

      tab.addEventListener("contextmenu", (event) => {
        this.openProjectTabMenu(event, page, proj, idx, pages.length);
      });
    });

    const project = projects.find((item) => item.id === this.selectedProjectId);
    if (!project) {
      container.createDiv({ cls: "pm-empty-card", text: "所选项目不存在。" });
      return;
    }

    const pageIndex = pages.findIndex((item) => item.projectId === project.id);
    const currentPage = pages[pageIndex];
    const projectTasks = allTasks.filter((task) => task.projectId === project.id).sort(compareSeriesTasks);
    const projectOccurrences = allOccurrences.filter((occ) => occ.projectId === project.id);
    const hierarchy = buildProjectTaskHierarchy(projectTasks);
    const executableTasks = projectTasks.filter((task) => task.kind === "simple");
    const containerTasks = projectTasks.filter((task) => task.kind === "composite");
    const execSummary = this.plugin.store.getProjectExecutionSummary(project.id);

    const workspace = container.createDiv({ cls: "pm-project-workspace" });

    // 2. Top-Striped Project Summary Card (with 7 Mon-Sun Mini Rings + Subview Switcher)
    const slimHeader = workspace.createDiv({ cls: "pm-project-slim-header" });
    const slimLeft = slimHeader.createDiv({ cls: "pm-project-slim-left" });

    const titleGroup = slimLeft.createDiv({ cls: "pm-project-title-group" });
    const swatch = titleGroup.createSpan({ cls: "pm-project-swatch" });
    if (project.color) {
      swatch.style.backgroundColor = project.color;
    }
    titleGroup.createEl("h2", {
      text: project.name,
      attr: project.description?.trim() ? { title: project.description.trim() } : {}
    });
    titleGroup.createSpan({
      cls: `pm-badge pm-badge-project-${project.status}`,
      text: PROJECT_STATUS_TEXT[project.status] ?? "进行中"
    });

    const manageProjectBtn = titleGroup.createEl("button", {
      cls: "pm-icon-button",
      attr: { type: "button", "aria-label": "管理项目", title: "编辑项目或调整标签顺序" }
    });
    setIcon(manageProjectBtn, "settings-2");
    manageProjectBtn.addEventListener("click", (event) => {
      if (currentPage) {
        this.openProjectTabMenu(event, currentPage, project, pageIndex, pages.length);
      } else {
        this.openEditProjectModal(project);
      }
    });

    const inlineProgress = slimLeft.createDiv({ cls: "pm-project-inline-progress" });
    inlineProgress.createDiv({ cls: "pm-project-inline-bar" }).createDiv({
      cls: "pm-project-inline-fill",
      attr: { style: `width: ${execSummary.progress}%` }
    });
    inlineProgress.createSpan({
      cls: "pm-project-inline-stats pm-tabular",
      text: `${execSummary.progress}% (已完成 ${execSummary.completedSteps} / ${execSummary.totalSteps} 次)`
    });

    renderMiniWeekRingsStrip(slimLeft, this.weekAnchor, projectOccurrences);

    const slimRight = slimHeader.createDiv({ cls: "pm-project-slim-right" });
    const viewTabs = slimRight.createDiv({ cls: "pm-segmented-control" });
    (
      [
        ["table", "表格"],
        ["board", "看板"],
        ["gantt", "甘特图"],
        ["mindmap", "思维导图"]
      ] as const
    ).forEach(([key, label]) => {
      const button = viewTabs.createEl("button", {
        text: label,
        cls: `pm-segmented-item ${this.activeProjectView === key ? "is-active" : ""}`,
        attr: { type: "button" }
      });
      button.addEventListener("click", () => {
        if (this.activeProjectView === key) {
          return;
        }
        this.activeProjectView = key;
        this.projectTablePage = 1;
        if (key === "mindmap") {
          this.mindmapController.requestAutoFit();
        }
        void this.render();
      });
    });

    if (this.activeProjectView === "table") {
      const filterBtn = slimRight.createEl("button", {
        text: showCompletedTasks ? "显示已完成" : "已隐藏已完成",
        cls: `pm-button pm-compact-button pm-filter-toggle ${showCompletedTasks ? "is-active" : ""}`,
        attr: { type: "button", title: "与设置页“显示已完成任务”双向同步" }
      });
      filterBtn.addEventListener("click", async () => {
        await this.plugin.updateSettings({ showCompletedTasks: !this.config.showCompletedTasks });
      });
    }

    slimRight
      .createEl("button", { text: "批量导入", cls: "pm-button pm-compact-button" })
      .addEventListener("click", () => {
        new BulkImportModal(this.app, {
          title: `批量导入至「${project.name}」`,
          store: this.plugin.store,
          projectId: project.id,
          defaultDate: toDateKey(now()),
          allowedFormats: ["markdown-planned"]
        }).open();
      });

    const exportMdBtn = slimRight.createEl("button", {
      cls: "pm-icon-button",
      attr: { type: "button", title: "复制当前项目 Markdown", "aria-label": "导出项目 Markdown" }
    });
    setIcon(exportMdBtn, "download");
    exportMdBtn.addEventListener("click", async () => {
      try {
        const text = this.plugin.store.exportProjectAsFormattedText(project.id);
        if (!text.trim()) {
          new Notice("当前项目暂无任务可导出");
          return;
        }
        await copyTextToClipboard(text);
        new Notice(`已复制「${project.name}」项目 Markdown`);
      } catch (error) {
        new Notice(error instanceof Error ? error.message : "导出失败");
      }
    });

    slimRight
      .createEl("button", { text: "+ 新增任务", cls: "pm-button pm-button-primary pm-compact-button" })
      .addEventListener("click", () => {
        const today = toDateKey(now());
        this.openCreateTaskModal("新增项目任务", projects, {
          title: "",
          description: "",
          projectId: project.id,
          status: "todo",
          tags: [],
          date: today,
          recurrence: "daily",
          recurrenceCount: SINGLE_TASK_RECURRENCE_COUNT,
          completed: false,
          ...this.plugin.store.getSuggestedTaskWindow(today)
        });
      });

    if (projectTasks.length === 0 && this.activeProjectView !== "mindmap") {
      const empty = workspace.createDiv({ cls: "pm-empty-card" });
      empty.createEl("strong", { text: "该项目下还没有任务" });
      empty.createDiv({ cls: "pm-muted", text: "点击右上角“+ 新增任务”或“批量导入”开始规划。" });
      return;
    }

    if (this.activeProjectView === "table") {
      this.projectTablePage = renderProjectTableView(workspace, {
        tasks: hierarchy.topLevelTasks,
        childrenByParent: hierarchy.childrenByParent,
        collapsedContainerIds: this.collapsedContainerIds,
        showCompletedTasks,
        page: this.projectTablePage,
        pageSize: this.projectTablePageSize,
        onPageChange: (nextPage) => {
          this.projectTablePage = nextPage;
          void this.render();
        },
        onToggleContainerCollapse: (taskId) => {
          if (this.collapsedContainerIds.has(taskId)) {
            this.collapsedContainerIds.delete(taskId);
          } else {
            this.collapsedContainerIds.add(taskId);
          }
          void this.render();
        },
        onToggleSimpleTaskDone: async (task, done) => {
          await this.moveTaskToStatus(task, done ? "done" : "doing");
        },
        onToggleShowCompleted: async () => {
          await this.plugin.updateSettings({ showCompletedTasks: !this.config.showCompletedTasks });
        },
        onOpenTaskEditor: (task) => this.openEditTaskModal(task),
        onOpenTaskMenu: (event, task) => this.openSeriesTaskMenu(event, task)
      });
    } else if (this.activeProjectView === "board") {
      const containerTitleById = new Map(containerTasks.map((item) => [item.id, item.title]));
      renderProjectBoardView(workspace, {
        project,
        tasks: executableTasks,
        containerTitleById,
        projects,
        getSuggestedTaskWindow: (date) => this.plugin.store.getSuggestedTaskWindow(date),
        onMoveTaskToStatus: (task, status) => this.moveTaskToStatus(task, status),
        onOpenCreateTask: (title, projList, initial) => this.openCreateTaskModal(title, projList, initial),
        onOpenTaskEditor: (task) => this.openEditTaskModal(task),
        onOpenTaskMenu: (event, task) => this.openSeriesTaskMenu(event, task)
      });
    } else if (this.activeProjectView === "gantt") {
      this.ganttController.render(workspace, project, containerTasks, hierarchy.childrenByParent, {
        onRequestRerender: () => void this.render(),
        onPatchTaskGantt: async (task, patch) => {
          await this.plugin.store.patchTask(task.id, {
            viewState: { gantt: { ...task.viewState.gantt, ...patch } }
          });
        },
        onOpenTaskEditor: (task) => this.openEditTaskModal(task),
        onOpenTaskMenu: (event, task) => this.openSeriesTaskMenu(event, task),
        onCreateCompositeTask: () => {
          const today = toDateKey(now());
          this.openCreateTaskModal("新增阶段容器", projects, {
            title: "",
            description: "",
            projectId: project.id,
            kind: "composite",
            status: "todo",
            tags: [],
            date: today,
            recurrence: "daily",
            recurrenceCount: SINGLE_TASK_RECURRENCE_COUNT,
            completed: false,
            ...this.plugin.store.getSuggestedTaskWindow(today)
          });
        }
      });
    } else {
      this.mindmapController.render(workspace, project, projectTasks, {
        projects,
        projectProgressPercent: execSummary.progress,
        getSuggestedTaskWindow: (date) => this.plugin.store.getSuggestedTaskWindow(date),
        getLatestTask: (taskId) => this.plugin.store.getTask(taskId),
        onRequestRerender: () => void this.render(),
        onOpenCreateTask: (title, projList, initial) => this.openCreateTaskModal(title, projList, initial),
        onOpenCreateChildTask: (parent) => this.openCreateChildTaskModal(parent),
        onOpenEditTask: (task) => this.openEditTaskModal(task),
        onConvertTaskToComposite: async (taskId) => {
          await this.plugin.store.updateTask(taskId, { kind: "composite" });
        },
        onPatchTaskViewState: async (taskId, viewState) => {
          await this.plugin.store.patchTask(taskId, { viewState });
        },
        onAddComment: (taskId, parentCommentId) => this.addMindmapComment(taskId, parentCommentId),
        onEditComment: (comment) => this.editMindmapComment(comment),
        onDeleteComment: (comment) => this.deleteMindmapComment(comment),
        onUpdateCommentPositionOrParent: async (taskId, commentId, patch) => {
          await this.plugin.store.updateTaskMindmapComment(taskId, commentId, patch);
        }
      });
    }
  }

  private openProjectTabMenu(
    event: MouseEvent,
    page: ProgressPage,
    project: Project | undefined,
    index: number,
    total: number
  ): void {
    event.preventDefault();
    event.stopPropagation();
    const menu = new Menu();
    if (project) {
      menu.addItem((item) =>
        item
          .setTitle("编辑项目属性")
          .setIcon("square-pen")
          .onClick(() => this.openEditProjectModal(project))
      );
    }
    if (index > 0) {
      menu.addItem((item) =>
        item
          .setTitle("向前移动标签")
          .setIcon("arrow-left")
          .onClick(async () => {
            await this.plugin.store.reorderProgressPage(page.projectId, -1);
          })
      );
    }
    if (index < total - 1) {
      menu.addItem((item) =>
        item
          .setTitle("向后移动标签")
          .setIcon("arrow-right")
          .onClick(async () => {
            await this.plugin.store.reorderProgressPage(page.projectId, 1);
          })
      );
    }
    if (project) {
      menu.addSeparator();
      menu.addItem((item) =>
        item
          .setTitle("删除项目")
          .setIcon("trash-2")
          .onClick(async () => {
            if (!window.confirm(`确定删除项目「${project.name}」及其全部任务吗？`)) {
              return;
            }
            await this.plugin.store.deleteProject(project.id);
          })
      );
    }
    menu.showAtMouseEvent(event);
  }

  private openCreateProjectModal(): void {
    new ProjectModal(this.app, {
      title: "新增项目",
      uiThemeMode: this.config.uiThemeMode,
      initial: {
        name: "",
        description: "",
        color: resolveObsidianAccentHex("#3b82f6"),
        status: "active"
      },
      onSubmit: async (input) => {
        const project = await this.plugin.store.createProject(input);
        this.selectedProjectId = project.id;
        this.projectTablePage = 1;
        this.mindmapController.resetForProjectSwitch();
      }
    }).open();
  }

  private openEditProjectModal(project: Project): void {
    new ProjectModal(this.app, {
      title: "编辑项目",
      uiThemeMode: this.config.uiThemeMode,
      initial: project,
      onSubmit: async (input) => {
        await this.plugin.store.updateProject(project.id, input);
      },
      onDelete: async () => {
        await this.plugin.store.deleteProject(project.id);
      }
    }).open();
  }

  private openSeriesTaskMenu(event: MouseEvent, task: Task): void {
    event.preventDefault();
    event.stopPropagation();
    const menu = new Menu();
    menu.addItem((item) =>
      item.setTitle("编辑任务").setIcon("square-pen").onClick(() => {
        this.openEditTaskModal(task);
      })
    );
    if (task.kind === "composite") {
      menu.addItem((item) =>
        item.setTitle("添加子任务").setIcon("list-plus").onClick(() => {
          this.openCreateChildTaskModal(task);
        })
      );
    } else {
      menu.addSeparator();
      (
        [
          ["todo", "状态设为：待办"],
          ["doing", "状态设为：进行中"],
          ["blocked", "状态设为：阻塞"],
          ["done", "状态设为：已完成"]
        ] as Array<[TaskStatus, string]>
      ).forEach(([status, label]) => {
        if (task.status === status) {
          return;
        }
        menu.addItem((item) =>
          item.setTitle(label).setIcon("arrow-right-left").onClick(async () => {
            await this.moveTaskToStatus(task, status);
          })
        );
      });
    }
    menu.addSeparator();
    menu.addItem((item) =>
      item.setTitle("删除").setIcon("trash-2").onClick(async () => {
        await this.plugin.store.deleteTask(task.id, "series");
      })
    );
    menu.showAtMouseEvent(event);
  }

  private async moveTaskToStatus(task: Task, status: TaskStatus): Promise<void> {
    await this.plugin.store.patchTask(task.id, {
      status,
      viewState: {
        board: {
          columnId: status,
          order: Date.now()
        }
      }
    });
  }

  private async addMindmapComment(taskId: string, parentCommentId?: string): Promise<void> {
    new TextEntryModal(this.app, {
      title: "新增评语",
      uiThemeMode: this.config.uiThemeMode,
      description: "创建挂载在当前节点下的导图评语节点。",
      placeholder: "输入评语内容…",
      onSubmit: async (value) => {
        await this.plugin.store.addTaskMindmapComment(taskId, value, parentCommentId ?? null);
      }
    }).open();
  }

  private async editMindmapComment(comment: TaskMindmapComment): Promise<void> {
    new TextEntryModal(this.app, {
      title: "编辑评语",
      uiThemeMode: this.config.uiThemeMode,
      initialValue: comment.content,
      placeholder: "输入新的评语内容…",
      onSubmit: async (value) => {
        await this.plugin.store.updateTaskMindmapComment(comment.taskId, comment.id, { content: value });
      }
    }).open();
  }

  private async deleteMindmapComment(comment: TaskMindmapComment): Promise<void> {
    if (!window.confirm("确定删除该评语及其子评语分支？")) {
      return;
    }
    await this.plugin.store.deleteTaskMindmapComment(comment.taskId, comment.id);
  }

  private openCreateTaskModal(title: string, projects: Project[], initial: TaskInput): void {
    new TaskModal(this.app, {
      title,
      uiThemeMode: this.config.uiThemeMode,
      projects,
      compositeParents: this.plugin.store.getCompositeTasks(),
      initial,
      onSubmit: async (input) => {
        await this.plugin.store.createTask(input);
      }
    }).open();
  }

  private openEditTaskModal(task: Task): void {
    new TaskModal(this.app, {
      title: "编辑任务",
      uiThemeMode: this.config.uiThemeMode,
      projects: this.plugin.store.getProjects(),
      compositeParents: this.plugin.store.getCompositeTasks(),
      childTasks: this.plugin.store.getChildTasks(task.id),
      existingTask: task,
      initial: {
        title: task.title,
        description: task.description,
        projectId: task.projectId,
        status: task.status,
        priority: task.priority,
        tags: task.tags,
        date: task.date,
        startTime: task.startTime,
        endTime: task.endTime,
        recurrence: task.recurrence,
        recurrenceCount: task.recurrenceCount ?? null,
        recurrenceUntil: task.recurrenceUntil ?? null,
        consumeRequiresCompletion: task.consumeRequiresCompletion,
        kind: task.kind,
        subtasks: [],
        viewState: task.viewState
      },
      onSubmit: async (input) => {
        await this.plugin.store.updateTask(task.id, input, "series");
      },
      onDelete: async (scope) => {
        await this.plugin.store.deleteTask(task.id, scope);
      },
      onCompleteSeries: async () => {
        await this.plugin.store.completeTaskSeries(task.id);
      },
      onOpenChildTask: (childTask) => {
        this.openEditTaskModal(childTask);
      },
      onCreateChildTask: (parent) => {
        this.openCreateChildTaskModal(parent);
      },
      allowSingleDelete: false
    }).open();
  }

  private openCreateChildTaskModal(parent: Task): void {
    this.openCreateTaskModal("新增子任务", this.plugin.store.getProjects(), {
      title: "",
      description: "",
      projectId: parent.projectId,
      status: "todo",
      tags: [],
      date: parent.date,
      startTime: parent.startTime,
      endTime: parent.endTime,
      recurrence: "daily",
      recurrenceCount: SINGLE_TASK_RECURRENCE_COUNT,
      kind: "simple",
      completed: false,
      viewState: {
        mindmap: {
          parentTaskId: parent.id,
          childOrder: Date.now(),
          expanded: true
        }
      }
    });
  }

  private openEditOccurrenceModal(task: TaskOccurrence): void {
    const seriesTask = this.plugin.store.getTask(task.taskId);
    if (!seriesTask) {
      return;
    }
    new TaskModal(this.app, {
      title: "编辑任务实例",
      uiThemeMode: this.config.uiThemeMode,
      projects: this.plugin.store.getProjects(),
      compositeParents: this.plugin.store.getCompositeTasks(),
      existingTask: seriesTask,
      occurrenceContext: task,
      initial: {
        title: task.title,
        description: task.description,
        projectId: seriesTask.projectId,
        status: seriesTask.status,
        priority: seriesTask.priority,
        tags: seriesTask.tags,
        date: task.date,
        startTime: task.startTime,
        endTime: task.endTime,
        recurrence: seriesTask.recurrence,
        recurrenceCount: seriesTask.recurrenceCount ?? null,
        recurrenceUntil: seriesTask.recurrenceUntil ?? null,
        consumeRequiresCompletion: seriesTask.consumeRequiresCompletion,
        kind: seriesTask.kind,
        subtasks: [],
        viewState: seriesTask.viewState,
        completed: task.completed
      },
      onSubmit: async (input, scope) => {
        if (scope === "occurrence") {
          await this.plugin.store.updateTaskOccurrenceDetails(seriesTask.id, task.date, {
            title: input.title,
            description: input.description,
            startTime: input.startTime,
            endTime: input.endTime
          });
          return;
        }
        await this.plugin.store.updateTask(seriesTask.id, input, "series");
      },
      onDelete: async (scope) => {
        if (scope === "single") {
          await this.plugin.store.deleteTaskOccurrence(seriesTask.id, task.date);
          return;
        }
        await this.plugin.store.deleteTask(seriesTask.id, "series");
      },
      onCompleteSeries: async () => {
        await this.plugin.store.completeTaskSeries(seriesTask.id, task.date);
      },
      onOpenSeriesEditor: () => {
        this.openEditTaskModal(seriesTask);
      },
      allowSingleDelete: true
    }).open();
  }
}
