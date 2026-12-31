import { setIcon } from "obsidian";
import { Project, Task, TaskPriority, TaskStatus } from "../../types";
import {
  addDays,
  compareDateKeys,
  getChineseWeekday,
  isToday,
  isWeekend,
  now,
  parseDateKey,
  startOfWeek,
  toDateKey,
  toMonthKey
} from "../../utils/date";
import {
  aggregateTasksProgress,
  clamp,
  compareSeriesTasks,
  containerDateRange,
  priorityLabel,
  priorityTone,
  resolveTaskEffectivePriority,
  resolveTaskEffectiveStatus,
  statusLabel
} from "./overviewHelpers";

const GANTT_ROW_HEIGHT = 72;
const GANTT_HEADER_HEIGHT = 60;
const GANTT_LEFT_WIDTH = 340;
const GANTT_MIN_ZOOM = 0.4;
const GANTT_MAX_ZOOM = 2;
const GANTT_ZOOM_STEP = 0.1;

export type GanttScale = "day" | "week" | "month";

type GanttItem = {
  task: Task;
  childTasks: Task[];
  effectiveStatus: TaskStatus;
  effectivePriority?: TaskPriority;
  startDate: string;
  endDate: string;
  progress: number;
};

type GanttHeaderCell = {
  left: number;
  width: number;
  label: string;
  tone?: "current";
};

type GanttMinorCell = {
  left: number;
  width: number;
  label: string;
  weekend: boolean;
  isToday: boolean;
};

type GanttGeometry = {
  scale: GanttScale;
  rangeStart: string;
  rangeEnd: string;
  unitWidth: number;
  contentWidth: number;
  todayX: number | null;
  majorCells: GanttHeaderCell[];
  minorCells: GanttMinorCell[];
};

export type GanttRenderCallbacks = {
  onRequestRerender: () => void;
  onPatchTaskGantt: (task: Task, patch: Partial<Task["viewState"]["gantt"]>) => Promise<void>;
  onOpenTaskEditor: (task: Task) => void;
  onOpenTaskMenu: (event: MouseEvent, task: Task) => void;
  onCreateCompositeTask: () => void;
};

export class ProjectGanttController {
  private scale: GanttScale | null = null;
  private zoom = 0.75;
  private projectId: string | null = null;
  private dataSignature = "";
  private scrollLeft = 0;
  private pendingAnchor: { ratio: number; offset: number } | null = null;
  private pendingFocus: "today" | "start" | null = null;

