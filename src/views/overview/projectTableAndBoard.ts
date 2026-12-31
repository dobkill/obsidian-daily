import { Notice, setIcon } from "obsidian";
import { Project, Task, TaskInput, TaskStatus } from "../../types";
import { now, toDateKey } from "../../utils/date";
import { resolvePastelTone, shortCategoryLabel } from "../../utils/themeMode";
import { SINGLE_TASK_RECURRENCE_COUNT } from "../../domain/taskRules";
import {
  appendBadge,
  compareSeriesTasks,
  completionSummaryWithChildren,
  isTaskSeriesCompletedWithChildren,
  priorityLabel,
  recurrenceSummary,
  resolveTaskEffectivePriority,
  resolveTaskEffectiveStatus,
  seriesProgressWithChildren,
  statusLabel,
  taskEffectiveDateRange
} from "./overviewHelpers";

export type ProjectTableOptions = {
  tasks: Task[];
  childrenByParent: Map<string, Task[]>;
  collapsedContainerIds: Set<string>;
  showCompletedTasks: boolean;
  page: number;
  pageSize: number;
  onPageChange: (nextPage: number) => void;
  onToggleContainerCollapse: (taskId: string) => void;
  onToggleSimpleTaskDone: (task: Task, done: boolean) => Promise<void>;
  onToggleShowCompleted: () => Promise<void>;
  onOpenTaskEditor: (task: Task) => void;
  onOpenTaskMenu: (event: MouseEvent, task: Task) => void;
};

export type ProjectBoardOptions = {
  project: Project;
  tasks: Task[];
  containerTitleById: Map<string, string>;
  projects: Project[];
  getSuggestedTaskWindow: (date: string) => { startTime: string; endTime: string };
  onMoveTaskToStatus: (task: Task, status: TaskStatus) => Promise<void>;
  onOpenCreateTask: (title: string, projects: Project[], initial: TaskInput) => void;
  onOpenTaskEditor: (task: Task) => void;
  onOpenTaskMenu: (event: MouseEvent, task: Task) => void;
};

