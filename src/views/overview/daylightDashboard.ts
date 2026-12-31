import { App, setIcon } from "obsidian";
import { DayTasksModal } from "../../components/dayTasksModal";
import { Project, TaskOccurrence, UiThemeMode } from "../../types";
import {
  addDays,
  getChineseWeekday,
  getWeekDates,
  now,
  parseDateKey,
  startOfWeek,
  toDateKey
} from "../../utils/date";

const SHORT_WEEKDAYS = ["一", "二", "三", "四", "五", "六", "日"];
const HEATMAP_ROW_LABELS = ["一", "二", "三", "四", "五", "六", "日"];
const HEATMAP_MONTH_LABELS = ["1月", "2月", "3月", "4月", "5月", "6月", "7月", "8月", "9月", "10月", "11月", "12月"];

export type DaylightDashboardCallbacks = {
  app: App;
  uiThemeMode?: UiThemeMode;
  weekAnchor: Date;
  selectedDateKey: string;
  heatmapExpanded: boolean;
  showCompletedTasks: boolean;
  desktopTimelineOpen: boolean;
  desktopTimelineClickThrough: boolean;
  getProject: (projectId?: string) => Project | undefined;
  onSelectDate: (dateKey: string) => void;
  onShiftWeek: (delta: number | "today") => void;
  onToggleHeatmap: () => void;
  onToggleShowCompleted: () => Promise<void>;
  onOpenDesktopTimeline: () => Promise<void>;
  onCloseDesktopTimeline: () => Promise<void>;
  onUnlockDesktopTimelineClickThrough: () => void;
};