  render(
    container: HTMLElement,
    project: Project,
    containerTasks: Task[],
    childrenByParent: Map<string, Task[]>,
    cb: GanttRenderCallbacks
  ): void {
    const items: GanttItem[] = containerTasks
      .map((task) => {
        const childTasks = childrenByParent.get(task.id) ?? [];
        const range = containerDateRange(task, childTasks);
        const childProgress = aggregateTasksProgress(childTasks);
        const progress = childProgress.total === 0 ? 0 : Math.round((childProgress.completed / childProgress.total) * 100);
        return {
          task,
          childTasks,
          effectiveStatus: resolveTaskEffectiveStatus(task, childTasks),
          effectivePriority: resolveTaskEffectivePriority(task, childTasks),
          startDate: range.startDate,
          endDate: range.endDate,
          progress
        };
      })
      .sort(
        (a, b) =>
          a.task.viewState.gantt.rowOrder - b.task.viewState.gantt.rowOrder ||
          a.startDate.localeCompare(b.startDate) ||
          compareSeriesTasks(a.task, b.task)
      );

    const card = container.createDiv({ cls: "pm-gantt-card" });
    if (items.length === 0) {
      const empty = card.createDiv({ cls: "pm-empty-card" });
      empty.createEl("strong", { text: "当前项目暂无组合容器" });
      empty.createDiv({ cls: "pm-muted", text: "甘特图按组合任务（阶段容器）汇总挂入子任务的时间跨度与完成度。" });
      const addBtn = empty.createEl("button", { text: "+ 新增组合容器", cls: "pm-button pm-button-primary pm-compact-button" });
      addBtn.addEventListener("click", () => cb.onCreateCompositeTask());
      return;
    }

    const dataSignature = buildGanttDataSignature(project.id, items);
    const viewportEstimate = Math.max(container.clientWidth - GANTT_LEFT_WIDTH - 64, 360);
    if (this.projectId !== project.id || this.dataSignature !== dataSignature || !this.scale) {
      const fit = fitGanttTimeline(items, viewportEstimate);
      this.scale = fit.scale;
      this.zoom = fit.zoom;
      this.scrollLeft = 0;
      this.pendingAnchor = null;
      this.pendingFocus = "today";
      this.projectId = project.id;
      this.dataSignature = dataSignature;
    }

    const scale = this.scale ?? "week";
    const geometry = buildGanttGeometry(items, scale, this.zoom);

    const header = card.createDiv({ cls: "pm-gantt-header" });
    const headerCopy = header.createDiv();
    headerCopy.createEl("h4", { text: "阶段时间轴" });
    headerCopy.createDiv({ cls: "pm-muted", text: "按组合容器汇总子任务时间范围，支持 Ctrl + 滚轮缩放与 Shift + 滚轮平移。" });

    let viewportEl: HTMLElement | null = null;
    const contentWidth = geometry.contentWidth;
    const toolbar = header.createDiv({ cls: "pm-gantt-toolbar" });

    toolbar.createEl("button", { text: "今天", cls: "pm-button pm-button-secondary pm-compact-button" }).addEventListener("click", () => {
      if (!viewportEl) {
        return;
      }
      scrollTimelineToDate(viewportEl, geometry, toDateKey(now()), 0.35);
      this.scrollLeft = viewportEl.scrollLeft;
    });

    const zoomGroup = toolbar.createDiv({ cls: "pm-btn-group" });
    zoomGroup.createEl("button", { text: "−", cls: "pm-button pm-button-secondary pm-compact-button" }).addEventListener("click", () => {
      if (viewportEl) {
        this.pendingAnchor = captureTimelineAnchor(viewportEl, contentWidth, viewportEl.clientWidth / 2);
      }
      this.zoom = clamp(roundTimelineZoom(this.zoom - GANTT_ZOOM_STEP), GANTT_MIN_ZOOM, GANTT_MAX_ZOOM);
      cb.onRequestRerender();
    });
    zoomGroup.createDiv({ cls: "pm-gantt-zoom-label pm-tabular", text: `${Math.round(this.zoom * 100)}%` });
    zoomGroup.createEl("button", { text: "+", cls: "pm-button pm-button-secondary pm-compact-button" }).addEventListener("click", () => {
      if (viewportEl) {
        this.pendingAnchor = captureTimelineAnchor(viewportEl, contentWidth, viewportEl.clientWidth / 2);
      }
      this.zoom = clamp(roundTimelineZoom(this.zoom + GANTT_ZOOM_STEP), GANTT_MIN_ZOOM, GANTT_MAX_ZOOM);
      cb.onRequestRerender();
    });

    const scaleSwitch = toolbar.createDiv({ cls: "pm-segmented-control is-compact" });
    (["day", "week", "month"] as GanttScale[]).forEach((value) => {
      const button = scaleSwitch.createEl("button", {
        text: value === "day" ? "日" : value === "week" ? "周" : "月",
        cls: `pm-segmented-item ${scale === value ? "is-active" : ""}`
      });
      button.addEventListener("click", () => {
        if (scale === value) {
          return;
        }
        if (viewportEl) {
          this.pendingAnchor = captureTimelineAnchor(viewportEl, contentWidth, viewportEl.clientWidth / 2);
        }
        this.scale = value;
        cb.onRequestRerender();
      });
    });

    toolbar.createEl("button", { text: "适应", cls: "pm-button pm-button-secondary pm-compact-button" }).addEventListener("click", () => {
      const fit = fitGanttTimeline(items, viewportEl?.clientWidth ?? viewportEstimate);
      this.scale = fit.scale;
      this.zoom = fit.zoom;
      this.pendingAnchor = null;
      this.pendingFocus = "today";
      cb.onRequestRerender();
    });

    toolbar.createEl("button", { text: "重置", cls: "pm-button pm-button-ghost pm-compact-button" }).addEventListener("click", () => {
      const minDate = items.reduce((earliest, item) => (compareDateKeys(item.startDate, earliest) < 0 ? item.startDate : earliest), items[0].startDate);
      const maxDate = items.reduce((latest, item) => (compareDateKeys(item.endDate, latest) > 0 ? item.endDate : latest), items[0].endDate);
      const spanDays = diffDateKeys(minDate, maxDate) + 1;
      this.scale = recommendedGanttScale(spanDays);
      this.zoom = 0.75;
      this.pendingAnchor = null;
      this.pendingFocus = "start";
      cb.onRequestRerender();
    });

    const body = card.createDiv({ cls: "pm-gantt-body" });
    body.style.setProperty("--pm-gantt-row-height", `${GANTT_ROW_HEIGHT}px`);
    body.style.setProperty("--pm-gantt-header-height", `${GANTT_HEADER_HEIGHT}px`);
    body.style.setProperty("--pm-gantt-left-width", `${GANTT_LEFT_WIDTH}px`);

    const left = body.createDiv({ cls: "pm-gantt-left" });
    const leftHeader = left.createDiv({ cls: "pm-gantt-left-header" });
    const leftHeaderMain = leftHeader.createDiv({ cls: "pm-gantt-left-heading" });
    leftHeaderMain.createDiv({ text: "阶段容器 (组合任务)" });
    leftHeaderMain.createDiv({ cls: "pm-muted pm-tabular", text: `${items.length} 项` });

    viewportEl = body.createDiv({ cls: "pm-gantt-timeline-viewport" });
    const content = viewportEl.createDiv({ cls: "pm-gantt-timeline-content" });
    content.style.width = `${geometry.contentWidth}px`;

    const timeHeader = content.createDiv({ cls: "pm-gantt-time-header" });
    const majorRow = timeHeader.createDiv({ cls: "pm-gantt-time-major" });
    geometry.majorCells.forEach((cell) => {
      const majorCell = majorRow.createDiv({ cls: `pm-gantt-major-cell ${cell.tone ? `is-${cell.tone}` : ""}` });
      majorCell.style.left = `${cell.left}px`;
      majorCell.style.width = `${cell.width}px`;
      majorCell.createSpan({ text: cell.label });
    });

    const minorRow = timeHeader.createDiv({ cls: "pm-gantt-time-minor" });
    geometry.minorCells.forEach((cell) => {
      const minorCell = minorRow.createDiv({
        cls: `pm-gantt-day-minor ${cell.weekend ? "is-weekend" : ""} ${cell.isToday ? "is-today" : ""}`
      });
      minorCell.style.left = `${cell.left}px`;
      minorCell.style.width = `${cell.width}px`;
      minorCell.setText(cell.label);
    });

    const ganttTones = ["accent", "emerald", "blue", "violet", "amber"];
    const rows = content.createDiv({ cls: "pm-gantt-grid" });
    items.forEach((item, rowIdx) => {
      const tone = ganttTones[rowIdx % ganttTones.length];
      const leftRow = left.createDiv({ cls: "pm-gantt-left-row" });
      const taskCell = leftRow.createDiv({ cls: "pm-gantt-task-cell" });
      const taskTop = taskCell.createDiv({ cls: "pm-gantt-task-top" });
      const titleLine = taskTop.createDiv({ cls: "pm-gantt-task-title-line" });
      titleLine.createSpan({
        cls: `pm-table-group-dot is-${item.effectiveStatus === "todo" ? "slate" : tone}`
      });
      const titleText = titleLine.createEl("strong", { text: item.task.title, cls: "pm-gantt-task-title" });
      titleText.title = item.task.title;
      if (item.task.viewState.gantt.locked) {
        titleLine.createSpan({ cls: "pm-gantt-task-flag is-locked", text: "🔒 锁定排期" });
      }
      if (item.task.viewState.gantt.milestone) {
        titleLine.createSpan({ cls: "pm-gantt-task-flag is-milestone", text: "★ 里程碑" });
      }

      const rowActions = taskTop.createDiv({ cls: "pm-inline-actions" });
      rowActions
        .createEl("button", {
          text: item.task.viewState.gantt.locked ? "解锁" : "锁定",
          cls: "pm-button pm-button-ghost pm-compact-button"
        })
        .addEventListener("click", async () => {
          await cb.onPatchTaskGantt(item.task, { locked: !item.task.viewState.gantt.locked });
        });
      rowActions
        .createEl("button", {
          text: item.task.viewState.gantt.milestone ? "取消里程碑" : "里程碑",
          cls: "pm-button pm-button-ghost pm-compact-button"
        })
        .addEventListener("click", async () => {
          await cb.onPatchTaskGantt(item.task, { milestone: !item.task.viewState.gantt.milestone });
        });
      const menuButton = rowActions.createEl("button", { cls: "pm-icon-button", attr: { type: "button", "aria-label": "更多操作" } });
      setIcon(menuButton, "ellipsis");
      menuButton.addEventListener("click", (event) => cb.onOpenTaskMenu(event, item.task));

      const meta = taskCell.createDiv({ cls: "pm-gantt-task-meta" });
      meta.createSpan({ cls: "pm-gantt-meta-item", text: `${item.childTasks.length} 个子任务` });
      meta.createSpan({ cls: "pm-gantt-meta-separator", text: "·" });
      meta.createSpan({
        cls: `pm-gantt-meta-item is-status is-${item.effectiveStatus} pm-tabular`,
        text: `${statusLabel(item.effectiveStatus)} ${item.progress}%`
      });
      if (item.effectivePriority) {
        meta.createSpan({ cls: "pm-gantt-meta-separator", text: "·" });
        meta.createSpan({
          cls: `pm-gantt-meta-item is-priority ${priorityTone(item.effectivePriority)}`,
          text: priorityLabel(item.effectivePriority)
        });
      }

      const row = rows.createDiv({ cls: "pm-gantt-bar-row" });
      geometry.minorCells.forEach((cell) => {
        const gridCell = row.createDiv({
          cls: `pm-gantt-grid-row ${cell.weekend ? "is-weekend" : ""} ${cell.isToday ? "is-today" : ""}`
        });
        gridCell.style.left = `${cell.left}px`;
        gridCell.style.width = `${cell.width}px`;
      });

      const isEmptyContainer = item.childTasks.length === 0;
      const barLeft = clamp(dateToTimelineX(item.startDate, geometry.rangeStart, scale, geometry.unitWidth), 0, geometry.contentWidth);
      const barRight = isEmptyContainer
        ? barLeft
        : clamp(
            dateToTimelineX(toDateKey(addDays(parseDateKey(item.endDate), 1)), geometry.rangeStart, scale, geometry.unitWidth),
            0,
            geometry.contentWidth
          );
      const minBarWidth = isEmptyContainer ? 58 : item.startDate === item.endDate ? 82 : 44;
      const barWidth = clamp(Math.max(barRight - barLeft, minBarWidth), minBarWidth, Math.max(minBarWidth, geometry.contentWidth - barLeft));
      const bar = row.createDiv({
        cls: [
          "pm-gantt-bar",
          `pm-status-${item.effectiveStatus}`,
          `is-tone-${tone}`,
          isEmptyContainer ? "is-empty-container" : "",
          item.task.viewState.gantt.locked ? "is-locked" : "",
          item.progress >= 50 && item.effectiveStatus !== "todo" ? "is-high-fill" : "",
          barWidth < 96 ? "is-compact" : ""
        ]
          .filter(Boolean)
          .join(" ")
      });
      bar.style.left = `${barLeft}px`;
      bar.style.width = `${barWidth}px`;
      bar.title = [
        item.task.title,
        isEmptyContainer ? "空容器（范围 0）" : `${item.startDate} ~ ${item.endDate}`,
        `进度 ${item.progress}%`,
        `状态 ${statusLabel(item.effectiveStatus)}`
      ].join("\n");
      bar.addEventListener("click", () => cb.onOpenTaskEditor(item.task));
      if (!isEmptyContainer) {
        bar.createDiv({
          cls: "pm-gantt-bar-fill",
          attr: { style: `width: ${item.progress}%` }
        });
      }
      const planLabel = formatGanttPlan(item.startDate, item.endDate);
      const prefix = item.task.viewState.gantt.locked ? "🔒 " : "";
      const suffix = item.task.viewState.gantt.milestone ? " ★" : "";
      bar.createSpan({
        cls: "pm-gantt-bar-label pm-tabular",
        text: isEmptyContainer
          ? "空容器"
          : barWidth >= 145
            ? `${prefix}${planLabel} · ${item.progress}%${suffix}`
            : `${prefix}${item.progress}%${suffix}`
      });

      if (item.task.viewState.gantt.dependencyIds.length > 0) {
        const dep = row.createDiv({
          cls: "pm-gantt-dependency-note pm-muted",
          text: `依赖 ${item.task.viewState.gantt.dependencyIds.length}`
        });
        dep.style.left = `${Math.min(geometry.contentWidth - 88, barLeft + barWidth + 8)}px`;
      }
    });

    if (geometry.todayX !== null) {
      const todayLine = content.createDiv({ cls: "pm-gantt-today-line" });
      todayLine.style.left = `${geometry.todayX}px`;
      todayLine.createDiv({ cls: "pm-gantt-today-badge pm-tabular", text: `今日 ${toDateKey(now()).slice(5)}` });
    }

    const minimapWrap = card.createDiv({ cls: "pm-gantt-minimap-bar-wrap" });
    minimapWrap.createDiv({ cls: "pm-gantt-minimap-title", text: "全局时间轴缩略导航" });
    const minimap = minimapWrap.createDiv({ cls: "pm-gantt-minimap" });
    const minimapTrack = minimap.createDiv({ cls: "pm-gantt-minimap-track" });
    minimapTrack.style.minHeight = `${Math.max(44, 18 + items.length * 10)}px`;
    items.forEach((item, idx) => {
      const leftRatio = dateToTimelineX(item.startDate, geometry.rangeStart, scale, geometry.unitWidth) / Math.max(geometry.contentWidth, 1);
      const rightRatio =
        item.childTasks.length === 0
          ? leftRatio + 0.015
          : dateToTimelineX(toDateKey(addDays(parseDateKey(item.endDate), 1)), geometry.rangeStart, scale, geometry.unitWidth) /
            Math.max(geometry.contentWidth, 1);
      const miniBar = minimapTrack.createDiv({ cls: `pm-gantt-minimap-bar is-${item.effectiveStatus}` });
      miniBar.style.left = `${leftRatio * 100}%`;
      miniBar.style.width = `${Math.max((rightRatio - leftRatio) * 100, 1.4)}%`;
      miniBar.style.top = `${10 + idx * 10}px`;
    });
    const minimapSelection = minimapTrack.createDiv({ cls: "pm-gantt-minimap-selection" });

    const updateMinimapSelection = (): void => {
      if (!viewportEl) {
        return;
      }
      const maxScroll = Math.max(geometry.contentWidth - viewportEl.clientWidth, 0);
      const widthRatio = viewportEl.clientWidth / Math.max(geometry.contentWidth, 1);
      const leftRatio = maxScroll === 0 ? 0 : viewportEl.scrollLeft / Math.max(geometry.contentWidth, 1);
      minimapSelection.style.width = `${Math.min(widthRatio * 100, 100)}%`;
      minimapSelection.style.left = `${leftRatio * 100}%`;
    };

    minimapTrack.addEventListener("click", (event) => {
      if (!viewportEl) {
        return;
      }
      const rect = minimapTrack.getBoundingClientRect();
      const ratio = clamp((event.clientX - rect.left) / Math.max(rect.width, 1), 0, 1);
      const target = ratio * geometry.contentWidth - viewportEl.clientWidth / 2;
      viewportEl.scrollLeft = clamp(target, 0, Math.max(geometry.contentWidth - viewportEl.clientWidth, 0));
      this.scrollLeft = viewportEl.scrollLeft;
      updateMinimapSelection();
    });

    viewportEl.addEventListener("scroll", () => {
      this.scrollLeft = viewportEl?.scrollLeft ?? 0;
      updateMinimapSelection();
    });

    viewportEl.addEventListener(
      "wheel",
      (event) => {
        if (event.ctrlKey || event.metaKey) {
          event.preventDefault();
          if (!viewportEl) {
            return;
          }
          const rect = viewportEl.getBoundingClientRect();
          const offset = event.clientX - rect.left;
          this.pendingAnchor = captureTimelineAnchor(viewportEl, contentWidth, offset);
          const nextZoom = clamp(
            roundTimelineZoom(this.zoom + (event.deltaY < 0 ? GANTT_ZOOM_STEP : -GANTT_ZOOM_STEP)),
            GANTT_MIN_ZOOM,
            GANTT_MAX_ZOOM
          );
          if (nextZoom !== this.zoom) {
            this.zoom = nextZoom;
            cb.onRequestRerender();
          }
          return;
        }
        if (event.shiftKey && viewportEl) {
          event.preventDefault();
          viewportEl.scrollLeft += event.deltaY + event.deltaX;
          this.scrollLeft = viewportEl.scrollLeft;
          updateMinimapSelection();
        }
      },
      { passive: false }
    );

    window.requestAnimationFrame(() => {
      if (!viewportEl) {
        return;
      }
      const maxScroll = Math.max(geometry.contentWidth - viewportEl.clientWidth, 0);
      if (this.pendingAnchor) {
        viewportEl.scrollLeft = clamp(this.pendingAnchor.ratio * geometry.contentWidth - this.pendingAnchor.offset, 0, maxScroll);
      } else if (this.pendingFocus === "today") {
        scrollTimelineToDate(viewportEl, geometry, toDateKey(now()), 0.35);
      } else if (this.pendingFocus === "start") {
        viewportEl.scrollLeft = 0;
      } else {
        viewportEl.scrollLeft = clamp(this.scrollLeft, 0, maxScroll);
      }
      this.scrollLeft = viewportEl.scrollLeft;
      this.pendingAnchor = null;
      this.pendingFocus = null;
      updateMinimapSelection();
    });
  }
}