export function renderProjectTableView(container: HTMLElement, opts: ProjectTableOptions): number {
  const completedCount = opts.tasks.filter((task) =>
    isTaskSeriesCompletedWithChildren(task, opts.childrenByParent.get(task.id) ?? [])
  ).length;

  const visibleTasks = opts.showCompletedTasks
    ? opts.tasks
    : opts.tasks.filter((task) => !isTaskSeriesCompletedWithChildren(task, opts.childrenByParent.get(task.id) ?? []));

  if (visibleTasks.length === 0) {
    const empty = container.createDiv({ cls: "pm-empty-card" });
    empty.createEl("strong", { text: completedCount > 0 ? "当前任务已全部完成" : "暂无任务" });
    if (completedCount > 0 && !opts.showCompletedTasks) {
      empty.createDiv({ cls: "pm-muted", text: `已根据筛选设置隐藏 ${completedCount} 项已完成任务。` });
      const showBtn = empty.createEl("button", { text: "显示已完成任务", cls: "pm-button pm-compact-button" });
      showBtn.addEventListener("click", () => void opts.onToggleShowCompleted());
    }
    return 1;
  }

  const totalPages = Math.max(1, Math.ceil(visibleTasks.length / opts.pageSize));
  const currentPage = Math.min(Math.max(1, opts.page), totalPages);
  const pageTasks = visibleTasks.slice((currentPage - 1) * opts.pageSize, currentPage * opts.pageSize);

  const card = container.createDiv({ cls: "pm-table-card" });
  const scrollWrap = card.createDiv({ cls: "pm-table-scroll" });
  const table = scrollWrap.createEl("table", { cls: "pm-table" });
  const head = table.createEl("thead");
  const headRow = head.createEl("tr");
  ["任务名称", "状态", "分类 / 优先级", "冲刺周期", "排期时段", "累计进度", "备注", ""].forEach((label) =>
    headRow.createEl("th", { text: label })
  );

  const bodyEl = table.createEl("tbody");
  pageTasks.forEach((task, groupIdx) => {
    const childTasks = opts.childrenByParent.get(task.id) ?? [];
    const visibleChildren = opts.showCompletedTasks
      ? childTasks
      : childTasks.filter((child) => !isTaskSeriesCompletedWithChildren(child, []));

    if (task.kind === "composite") {
      const isCollapsed = opts.collapsedContainerIds.has(task.id);
      const tone = resolvePastelTone(task.title, groupIdx);
      renderCompositeGroupRow(bodyEl, task, childTasks, isCollapsed, tone, opts);
      if (!isCollapsed) {
        visibleChildren.forEach((child) => renderSimpleTreeRow(bodyEl, child, true, task.title, opts));
      }
    } else {
      renderSimpleTreeRow(bodyEl, task, false, task.tags[0] ?? "", opts);
    }
  });

  const footer = card.createDiv({ cls: "pm-table-footer" });
  const countText =
    !opts.showCompletedTasks && completedCount > 0
      ? `显示 ${visibleTasks.length} 项顶层任务（已隐藏 ${completedCount} 项已完成）`
      : `共 ${visibleTasks.length} 项顶层任务`;
  footer.createDiv({ cls: "pm-muted", text: countText });

  if (totalPages > 1) {
    const pager = footer.createDiv({ cls: "pm-pager" });
    const prev = pager.createEl("button", { text: "上一页", cls: "pm-button pm-compact-button" });
    prev.disabled = currentPage <= 1;
    prev.addEventListener("click", () => opts.onPageChange(currentPage - 1));
    pager.createSpan({ cls: "pm-pager-indicator pm-tabular", text: `${currentPage} / ${totalPages}` });
    const next = pager.createEl("button", { text: "下一页", cls: "pm-button pm-compact-button" });
    next.disabled = currentPage >= totalPages;
    next.addEventListener("click", () => opts.onPageChange(currentPage + 1));
  }

  return currentPage;
}

function renderCompositeGroupRow(
  bodyEl: HTMLElement,
  task: Task,
  childTasks: Task[],
  isCollapsed: boolean,
  tone: string,
  opts: ProjectTableOptions
): void {
  const isCompleted = isTaskSeriesCompletedWithChildren(task, childTasks);
  const effectiveStatus = resolveTaskEffectiveStatus(task, childTasks);
  const effectivePriority = resolveTaskEffectivePriority(task, childTasks);
  const range = taskEffectiveDateRange(task, childTasks);
  const progressPct = Math.round(seriesProgressWithChildren(task, childTasks) * 100);
  const compSummary = completionSummaryWithChildren(task, childTasks);

  const row = bodyEl.createEl("tr", {
    cls: `pm-table-group-row ${isCompleted ? "is-complete" : ""}`.trim()
  });

  const titleCell = row.createEl("td", { cls: "pm-table-title-cell" });
  const titleRow = titleCell.createDiv({ cls: "pm-table-title-row" });
  const toggleBtn = titleRow.createEl("button", {
    cls: "pm-tree-toggle-btn",
    attr: {
      type: "button",
      title: isCollapsed ? "展开子任务" : "折叠子任务",
      "aria-label": isCollapsed ? "展开子任务" : "折叠子任务"
    }
  });
  setIcon(toggleBtn, isCollapsed ? "chevron-right" : "chevron-down");
  toggleBtn.addEventListener("click", () => opts.onToggleContainerCollapse(task.id));

  titleRow.createSpan({ cls: `pm-table-group-dot is-${tone}` });
  const titleLink = titleRow.createEl("button", {
    cls: "pm-table-title-link",
    text: task.title,
    attr: { type: "button" }
  });
  titleLink.addEventListener("click", () => opts.onOpenTaskEditor(task));
  titleRow.createSpan({
    cls: `pm-pastel-pill is-${tone}`,
    text: `阶段容器 · ${childTasks.length} 项子任务`
  });

  const statusCell = row.createEl("td");
  appendBadge(statusCell, statusLabel(effectiveStatus), `status-${effectiveStatus}`);

  const priorityCell = row.createEl("td");
  if (effectivePriority) {
    priorityCell.createSpan({
      cls: `pm-pastel-pill is-${effectivePriority === "urgent" || effectivePriority === "high" ? "rose" : "amber"}`,
      text: priorityLabel(effectivePriority)
    });
  } else {
    priorityCell.createSpan({ cls: "pm-text-faint", text: "—" });
  }

  row.createEl("td").createSpan({ cls: "pm-muted", text: `${childTasks.length} 个子任务` });

  const scheduleCell = row.createEl("td", { cls: "pm-table-schedule-cell pm-tabular" });
  scheduleCell.setText(
    childTasks.length === 0
      ? "—"
      : range.startDate !== range.endDate
        ? `${range.startDate.slice(5)} ~ ${range.endDate.slice(5)}`
        : range.startDate.slice(5)
  );

  const completionCell = row.createEl("td", { cls: "pm-table-progress-cell" });
  const progInline = completionCell.createDiv({ cls: "pm-table-progress-inline" });
  progInline.createDiv({ cls: "pm-progress-track is-sm" }).createDiv({
    cls: `pm-progress-fill is-${effectiveStatus}`,
    attr: { style: `width: ${progressPct}%` }
  });
  progInline.createSpan({ cls: "pm-progress-text pm-tabular", text: `${compSummary} (${progressPct}%)` });

  row.createEl("td").createDiv({ cls: "pm-table-desc", text: task.description?.trim() || "—" });

  const actionCell = row.createEl("td", { cls: "pm-table-action-cell" });
  const menuBtn = actionCell.createEl("button", {
    cls: "pm-icon-button",
    attr: { type: "button", "aria-label": "更多操作" }
  });
  setIcon(menuBtn, "ellipsis");
  menuBtn.addEventListener("click", (event) => opts.onOpenTaskMenu(event, task));
}

