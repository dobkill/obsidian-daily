import { Menu, Notice, WorkspaceLeaf, setIcon } from "obsidian";
import { TaskModal } from "../components/taskModal";
import type ProjectManagementPlugin from "../main";
import { Task, TaskOccurrence } from "../types";
import { copyTextToClipboard } from "../utils/clipboard";
import { now, parseTimeToMinutes, toDateKey } from "../utils/date";
import { applyPmThemeMode, resolvePastelTone, shortCategoryLabel } from "../utils/themeMode";
import { BaseProjectView } from "./base";
import {
  SINGLE_TASK_RECURRENCE_COUNT,
  isActionableOccurrence,
  isAttentionOccurrence,
  statusLabel
} from "../domain/taskRules";
import {
  CompositeDisplayOccurrence,
  buildCompositeDisplayOccurrences,
  isSyntheticCompositeOccurrence,
  summarizeOccurrenceDisplay
} from "./compositeDisplay";
import { getCurrentTimeMinutes, isOccurrenceInCurrentWindow } from "./overview/overviewHelpers";

export const TODAY_VIEW_TYPE = "project-management-today-view";

type TodayRowEntry =
  | {
      kind: "flat";
      occurrence: TaskOccurrence;
      categoryLabel: string;
      startMinutes: number | null;
    }
  | {
      kind: "grouped";
      container: TaskOccurrence;
      children: TaskOccurrence[];
      startMinutes: number | null;
    };

export class TodayTasksView extends BaseProjectView {
  constructor(leaf: WorkspaceLeaf, plugin: ProjectManagementPlugin) {
    super(leaf, plugin);
  }

  getViewType(): string {
    return TODAY_VIEW_TYPE;
  }

  getDisplayText(): string {
    return "今日任务";
  }

  getIcon(): string {
    return "check-square";
  }