function buildGanttDataSignature(projectId: string, items: GanttItem[]): string {
  return `${projectId}:${items
    .map(
      (item) =>
        `${item.task.id}:${item.task.revision}:${item.childTasks.map((child) => `${child.id}.${child.revision}`).join(",")}:${item.startDate}:${item.endDate}:${item.effectiveStatus}:${item.effectivePriority ?? ""}:${item.task.viewState.gantt.locked ? 1 : 0}:${item.task.viewState.gantt.milestone ? 1 : 0}`
    )
    .join("|")}`;
}

function fitGanttTimeline(items: GanttItem[], viewportWidth: number): { scale: GanttScale; zoom: number } {
  const minDate = items.reduce((earliest, item) => (compareDateKeys(item.startDate, earliest) < 0 ? item.startDate : earliest), items[0].startDate);
  const maxDate = items.reduce((latest, item) => (compareDateKeys(item.endDate, latest) > 0 ? item.endDate : latest), items[0].endDate);
  const spanDays = diffDateKeys(minDate, maxDate) + 1;
  const scale = recommendedGanttScale(spanDays);
  const { rangeStart, rangeEnd } = buildTimelineRange(minDate, maxDate, scale);
  const units = countTimelineUnits(rangeStart, rangeEnd, scale);
  const baseWidth = ganttBaseUnitWidth(scale);
  const zoom = clamp(roundTimelineZoom((Math.max(viewportWidth, 320) / Math.max(units * baseWidth, 1)) * 0.98), GANTT_MIN_ZOOM, GANTT_MAX_ZOOM);
  return { scale, zoom };
}