function renderSimpleTreeRow(
  bodyEl: HTMLElement,
  task: Task,
  isIndentedChild: boolean,
  categoryHint: string,
  opts: ProjectTableOptions
): void {
  const isCompleted = isTaskSeriesCompletedWithChildren(task, []);
  const range = taskEffectiveDateRange(task, []);
  const progressPct = Math.round(seriesProgressWithChildren(task, []) * 100);
  const recText = recurrenceSummary(task.recurrence, task.recurrenceCount, task.recurrenceUntil, true);
  const compSummary = completionSummaryWithChildren(task, []);

  const row = bodyEl.createEl("tr", {
    cls: `${isIndentedChild ? "pm-table-child-row" : ""} ${isCompleted ? "is-complete" : ""}`.trim()
  });

  const titleCell = row.createEl("td", { cls: "pm-table-title-cell" });
  const titleRow = titleCell.createDiv({ cls: "pm-table-title-row" });
  if (isIndentedChild) {
    titleRow.createSpan({ cls: "pm-table-child-indent" });
  }
  const check = titleRow.createEl("input", { type: "checkbox", cls: "pm-square-check" });
  check.checked = isCompleted || task.status === "done";
  check.addEventListener("change", async () => {
    try {
      await opts.onToggleSimpleTaskDone(task, check.checked);
    } catch (error) {
      check.checked = !check.checked;
      new Notice(error instanceof Error ? error.message : "状态更新失败");
    }
  });

  const titleLink = titleRow.createEl("button", {
    cls: "pm-table-title-link",
    text: task.title,
    attr: { type: "button" }
  });
  titleLink.addEventListener("click", () => opts.onOpenTaskEditor(task));

  const statusCell = row.createEl("td");
  appendBadge(statusCell, statusLabel(task.status), `status-${task.status}`);

  const catCell = row.createEl("td");
  const tagBase = shortCategoryLabel(task.tags[0] || categoryHint);
  const prioText = task.priority ? priorityLabel(task.priority) : "";
  const combinedLabel = [tagBase, prioText].filter(Boolean).join(" · ");
  if (combinedLabel) {
    const tone = resolvePastelTone(categoryHint || task.title);
    catCell.createSpan({ cls: `pm-pastel-pill is-${tone}`, text: combinedLabel });
  } else {
    catCell.createSpan({ cls: "pm-text-faint", text: "—" });
  }

  const recCell = row.createEl("td");
  recCell.createSpan({
    cls: "pm-tabular",
    text: recText === "单次任务" ? "单次" : recText
  });

  const scheduleCell = row.createEl("td", { cls: "pm-table-schedule-cell pm-tabular" });
  const timePart = task.startTime && task.endTime ? `${task.startTime}-${task.endTime}` : task.startTime ?? "";
  const datePart =
    range.startDate !== range.endDate ? `${range.startDate.slice(5)}~${range.endDate.slice(5)}` : range.startDate.slice(5);
  scheduleCell.setText(timePart || datePart);

  const completionCell = row.createEl("td", { cls: "pm-table-progress-cell" });
  const progInline = completionCell.createDiv({ cls: "pm-table-progress-inline" });
  progInline.createDiv({ cls: "pm-progress-track is-sm" }).createDiv({
    cls: `pm-progress-fill is-${task.status}`,
    attr: { style: `width: ${progressPct}%` }
  });
  progInline.createSpan({ cls: "pm-progress-text pm-tabular", text: `${compSummary} (${progressPct}%)` });

  row.createEl("td").createDiv({ cls: "pm-table-desc", text: task.description?.trim() || "—" });

  const actionCell = row.createEl("td", { cls: "pm-table-action-cell" });
  const menuBtn = actionCell.createEl("button", {
    cls: "pm-icon-button",
    attr: { type: "button", "aria-label": "更多操作" }
  });
  setIcon(menuBtn, "ellipsis");
  menuBtn.addEventListener("click", (event) => opts.onOpenTaskMenu(event, task));
}