  async render(): Promise<void> {
    const container = this.containerEl.children[1] as HTMLElement;
    container.empty();
    container.addClass("pm-view", "pm-sidebar-view", "pm-today-view");

    const cfg = this.config;
    applyPmThemeMode(container, cfg);

    const today = toDateKey(now());
    const currentMinute = getCurrentTimeMinutes();
    const tasks = this.plugin.store.getTasksForDate(today);
    const allSeriesTasks = this.plugin.store.getAllTasks();
    const displayTasks = buildCompositeDisplayOccurrences(tasks, allSeriesTasks);
    const projects = this.plugin.store.getProjects();

    const todayExecTasks = tasks.filter((task) => task.kind === "simple");
    const totalCount = todayExecTasks.length;
    const completedCount = todayExecTasks.filter((t) => t.completed || t.status === "done").length;
    const progress = totalCount === 0 ? 0 : Math.round((completedCount / totalCount) * 100);
    const rawIncomplete = tasks.filter(isActionableOccurrence);

    // 1. Crisp Daylight Sidebar Header
    const header = container.createDiv({ cls: "pm-sidebar-header" });
    const titleGroup = header.createDiv({ cls: "pm-sidebar-title-group" });
    const calIcon = titleGroup.createSpan({ cls: "pm-btn-icon" });
    setIcon(calIcon, "calendar-check-2");
    titleGroup.createEl("h2", { cls: "pm-tabular", text: `今日任务 · ${today.slice(5)}` });

    // 2. Mint Progress Ring Summary Card with Micro Action Icons
    const summaryCard = container.createDiv({ cls: "pm-today-summary" });
    const summaryLeft = summaryCard.createDiv({ cls: "pm-today-summary-left" });
    renderMintProgressRing(summaryLeft, progress);

    const summaryCopy = summaryLeft.createDiv({ cls: "pm-today-summary-body" });
    summaryCopy.createDiv({ cls: "pm-today-summary-title", text: "今日已完成" });
    summaryCopy.createDiv({ cls: "pm-today-summary-ratio pm-tabular", text: `${completedCount} / ${totalCount} 项` });

    const actions = summaryCard.createDiv({ cls: "pm-inline-actions" });
    const desktopOpen = this.plugin.isDesktopTimelineOpen();
    const desktopClickThrough = this.plugin.isDesktopTimelineClickThrough();
    const pinFloatBtn = actions.createEl("button", {
      cls: `pm-icon-button ${desktopOpen ? "is-active" : ""}`,
      attr: {
        type: "button",
        title: desktopOpen
          ? desktopClickThrough
            ? "解除桌面时间线鼠标穿透"
            : "关闭桌面时间线悬浮窗"
          : "打开桌面今日时间线悬浮窗",
        "aria-label": "桌面今日时间线悬浮窗"
      }
    });
    setIcon(pinFloatBtn, desktopOpen && desktopClickThrough ? "lock-open" : "pin");
    pinFloatBtn.addEventListener("click", async () => {
      if (!desktopOpen) {
        await this.plugin.openDesktopTimeline();
      } else if (desktopClickThrough) {
        this.plugin.toggleDesktopTimelineClickThrough(false);
      } else {
        await this.plugin.closeDesktopTimeline();
      }
    });

    const toggleDoneBtn = actions.createEl("button", {
      cls: `pm-icon-button ${cfg.showCompletedTasks ? "is-active" : ""}`,
      attr: {
        type: "button",
        title: cfg.showCompletedTasks ? "隐藏已完成项" : "显示已完成项",
        "aria-label": "切换已完成显示"
      }
    });
    setIcon(toggleDoneBtn, cfg.showCompletedTasks ? "eye" : "eye-off");
    toggleDoneBtn.addEventListener("click", async () => {
      await this.plugin.updateSettings({ showCompletedTasks: !this.config.showCompletedTasks });
    });

    const exportButton = actions.createEl("button", {
      cls: "pm-icon-button",
      attr: { type: "button", title: "复制今日待办极简清单", "aria-label": "导出今日清单" }
    });
    setIcon(exportButton, "list-todo");
    exportButton.addEventListener("click", async () => this.copyIncompleteTasks(rawIncomplete));

    const addButton = actions.createEl("button", {
      cls: "pm-icon-button",
      attr: { type: "button", title: "新增今日任务", "aria-label": "新增今日任务" }
    });
    setIcon(addButton, "plus");
    addButton.addEventListener("click", () => {
      const suggested = this.plugin.store.getSuggestedTaskWindow(today);
      new TaskModal(this.app, {
        title: "新增今日任务",
        uiThemeMode: cfg.uiThemeMode,
        projects,
        compositeParents: this.plugin.store.getCompositeTasks(),
        initial: {
          title: "",
          description: "",
          date: today,
          status: "doing",
          tags: [],
          recurrence: "daily",
          recurrenceCount: SINGLE_TASK_RECURRENCE_COUNT,
          completed: false,
          ...suggested
        },
        onSubmit: async (input) => {
          await this.plugin.store.createTask(input);
        }
      }).open();
    });

    // 3. Route entries into Morning / Afternoon / Evening / Attention Backlog
    const morning: TodayRowEntry[] = [];
    const afternoon: TodayRowEntry[] = [];
    const evening: TodayRowEntry[] = [];
    const backlog: TodayRowEntry[] = [];
    let hiddenCompletedCount = 0;

    const placeEntry = (entry: TodayRowEntry, isAttentionOnly: boolean): void => {
      if (isAttentionOnly || entry.startMinutes === null) {
        backlog.push(entry);
      } else if (entry.startMinutes < 12 * 60) {
        morning.push(entry);
      } else if (entry.startMinutes < 18 * 60) {
        afternoon.push(entry);
      } else {
        evening.push(entry);
      }
    };

    const flattenMode = cfg.flattenSingleChildContainers ?? true;

    displayTasks.forEach((item) => {
      const occ = item.occurrence;
      const proj = this.plugin.store.getProject(occ.projectId);

      if (occ.kind === "simple") {
        const done = occ.completed || occ.status === "done";
        if (done && !cfg.showCompletedTasks) {
          hiddenCompletedCount += 1;
          return;
        }
        placeEntry(
          {
            kind: "flat",
            occurrence: occ,
            categoryLabel: proj?.name || occ.tags[0] || "",
            startMinutes: parseTimeToMinutes(occ.startTime)
          },
          !done && isAttentionOccurrence(occ)
        );
        return;
      }

      const visibleChildren = item.childOccurrences.filter((c) => {
        const cDone = c.completed || c.status === "done";
        if (cDone && !cfg.showCompletedTasks) {
          hiddenCompletedCount += 1;
          return false;
        }
        return true;
      });

      if (item.childOccurrences.length === 0) {
        backlog.push({
          kind: "grouped",
          container: occ,
          children: [],
          startMinutes: null
        });
        return;
      }

      if (visibleChildren.length === 0) {
        return;
      }

      if (flattenMode || visibleChildren.length === 1) {
        visibleChildren.forEach((child) => {
          const cDone = child.completed || child.status === "done";
          placeEntry(
            {
              kind: "flat",
              occurrence: child,
              categoryLabel: occ.title || proj?.name || "",
              startMinutes: parseTimeToMinutes(child.startTime)
            },
            !cDone && isAttentionOccurrence(child)
          );
        });
      } else {
        const firstMin = parseTimeToMinutes(visibleChildren[0]?.startTime ?? occ.startTime);
        const allAtt = visibleChildren.every((c) => !(c.completed || c.status === "done") && isAttentionOccurrence(c));
        placeEntry(
          {
            kind: "grouped",
            container: occ,
            children: visibleChildren,
            startMinutes: firstMin
          },
          allAtt
        );
      }
    });

    const sortEntries = (arr: TodayRowEntry[]): TodayRowEntry[] =>
      arr.sort((a, b) => (a.startMinutes ?? 9999) - (b.startMinutes ?? 9999));

    sortEntries(morning);
    sortEntries(afternoon);
    sortEntries(evening);

    const sectionsWrap = container.createDiv({ cls: "pm-today-sections" });
    if (morning.length > 0 || (morning.length === 0 && afternoon.length === 0 && evening.length === 0)) {
      this.renderTimeZoneGroup(sectionsWrap, "🌅 上午攻坚", morning, currentMinute, "上午暂无排期");
    }
    if (afternoon.length > 0) {
      this.renderTimeZoneGroup(sectionsWrap, "☀️ 下午专注", afternoon, currentMinute, "下午暂无排期");
    }
    if (evening.length > 0) {
      this.renderTimeZoneGroup(sectionsWrap, "🌙 晚间冲刺", evening, currentMinute, "晚间暂无排期");
    }
    if (backlog.length > 0) {
      this.renderTimeZoneGroup(sectionsWrap, "📌 留意 / 待排期", backlog, currentMinute, "");
    }

    if (!cfg.showCompletedTasks && hiddenCompletedCount > 0) {
      const hiddenHint = sectionsWrap.createDiv({ cls: "pm-today-hidden-done" });
      hiddenHint.createSpan({ cls: "pm-muted", text: `已隐藏已完成任务 ${hiddenCompletedCount} 项` });
      const showBtn = hiddenHint.createEl("button", {
        text: "显示",
        cls: "pm-button pm-button-ghost pm-xs-button",
        attr: { type: "button" }
      });
      showBtn.addEventListener("click", async () => {
        await this.plugin.updateSettings({ showCompletedTasks: true });
      });
    }
  }