export function renderDaylightTopDashboard(
  container: HTMLElement,
  occurrences: TaskOccurrence[],
  cb: DaylightDashboardCallbacks
): void {
  const todayKey = toDateKey(now());
  const selectedDate = parseDateKey(cb.selectedDateKey);
  const month = selectedDate.getMonth() + 1;
  const day = selectedDate.getDate();
  const weekday = getChineseWeekday(selectedDate);

  const dayExecTasks = occurrences.filter(
    (item) => item.date === cb.selectedDateKey && item.kind === "simple"
  );
  const totalSteps = dayExecTasks.reduce((sum, item) => sum + Math.max(1, item.totalSteps), 0);
  const completedSteps = dayExecTasks.reduce(
    (sum, item) => sum + (item.completed || item.status === "done" ? Math.max(1, item.totalSteps) : item.completedSteps),
    0
  );
  const pct = totalSteps === 0 ? 0 : Math.round((completedSteps / totalSteps) * 100);
  const pctPrecise = totalSteps === 0 ? "0%" : `${((completedSteps / totalSteps) * 100).toFixed(1).replace(/\.0$/, "")}%`;

  const grid = container.createDiv({ cls: "pm-g-top-dashboard" });

  // Left Card: Date + Mint Progress Bar + 7 Mini Circular Day-Rings
  const leftCard = grid.createDiv({ cls: "pm-g-dash-card" });
  const dateHead = leftCard.createDiv({ cls: "pm-g-date-head" });
  const dateCopy = dateHead.createDiv();
  dateCopy.createEl("h2", {
    cls: "pm-g-date-title",
    text: `${month}月${day}日 ${weekday}`
  });
  dateCopy.createDiv({
    cls: "pm-g-date-sub pm-tabular",
    text:
      cb.selectedDateKey === todayKey
        ? `今天共有 ${dayExecTasks.length} 项任务`
        : `${cb.selectedDateKey} 共排期 ${dayExecTasks.length} 项任务`
  });

  const navActions = dateHead.createDiv({ cls: "pm-inline-actions" });
  const eyeBtn = navActions.createEl("button", {
    cls: `pm-icon-button ${cb.showCompletedTasks ? "is-active" : ""}`,
    attr: {
      type: "button",
      title: cb.showCompletedTasks ? "隐藏已完成任务" : "显示已完成任务",
      "aria-label": "切换显示已完成"
    }
  });
  setIcon(eyeBtn, cb.showCompletedTasks ? "eye" : "eye-off");
  eyeBtn.addEventListener("click", () => void cb.onToggleShowCompleted());

  const prevBtn = navActions.createEl("button", {
    cls: "pm-icon-button",
    attr: { type: "button", title: "上一周", "aria-label": "上一周" }
  });
  setIcon(prevBtn, "chevron-left");
  prevBtn.addEventListener("click", () => cb.onShiftWeek(-7));

  if (cb.selectedDateKey !== todayKey) {
    const todayBtn = navActions.createEl("button", {
      text: "今",
      cls: "pm-button pm-xs-button",
      attr: { type: "button", title: "回到今天" }
    });
    todayBtn.addEventListener("click", () => cb.onShiftWeek("today"));
  }

  const nextBtn = navActions.createEl("button", {
    cls: "pm-icon-button",
    attr: { type: "button", title: "下一周", "aria-label": "下一周" }
  });
  setIcon(nextBtn, "chevron-right");
  nextBtn.addEventListener("click", () => cb.onShiftWeek(7));

  const bottomRow = leftCard.createDiv({ cls: "pm-g-progress-And-rings" });
  const mainProg = bottomRow.createDiv({ cls: "pm-g-main-progress" });
  mainProg.createDiv({ cls: "pm-progress-track is-md" }).createDiv({
    cls: "pm-progress-fill",
    attr: { style: `width: ${pct}%` }
  });
  mainProg.createDiv({
    cls: "pm-g-main-progress-text pm-tabular",
    text: `${completedSteps} / ${totalSteps} 已完成 (${pctPrecise})`
  });

  const ringsWrap = bottomRow.createDiv({ cls: "pm-g-week-rings" });
  const weekDates = getWeekDates(cb.weekAnchor);
  let weekTotal = 0;
  let weekDone = 0;

  weekDates.forEach((d, idx) => {
    const key = toDateKey(d);
    const items = occurrences.filter((t) => t.date === key && t.kind === "simple");
    const done = items.filter((t) => t.completed || t.status === "done").length;
    weekTotal += items.length;
    weekDone += done;
    const ratio = items.length === 0 ? 0 : done / items.length;

    const btn = ringsWrap.createEl("button", {
      cls: `pm-g-ring-day ${key === cb.selectedDateKey ? "is-selected" : ""}`,
      attr: {
        type: "button",
        title: `${key}（周${SHORT_WEEKDAYS[idx]}）：完成 ${done} / ${items.length} 项`
      }
    });
    renderMiniDayRing(btn, ratio);
    btn.createSpan({ cls: "pm-g-ring-day-label", text: SHORT_WEEKDAYS[idx] });
    btn.addEventListener("click", () => cb.onSelectDate(key));
  });

  // Right Card: 24-Day Rounded Emerald Bar Sparkline + Mini Heatmap Trigger + Desktop Widget Pin
  const rightCard = grid.createDiv({ cls: "pm-g-dash-card" });
  const trendTop = rightCard.createDiv({ cls: "pm-g-trend-top" });
  trendTop.createSpan({ cls: "pm-g-trend-title", text: "近期每日打卡趋势" });

  const widgetControls = trendTop.createDiv({ cls: "pm-inline-actions" });
  if (cb.desktopTimelineOpen) {
    if (cb.desktopTimelineClickThrough) {
      const unlockBtn = widgetControls.createEl("button", {
        text: "解除穿透",
        cls: "pm-button pm-button-primary pm-xs-button",
        attr: { type: "button", title: "恢复桌面悬浮时间线鼠标交互" }
      });
      unlockBtn.addEventListener("click", () => cb.onUnlockDesktopTimelineClickThrough());
    }
    const closeBtn = widgetControls.createEl("button", {
      text: "关闭桌面窗",
      cls: "pm-button pm-xs-button",
      attr: { type: "button" }
    });
    closeBtn.addEventListener("click", () => void cb.onCloseDesktopTimeline());
  } else {
    const pinBtn = widgetControls.createEl("button", {
      cls: "pm-button pm-xs-button",
      attr: { type: "button", title: "弹出独立桌面今日时间线悬浮小组件" }
    });
    const pinIcon = pinBtn.createSpan({ cls: "pm-btn-icon" });
    setIcon(pinIcon, "pin");
    pinBtn.createSpan({ text: "钉到桌面" });
    pinBtn.addEventListener("click", () => void cb.onOpenDesktopTimeline());
  }

  const trendBody = rightCard.createDiv({ cls: "pm-g-trend-body" });
  renderEmeraldBarSparkline(trendBody, occurrences);

  const weekRate = weekTotal === 0 ? 0 : Math.round((weekDone / weekTotal) * 100);
  renderMiniHeatmapTrigger(trendBody, occurrences, weekRate, cb.heatmapExpanded, cb.onToggleHeatmap);
}

export function renderDaylightHeatmapDrawer(
  container: HTMLElement,
  occurrences: TaskOccurrence[],
  app: App,
  getProject: (projectId?: string) => Project | undefined,
  onClose: () => void,
  uiThemeMode?: UiThemeMode
): void {
  const drawer = container.createDiv({ cls: "pm-g-heatmap-drawer" });
  const head = drawer.createDiv({ cls: "pm-g-heatmap-drawer-head" });
  const totalYearDone = occurrences.filter((t) => Boolean(t.completed && t.completedAt)).length;
  head.createEl("h3", { text: `近 365 天打卡贡献热力图（累计完成 ${totalYearDone} 次）` });

  const closeBtn = head.createEl("button", {
    cls: "pm-icon-button",
    attr: { type: "button", title: "收起热力图", "aria-label": "收起热力图" }
  });
  setIcon(closeBtn, "chevron-up");
  closeBtn.addEventListener("click", onClose);

  renderFullEmeraldHeatmap(drawer, occurrences, app, getProject, uiThemeMode);
}