export function renderProjectBoardView(container: HTMLElement, opts: ProjectBoardOptions): void {
  const board = container.createDiv({ cls: "pm-project-board" });
  const columns: Array<[TaskStatus, string, string]> = [
    ["todo", "📋 待办", "+ 添加新任务"],
    ["doing", "☀️ 进行中", "+ 添加新任务"],
    ["blocked", "⚡ 阻塞 / 挂起", "+ 添加新任务"],
    ["done", "✓ 已完成", "+ 添加已完成"]
  ];

  columns.forEach(([status, label, addLabel]) => {
    const items = opts.tasks
      .filter((task) => task.status === status)
      .sort((a, b) => a.viewState.board.order - b.viewState.board.order || compareSeriesTasks(a, b));

    const column = board.createDiv({ cls: `pm-board-column pm-status-${status}` });
    column.dataset.status = status;
    column.addEventListener("dragover", (event) => {
      event.preventDefault();
      column.addClass("is-drop-target");
    });
    column.addEventListener("dragleave", () => column.removeClass("is-drop-target"));
    column.addEventListener("drop", async (event) => {
      event.preventDefault();
      column.removeClass("is-drop-target");
      const taskId = event.dataTransfer?.getData("text/plain");
      const task = opts.tasks.find((item) => item.id === taskId);
      if (!task || task.status === status) {
        return;
      }
      await opts.onMoveTaskToStatus(task, status);
    });

    const columnHeader = column.createDiv({ cls: "pm-board-column-header" });
    const titleGroup = columnHeader.createDiv({ cls: "pm-board-column-title" });
    titleGroup.createEl("h4", { text: `${label} (${items.length})` });

    const openAdd = (): void => {
      const today = toDateKey(now());
      opts.onOpenCreateTask("新增项目任务", opts.projects, {
        title: "",
        description: "",
        projectId: opts.project.id,
        status,
        tags: [],
        date: today,
        recurrence: "daily",
        recurrenceCount: SINGLE_TASK_RECURRENCE_COUNT,
        completed: status === "done",
        viewState: { board: { columnId: status, order: Date.now() } },
        ...opts.getSuggestedTaskWindow(today)
      });
    };

    const addIconBtn = columnHeader.createEl("button", {
      cls: "pm-icon-button",
      attr: { type: "button", "aria-label": `在${label}新建任务`, title: `在${label}新建任务` }
    });
    setIcon(addIconBtn, "plus");
    addIconBtn.addEventListener("click", openAdd);

    const list = column.createDiv({ cls: "pm-board-list" });
    items.forEach((task) => {
      const card = list.createDiv({ cls: `pm-board-card is-${task.status}` });
      card.draggable = true;
      card.addEventListener("dragstart", (event) => {
        event.dataTransfer?.setData("text/plain", task.id);
        card.addClass("is-dragging");
      });
      card.addEventListener("dragend", () => {
        card.removeClass("is-dragging");
        board.querySelectorAll(".pm-board-column").forEach((item) => item.removeClass("is-drop-target"));
      });

      const parentId = task.viewState.mindmap.parentTaskId ?? null;
      const parentTitle = parentId ? opts.containerTitleById.get(parentId) : undefined;

      const top = card.createDiv({ cls: "pm-board-card-top" });
      const titleRow = top.createDiv({ cls: "pm-board-card-title-row" });

      const check = titleRow.createEl("input", { type: "checkbox", cls: "pm-square-check" });
      check.checked = status === "done";
      check.addEventListener("change", async () => {
        await opts.onMoveTaskToStatus(task, check.checked ? "done" : "doing");
      });

      const titleBtn = titleRow.createEl("button", {
        cls: "pm-board-card-title",
        text: task.startTime && status === "doing" ? `${task.title} · ${task.startTime}` : task.title,
        attr: { type: "button" }
      });
      titleBtn.addEventListener("click", () => opts.onOpenTaskEditor(task));

      const menuButton = top.createEl("button", {
        cls: "pm-icon-button",
        attr: { type: "button", "aria-label": "更多操作" }
      });
      setIcon(menuButton, "ellipsis");
      menuButton.addEventListener("click", (event) => opts.onOpenTaskMenu(event, task));

      if (status === "done") {
        return;
      }

      const badges = card.createDiv({ cls: "pm-board-badges" });
      const leftTags = badges.createDiv({ cls: "pm-inline-actions" });

      const catLabel = shortCategoryLabel(parentTitle || task.tags[0] || "");
      if (catLabel) {
        const tone = resolvePastelTone(parentTitle || task.title);
        leftTags.createSpan({ cls: `pm-pastel-pill is-${tone}`, text: catLabel });
      } else if (status === "doing") {
        leftTags.createSpan({ cls: "pm-pastel-pill is-amber", text: "🔥 进行中" });
      }

      if (status === "blocked" && task.description?.trim()) {
        leftTags.createSpan({ cls: "pm-pastel-pill is-amber", text: task.description.trim().slice(0, 12) });
      }

      const compText = completionSummaryWithChildren(task, []);
      badges.createSpan({
        cls: "pm-muted pm-tabular",
        text: status === "todo" ? task.startTime || task.date.slice(5) : compText
      });

      const progressPct = Math.round(seriesProgressWithChildren(task, []) * 100);
      if (status === "doing" || progressPct > 0) {
        const progRow = card.createDiv({ cls: "pm-board-progress-row" });
        progRow.createDiv({ cls: "pm-progress-track is-xs" }).createDiv({
          cls: `pm-progress-fill is-${task.status}`,
          attr: { style: `width: ${progressPct}%` }
        });
        progRow.createSpan({
          cls: "pm-board-progress-label pm-tabular",
          text: `${progressPct}%`
        });
      }
    });

    if (status !== "done") {
      const bottomAdd = column.createEl("button", {
        text: addLabel,
        cls: "pm-button pm-button-ghost pm-board-add-button pm-compact-button",
        attr: { type: "button" }
      });
      bottomAdd.addEventListener("click", openAdd);
    }
  });
}