  private renderTimeZoneGroup(
    container: HTMLElement,
    title: string,
    entries: TodayRowEntry[],
    currentMinute: number,
    emptyText: string
  ): void {
    const section = container.createDiv({ cls: "pm-today-group" });
    const header = section.createDiv({ cls: "pm-today-group-header" });
    const left = header.createDiv({ cls: "pm-today-group-title" });
    left.createEl("h3", { text: `${title} (${entries.length})` });

    if (entries.length === 0) {
      if (emptyText) {
        section.createDiv({ cls: "pm-today-empty-row", text: emptyText });
      }
      return;
    }

    const list = section.createDiv({ cls: "pm-today-list" });
    entries.forEach((entry) => {
      if (entry.kind === "flat") {
        this.renderFlatTodayRow(list, entry.occurrence, entry.categoryLabel, currentMinute);
      } else {
        this.renderGroupedTodayRow(list, entry.container, entry.children, currentMinute);
      }
    });
  }

  private renderFlatTodayRow(
    list: HTMLElement,
    task: TaskOccurrence,
    categoryLabel: string,
    currentMinute: number
  ): void {
    const isComplete = task.completed || task.status === "done";
    const isCurrent = !isComplete && isOccurrenceInCurrentWindow(task, currentMinute);

    const itemWrap = list.createDiv({ cls: "pm-today-item" });
    const row = itemWrap.createDiv({
      cls: `pm-today-item-row ${isCurrent ? "is-current" : ""}`.trim()
    });

    const checkbox = row.createEl("input", {
      type: "checkbox",
      cls: "pm-square-check"
    });
    checkbox.checked = isComplete;
    checkbox.addEventListener("change", async () => {
      try {
        await this.plugin.store.updateTaskOccurrenceCompletion(task.taskId, task.date, checkbox.checked);
      } catch (error) {
        checkbox.checked = !checkbox.checked;
        new Notice(error instanceof Error ? error.message : "更新失败");
      }
    });

    const titleBtn = row.createEl("button", {
      cls: `pm-today-item-title ${isComplete ? "is-complete" : ""}`,
      text: task.title,
      attr: { type: "button", title: categoryLabel ? `${task.title} · ${categoryLabel}` : task.title }
    });
    titleBtn.addEventListener("click", () => this.openEditor(task));

    const right = row.createDiv({ cls: "pm-today-item-right pm-tabular" });
    if (isCurrent) {
      right.createSpan({ cls: "pm-pastel-pill is-amber", text: "🔥 进行中" });
    } else if (!isComplete && task.status === "blocked") {
      right.createSpan({ cls: "pm-pastel-pill is-amber", text: statusLabel("blocked") });
    } else {
      const cat = shortCategoryLabel(categoryLabel);
      if (cat) {
        const tone = resolvePastelTone(categoryLabel);
        right.createSpan({ cls: `pm-pastel-pill is-${tone}`, text: cat });
      }
    }

    if (task.startTime) {
      right.createSpan({ text: task.startTime });
    }

    const moreButton = right.createEl("button", {
      cls: "pm-icon-button pm-today-item-more",
      attr: { type: "button", "aria-label": "更多操作" }
    });
    setIcon(moreButton, "ellipsis");
    moreButton.addEventListener("click", (event) => this.openTaskMenu(event, task));
  }