export function renderMiniWeekRingsStrip(
  container: HTMLElement,
  weekAnchor: Date,
  projectTasksOccurrences: TaskOccurrence[]
): void {
  const wrap = container.createDiv({ cls: "pm-g-week-rings" });
  const weekDates = getWeekDates(weekAnchor);
  const labels = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  weekDates.forEach((d, idx) => {
    const key = toDateKey(d);
    const items = projectTasksOccurrences.filter((t) => t.date === key && t.kind === "simple");
    const done = items.filter((t) => t.completed || t.status === "done").length;
    const ratio = items.length === 0 ? 0 : done / items.length;
    const col = wrap.createDiv({
      cls: "pm-g-ring-day",
      attr: { title: `${key}：完成 ${done}/${items.length}` }
    });
    renderMiniDayRing(col, ratio);
    col.createSpan({ cls: "pm-g-ring-day-label", text: labels[idx] });
  });
}

function renderMiniDayRing(container: HTMLElement, ratio: number): void {
  const clamped = Math.max(0, Math.min(1, ratio));
  const r = 9;
  const c = 2 * Math.PI * r;
  const offset = c - clamped * c;
  const svg = container.createSvg("svg", {
    attr: { viewBox: "0 0 24 24", class: "pm-g-mini-ring-svg" }
  });
  svg.createSvg("circle", {
    attr: { cx: "12", cy: "12", r: String(r), class: "pm-g-mini-ring-track" }
  });
  if (clamped > 0) {
    svg.createSvg("circle", {
      attr: {
        cx: "12",
        cy: "12",
        r: String(r),
        "stroke-dasharray": c.toFixed(2),
        "stroke-dashoffset": offset.toFixed(2),
        class: "pm-g-mini-ring-arc"
      }
    });
  }
}

function renderEmeraldBarSparkline(container: HTMLElement, occurrences: TaskOccurrence[]): void {
  const days = Array.from({ length: 24 }, (_, idx) => addDays(now(), -(23 - idx)));
  const stats = days.map((d) => {
    const key = toDateKey(d);
    const completed = occurrences.filter((t) => t.completedAt?.slice(0, 10) === key).length;
    const planned = occurrences.filter((t) => t.date === key && t.kind === "simple").length;
    return { key, completed, planned };
  });
  const maxVal = Math.max(1, ...stats.map((s) => s.completed));

  const chart = container.createDiv({ cls: "pm-g-bar-sparkline" });
  stats.forEach((item) => {
    const col = chart.createDiv({
      cls: "pm-g-bar-col",
      attr: { title: `${item.key}：完成 ${item.completed} 项（计划 ${item.planned} 项）` }
    });
    const heightPct = item.completed === 0 ? 8 : Math.max(14, Math.round((item.completed / maxVal) * 100));
    col.createDiv({
      cls: `pm-g-bar-fill ${item.completed === 0 ? "is-zero" : ""}`,
      attr: { style: `height: ${heightPct}%` }
    });
  });
}

function renderMiniHeatmapTrigger(
  container: HTMLElement,
  occurrences: TaskOccurrence[],
  weekRate: number,
  isOpen: boolean,
  onToggle: () => void
): void {
  const counts = new Map<string, number>();
  occurrences.forEach((t) => {
    if (t.completed && t.completedAt) {
      const k = t.completedAt.slice(0, 10);
      counts.set(k, (counts.get(k) ?? 0) + 1);
    }
  });
  const days = Array.from({ length: 28 }, (_, idx) => toDateKey(addDays(now(), -(27 - idx))));
  const max = Math.max(1, ...days.map((k) => counts.get(k) ?? 0));

  const btn = container.createEl("button", {
    cls: `pm-g-mini-heat-trigger ${isOpen ? "is-open" : ""}`,
    attr: {
      type: "button",
      title: isOpen ? "点击收起 365 天完整热力图" : "点击展开 365 天完整热力图"
    }
  });

  const grid = btn.createDiv({ cls: "pm-g-mini-heat-grid" });
  days.forEach((k) => {
    const lv = heatLevel(counts.get(k) ?? 0, max);
    grid.createSpan({ cls: `pm-g-mini-heat-cell level-${lv}` });
  });

  btn.createSpan({
    cls: "pm-g-mini-heat-caption pm-tabular",
    text: `本周完成率 ${weekRate}%`
  });
  btn.addEventListener("click", onToggle);
}