function recommendedGanttScale(spanDays: number): GanttScale {
  if (spanDays <= 14) {
    return "day";
  }
  if (spanDays <= 90) {
    return "week";
  }
  return "month";
}

function buildGanttGeometry(items: GanttItem[], scale: GanttScale, zoom: number): GanttGeometry {
  const minDate = items.reduce((earliest, item) => (compareDateKeys(item.startDate, earliest) < 0 ? item.startDate : earliest), items[0].startDate);
  const maxDate = items.reduce((latest, item) => (compareDateKeys(item.endDate, latest) > 0 ? item.endDate : latest), items[0].endDate);
  const { rangeStart, rangeEnd } = buildTimelineRange(minDate, maxDate, scale);
  const unitWidth = ganttBaseUnitWidth(scale) * zoom;
  const contentWidth = timelineWidth(rangeStart, rangeEnd, scale, unitWidth);
  const today = toDateKey(now());
  return {
    scale,
    rangeStart,
    rangeEnd,
    unitWidth,
    contentWidth,
    todayX:
      compareDateKeys(today, rangeStart) >= 0 && compareDateKeys(today, rangeEnd) <= 0
        ? dateToTimelineX(today, rangeStart, scale, unitWidth)
        : null,
    majorCells: buildGanttMajorCells(rangeStart, rangeEnd, scale, unitWidth),
    minorCells: buildGanttMinorCells(rangeStart, rangeEnd, scale, unitWidth)
  };
}