  private renderGroupedTodayRow(
    list: HTMLElement,
    containerOcc: TaskOccurrence,
    children: TaskOccurrence[],
    currentMinute: number
  ): void {
    const seriesTask = this.plugin.store.getTask(containerOcc.taskId);
    const progress = summarizeOccurrenceDisplay(containerOcc, children);
    const itemWrap = list.createDiv({ cls: "pm-today-item" });
    const row = itemWrap.createDiv({ cls: "pm-today-item-row" });

    row.createSpan({ cls: `pm-square-mark ${progress.completed ? "is-done" : ""}` });
    const titleBtn = row.createEl("button", {
      cls: `pm-today-item-title ${progress.completed ? "is-complete" : ""}`,
      text: containerOcc.title,
      attr: { type: "button" }
    });
    titleBtn.addEventListener("click", () => {
      if (isSyntheticCompositeOccurrence(containerOcc) && seriesTask) {
        this.openSeriesEditor(seriesTask);
      } else {
        this.openEditor(containerOcc);
      }
    });

    const right = row.createDiv({ cls: "pm-today-item-right pm-tabular" });
    right.createSpan({ text: `${progress.completedSteps}/${progress.totalSteps}` });

    if (children.length > 0) {
      const sublist = itemWrap.createDiv({ cls: "pm-today-sublist" });
      children.forEach((child) => this.renderFlatTodayRow(sublist, child, "", currentMinute));
    }
  }

  private async copyIncompleteTasks(tasks: TaskOccurrence[]): Promise<void> {
    if (tasks.length === 0) {
      new Notice("今天没有未完成任务可导出");
      return;
    }
    const text = this.plugin.store.exportTasksAsMinimalCompletionText(tasks);
    await copyTextToClipboard(text);
    new Notice("已复制今日待办极简清单");
  }