function renderFullEmeraldHeatmap(
  container: HTMLElement,
  tasks: TaskOccurrence[],
  app: App,
  getProject: (projectId?: string) => Project | undefined,
  uiThemeMode?: UiThemeMode
): void {
  const today = now();
  const todayKey = toDateKey(today);

  const counts = new Map<string, number>();
  tasks.forEach((task) => {
    if (!task.completed || !task.completedAt) {
      return;
    }
    const key = task.completedAt.slice(0, 10);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  });

  const startDate = startOfWeek(addDays(today, -364));
  const totalDays = Math.round((today.getTime() - startDate.getTime()) / (24 * 60 * 60 * 1000)) + 1;
  const weekCount = Math.ceil(totalDays / 7);

  const dailyStats = new Map<string, { date: Date; key: string; count: number; level: number }>();
  let maxCount = 1;
  for (let i = 0; i < totalDays; i++) {
    const date = addDays(startDate, i);
    const key = toDateKey(date);
    const count = counts.get(key) ?? 0;
    if (count > maxCount) {
      maxCount = count;
    }
    dailyStats.set(key, { date, key, count, level: 0 });
  }
  dailyStats.forEach((stat) => {
    stat.level = heatLevel(stat.count, maxCount);
  });

  const columns: Array<Array<{ key: string; date: Date } | null>> = [];
  for (let week = 0; week < weekCount; week++) {
    const column: Array<{ key: string; date: Date } | null> = [];
    for (let day = 0; day < 7; day++) {
      const date = addDays(startDate, week * 7 + day);
      const key = toDateKey(date);
      column.push(dailyStats.has(key) ? { key, date } : null);
    }
    columns.push(column);
  }

  const monthLabels: Array<{ label: string; colIndex: number }> = [];
  let lastMonth = -1;
  columns.forEach((column, colIndex) => {
    for (const cell of column) {
      if (cell) {
        const month = cell.date.getMonth();
        if (month !== lastMonth) {
          monthLabels.push({ label: HEATMAP_MONTH_LABELS[month], colIndex });
          lastMonth = month;
        }
        break;
      }
    }
  });

  const heatmap = container.createDiv({ cls: "pm-contribution-heatmap" });
  const graph = heatmap.createDiv({ cls: "pm-contribution-graph" });
  graph.style.setProperty("--pm-heatmap-cols", String(weekCount));

  const dateHeader = graph.createDiv({ cls: "pm-contribution-date-header" });
  dateHeader.createDiv({ cls: "pm-contribution-corner" });
  let nextMonthIdx = 0;
  for (let col = 0; col < weekCount; col++) {
    const label =
      nextMonthIdx < monthLabels.length && monthLabels[nextMonthIdx].colIndex === col
        ? monthLabels[nextMonthIdx++].label
        : "";
    dateHeader.createDiv({ cls: "pm-contribution-date-label", text: label });
  }

  const body = graph.createDiv({ cls: "pm-contribution-body" });
  const axis = body.createDiv({ cls: "pm-contribution-weekday-axis" });
  HEATMAP_ROW_LABELS.forEach((label) => axis.createDiv({ cls: "pm-contribution-weekday-label", text: label }));

  const grid = body.createDiv({ cls: "pm-contribution-grid" });
  for (let row = 0; row < 7; row++) {
    for (let col = 0; col < weekCount; col++) {
      const cell = columns[col][row];
      if (!cell) {
        grid.createDiv({ cls: "pm-contribution-cell is-empty" });
        continue;
      }
      const stat = dailyStats.get(cell.key);
      const count = stat?.count ?? 0;
      const level = stat?.level ?? 0;
      const isTodayCell = cell.key === todayKey;
      const el = grid.createEl("button", {
        cls: `pm-contribution-cell level-${level}${isTodayCell ? " is-today" : ""}`,
        attr: {
          type: "button",
          "aria-label": `${cell.key}: ${count} 个完成任务`
        }
      });
      el.title = `${cell.key}: ${count} 个完成任务`;
      el.addEventListener("click", () => {
        const dayTasks = tasks.filter((task) => task.completedAt?.slice(0, 10) === cell.key || task.date === cell.key);
        new DayTasksModal(app, {
          date: cell.key,
          uiThemeMode,
          tasks: dayTasks,
          getProject
        }).open();
      });
    }
  }

  const legend = heatmap.createDiv({ cls: "pm-contribution-legend" });
  legend.createSpan({ text: "少" });
  [0, 1, 2, 3, 4].forEach((level) => legend.createSpan({ cls: `pm-contribution-level-swatch level-${level}` }));
  legend.createSpan({ text: "多" });
}

function heatLevel(count: number, maxCount: number): number {
  if (count <= 0) {
    return 0;
  }
  if (maxCount <= 1) {
    return 2;
  }
  const ratio = count / maxCount;
  if (ratio <= 0.25) return 1;
  if (ratio <= 0.5) return 2;
  if (ratio <= 0.75) return 3;
  return 4;
}