function buildTimelineRange(minDate: string, maxDate: string, scale: GanttScale): { rangeStart: string; rangeEnd: string } {
  if (scale === "day") {
    return {
      rangeStart: toDateKey(addDays(parseDateKey(minDate), -2)),
      rangeEnd: toDateKey(addDays(parseDateKey(maxDate), 2))
    };
  }
  if (scale === "week") {
    return {
      rangeStart: toDateKey(startOfWeek(addDays(parseDateKey(minDate), -7))),
      rangeEnd: toDateKey(addDays(startOfWeek(addDays(parseDateKey(maxDate), 7)), 6))
    };
  }
  return {
    rangeStart: toDateKey(firstDayOfMonth(addMonthsDate(parseDateKey(minDate), -1))),
    rangeEnd: toDateKey(lastDayOfMonth(addMonthsDate(parseDateKey(maxDate), 1)))
  };
}

function ganttBaseUnitWidth(scale: GanttScale): number {
  if (scale === "day") {
    return 48;
  }
  if (scale === "week") {
    return 160;
  }
  return 220;
}

function countTimelineUnits(rangeStart: string, rangeEnd: string, scale: GanttScale): number {
  if (scale === "day") {
    return diffDateKeys(rangeStart, rangeEnd) + 1;
  }
  if (scale === "week") {
    return Math.ceil((diffDateKeys(rangeStart, rangeEnd) + 1) / 7);
  }
  return diffMonthStarts(rangeStart, rangeEnd) + 1;
}