  private openTaskMenu(event: MouseEvent, task: TaskOccurrence): void {
    event.preventDefault();
    event.stopPropagation();
    const menu = new Menu();
    menu.addItem((item) =>
      item.setTitle("编辑任务").setIcon("square-pen").onClick(() => {
        if (isSyntheticCompositeOccurrence(task)) {
          const seriesTask = this.plugin.store.getTask(task.taskId);
          if (seriesTask) {
            this.openSeriesEditor(seriesTask);
          }
          return;
        }
        this.openEditor(task);
      })
    );
    if (isSyntheticCompositeOccurrence(task)) {
      menu.showAtMouseEvent(event);
      return;
    }
    if ((task.recurrenceCount ?? 1) > 1 || task.recurrenceUntil) {
      menu.addItem((item) =>
        item.setTitle("提前结束系列").setIcon("calendar-x").onClick(async () => {
          await this.plugin.store.completeTaskSeries(task.taskId, task.date);
        })
      );
    }
    menu.addSeparator();
    menu.addItem((item) =>
      item.setTitle("删除").setIcon("trash-2").onClick(async () => {
        await this.plugin.store.deleteTaskOccurrence(task.taskId, task.date);
      })
    );
    menu.showAtMouseEvent(event);
  }

  private openEditor(task: TaskOccurrence): void {
    const seriesTask = this.plugin.store.getTask(task.taskId);
    if (!seriesTask) {
      return;
    }
    this.openOccurrenceEditor(seriesTask, task);
  }

  private openSeriesEditor(seriesTask: Task): void {
    new TaskModal(this.app, {
      title: "编辑任务",
      uiThemeMode: this.config.uiThemeMode,
      projects: this.plugin.store.getProjects(),
      compositeParents: this.plugin.store.getCompositeTasks(),
      childTasks: this.plugin.store.getChildTasks(seriesTask.id),
      existingTask: seriesTask,
      initial: {
        title: seriesTask.title,
        description: seriesTask.description,
        projectId: seriesTask.projectId,
        status: seriesTask.status,
        priority: seriesTask.priority,
        tags: seriesTask.tags,
        date: seriesTask.date,
        startTime: seriesTask.startTime,
        endTime: seriesTask.endTime,
        recurrence: seriesTask.recurrence,
        recurrenceCount: seriesTask.recurrenceCount ?? null,
        recurrenceUntil: seriesTask.recurrenceUntil ?? null,
        consumeRequiresCompletion: seriesTask.consumeRequiresCompletion,
        kind: seriesTask.kind,
        subtasks: [],
        viewState: seriesTask.viewState
      },
      onSubmit: async (input) => {
        await this.plugin.store.updateTask(seriesTask.id, input, "series");
      },
      onDelete: async () => {
        await this.plugin.store.deleteTask(seriesTask.id, "series");
      },
      onCompleteSeries: async () => {
        await this.plugin.store.completeTaskSeries(seriesTask.id);
      },
      onOpenChildTask: (childTask) => {
        this.openSeriesEditor(childTask);
      },
      onCreateChildTask: (parent) => {
        this.openCreateChildTaskModal(parent);
      },
      allowSingleDelete: false
    }).open();
  }

  private openCreateChildTaskModal(parent: Task): void {
    new TaskModal(this.app, {
      title: "新增子任务",
      uiThemeMode: this.config.uiThemeMode,
      projects: this.plugin.store.getProjects(),
      compositeParents: this.plugin.store.getCompositeTasks(),
      initial: {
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
      },
      onSubmit: async (input) => {
        await this.plugin.store.createTask(input);
      }
    }).open();
  }

  private openOccurrenceEditor(seriesTask: Task, task: TaskOccurrence): void {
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
        this.openSeriesEditor(seriesTask);
      },
      allowSingleDelete: true
    }).open();
  }
}

function renderMintProgressRing(container: HTMLElement, progress: number): void {
  const clamped = Math.min(100, Math.max(0, progress));
  const ring = container.createDiv({ cls: "pm-progress-ring" });
  const radius = 17;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (clamped / 100) * circumference;

  const svg = ring.createSvg("svg", {
    attr: { viewBox: "0 0 42 42", class: "pm-progress-ring-svg" }
  });
  svg.createSvg("circle", {
    attr: { cx: "21", cy: "21", r: String(radius), class: "pm-progress-ring-track" }
  });
  svg.createSvg("circle", {
    attr: {
      cx: "21",
      cy: "21",
      r: String(radius),
      "stroke-dasharray": circumference.toFixed(2),
      "stroke-dashoffset": offset.toFixed(2),
      class: "pm-progress-ring-arc"
    }
  });
  ring.createDiv({ cls: "pm-progress-ring-inner pm-tabular", text: `${clamped}%` });
}