function timelineWidth(rangeStart: string, rangeEnd: string, scale: GanttScale, unitWidth: number): number {
  const endBoundary =
    scale === "month"
      ? toDateKey(firstDayOfMonth(addMonthsDate(parseDateKey(rangeEnd), 1)))
      : toDateKey(addDays(parseDateKey(rangeEnd), 1));
  return Math.max(dateToTimelineX(endBoundary, rangeStart, scale, unitWidth), unitWidth);
}

function buildGanttMajorCells(rangeStart: string, rangeEnd: string, scale: GanttScale, unitWidth: number): GanttHeaderCell[] {
  if (scale === "day") {
    return iterateDateKeys(rangeStart, rangeEnd).map((date) => ({
      left: dateToTimelineX(date, rangeStart, scale, unitWidth),
      width: unitWidth,
      label: date.slice(5),
      tone: isToday(date) ? "current" : undefined
    }));
  }
  if (scale === "week") {
    const cells: GanttHeaderCell[] = [];
    for (let cursor = parseDateKey(rangeStart); compareDateKeys(toDateKey(cursor), rangeEnd) <= 0; cursor = addDays(cursor, 7)) {
      const start = toDateKey(cursor);
      const end = toDateKey(addDays(cursor, 6));
      cells.push({
        left: dateToTimelineX(start, rangeStart, scale, unitWidth),
        width: unitWidth,
        label: `${start.slice(5)} ~ ${end.slice(5)}`
      });
    }
    return cells;
  }
  const cells: GanttHeaderCell[] = [];
  for (let cursor = firstDayOfMonth(parseDateKey(rangeStart)); compareDateKeys(toDateKey(cursor), rangeEnd) <= 0; cursor = addMonthsDate(cursor, 1)) {
    const start = toDateKey(cursor);
    const next = toDateKey(firstDayOfMonth(addMonthsDate(cursor, 1)));
    cells.push({
      left: dateToTimelineX(start, rangeStart, scale, unitWidth),
      width: dateToTimelineX(next, rangeStart, scale, unitWidth) - dateToTimelineX(start, rangeStart, scale, unitWidth),
      label: `${cursor.getFullYear()}年${cursor.getMonth() + 1}月`,
      tone: toMonthKey(cursor) === toMonthKey(now()) ? "current" : undefined
    });
  }
  return cells;
}

function buildGanttMinorCells(rangeStart: string, rangeEnd: string, scale: GanttScale, unitWidth: number): GanttMinorCell[] {
  if (scale === "month") {
    const cells: GanttMinorCell[] = [];
    for (let cursor = parseDateKey(rangeStart); compareDateKeys(toDateKey(cursor), rangeEnd) <= 0; cursor = addDays(cursor, 7)) {
      const date = toDateKey(cursor);
      const next = toDateKey(addDays(cursor, 7));
      cells.push({
        left: dateToTimelineX(date, rangeStart, scale, unitWidth),
        width: Math.max(14, dateToTimelineX(next, rangeStart, scale, unitWidth) - dateToTimelineX(date, rangeStart, scale, unitWidth)),
        label: date.slice(5),
        weekend: isWeekend(cursor),
        isToday: isToday(date)
      });
    }
    return cells;
  }

  const weekdayLabels = ["一", "二", "三", "四", "五", "六", "日"];
  return iterateDateKeys(rangeStart, rangeEnd).map((date) => {
    const current = parseDateKey(date);
    return {
      left: dateToTimelineX(date, rangeStart, scale, unitWidth),
      width: scale === "day" ? unitWidth : unitWidth / 7,
      label: scale === "day" ? getChineseWeekday(current).replace("周", "") : weekdayLabels[(current.getDay() + 6) % 7],
      weekend: isWeekend(current),
      isToday: isToday(date)
    };
  });
}

function dateToTimelineX(date: string, rangeStart: string, scale: GanttScale, unitWidth: number): number {
  if (scale === "day") {
    return diffDateKeys(rangeStart, date) * unitWidth;
  }
  if (scale === "week") {
    return (diffDateKeys(rangeStart, date) / 7) * unitWidth;
  }
  return diffMonthPosition(rangeStart, date) * unitWidth;
}

function scrollTimelineToDate(viewport: HTMLElement, geometry: GanttGeometry, date: string, alignRatio: number): void {
  const x =
    compareDateKeys(date, geometry.rangeStart) < 0 || compareDateKeys(date, geometry.rangeEnd) > 0
      ? 0
      : dateToTimelineX(date, geometry.rangeStart, geometry.scale, geometry.unitWidth);
  viewport.scrollLeft = clamp(x - viewport.clientWidth * alignRatio, 0, Math.max(geometry.contentWidth - viewport.clientWidth, 0));
}

function captureTimelineAnchor(viewport: HTMLElement, contentWidth: number, offset: number): { ratio: number; offset: number } {
  return {
    ratio: (viewport.scrollLeft + offset) / Math.max(contentWidth, 1),
    offset
  };
}

function roundTimelineZoom(value: number): number {
  return Math.round(value * 100) / 100;
}

function iterateDateKeys(start: string, end: string): string[] {
  const dates: string[] = [];
  for (let cursor = parseDateKey(start); compareDateKeys(toDateKey(cursor), end) <= 0; cursor = addDays(cursor, 1)) {
    dates.push(toDateKey(cursor));
  }
  return dates;
}

function diffDateKeys(start: string, end: string): number {
  return Math.round((parseDateKey(end).getTime() - parseDateKey(start).getTime()) / (24 * 60 * 60 * 1000));
}

function addMonthsDate(date: Date, months: number): Date {
  return new Date(date.getFullYear(), date.getMonth() + months, 1);
}

function firstDayOfMonth(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

function lastDayOfMonth(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth() + 1, 0);
}

function diffMonthStarts(start: string, end: string): number {
  const startDate = parseDateKey(start);
  const endDate = parseDateKey(end);
  return (endDate.getFullYear() - startDate.getFullYear()) * 12 + (endDate.getMonth() - startDate.getMonth());
}

function diffMonthPosition(start: string, target: string): number {
  const startDate = parseDateKey(start);
  const targetDate = parseDateKey(target);
  const monthDiff = (targetDate.getFullYear() - startDate.getFullYear()) * 12 + (targetDate.getMonth() - startDate.getMonth());
  const daysInMonth = new Date(targetDate.getFullYear(), targetDate.getMonth() + 1, 0).getDate();
  const dayFraction = (targetDate.getDate() - 1) / Math.max(daysInMonth, 1);
  return monthDiff + dayFraction;
}

function formatGanttPlan(startDate: string, endDate: string): string {
  return startDate === endDate ? startDate.slice(5) : `${startDate.slice(5)}~${endDate.slice(5)}`;
}
