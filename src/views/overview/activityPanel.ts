import { App } from "obsidian";
import { Project, Task, TaskInput, TaskOccurrence, UiThemeMode } from "../../types";
import { now, toDateKey } from "../../utils/date";
import { buildCompositeDisplayOccurrences } from "../compositeDisplay";
import { renderDaylightHeatmapDrawer, renderDaylightTopDashboard } from "./daylightDashboard";
import { renderDaylightSwimlanes } from "./swimlaneBoard";

export type ActivityPanelCallbacks = {
  app: App;
  uiThemeMode?: UiThemeMode;
  weekAnchor: Date;
  selectedDateKey: string;
  heatmapExpanded: boolean;
  showCompletedTasks: boolean;
  flattenSingleChildContainers: boolean;
  desktopTimelineOpen: boolean;
  desktopTimelineClickThrough: boolean;
  getProject: (projectId?: string) => Project | undefined;
  getTask: (taskId: string) => Task | undefined;
  getSuggestedTaskWindow: (date: string) => { startTime: string; endTime: string };
  onSelectDate: (dateKey: string) => void;
  onShiftWeek: (days: number | "today") => void;
  onToggleHeatmap: () => void;
  onToggleShowCompleted: () => Promise<void>;
  onPostponeOverdueTasks: (overdueOccurrences: TaskOccurrence[]) => Promise<void>;
  onOpenDesktopTimeline: () => Promise<void>;
  onCloseDesktopTimeline: () => Promise<void>;
  onUnlockDesktopTimelineClickThrough: () => void;
  onToggleOccurrenceCompletion: (taskId: string, date: string, completed: boolean) => Promise<void>;
  onOpenCreateTask: (title: string, projects: Project[], initial: TaskInput) => void;
  onOpenEditSeries: (task: Task) => void;
  onOpenEditOccurrence: (occurrence: TaskOccurrence) => void;
};

export function renderActivityTabContent(
  container: HTMLElement,
  occurrences: TaskOccurrence[],
  projects: Project[],
  seriesTasks: Task[],
  cb: ActivityPanelCallbacks
): void {
  const todayKey = toDateKey(now());
  const shell = container.createDiv({ cls: "pm-g-overview" });

  // 1. Top Dual Dashboard Cards (Date + Progress + 7 Day-Rings | 24-Day Bar Sparkline + Mini Heatmap Trigger)
  renderDaylightTopDashboard(shell, occurrences, {
    app: cb.app,
    uiThemeMode: cb.uiThemeMode,
    weekAnchor: cb.weekAnchor,
    selectedDateKey: cb.selectedDateKey,
    heatmapExpanded: cb.heatmapExpanded,
    showCompletedTasks: cb.showCompletedTasks,
    desktopTimelineOpen: cb.desktopTimelineOpen,
    desktopTimelineClickThrough: cb.desktopTimelineClickThrough,
    getProject: cb.getProject,
    onSelectDate: cb.onSelectDate,
    onShiftWeek: cb.onShiftWeek,
    onToggleHeatmap: cb.onToggleHeatmap,
    onToggleShowCompleted: cb.onToggleShowCompleted,
    onOpenDesktopTimeline: cb.onOpenDesktopTimeline,
    onCloseDesktopTimeline: cb.onCloseDesktopTimeline,
    onUnlockDesktopTimelineClickThrough: cb.onUnlockDesktopTimelineClickThrough
  });

  // 2. Optional Expanded Full 365-Day Contribution Heatmap Drawer
  if (cb.heatmapExpanded) {
    renderDaylightHeatmapDrawer(shell, occurrences, cb.app, cb.getProject, cb.onToggleHeatmap, cb.uiThemeMode);
  }

  // 3. Four Vertical Time-of-Day Swimlanes (Morning / Afternoon / Evening / Attention Backlog)
  const selectedDayItems = buildCompositeDisplayOccurrences(
    occurrences.filter((task) => task.date === cb.selectedDateKey),
    seriesTasks
  );

  renderDaylightSwimlanes(shell, selectedDayItems, {
    selectedDateKey: cb.selectedDateKey,
    todayDateKey: todayKey,
    showCompletedTasks: cb.showCompletedTasks,
    flattenSingleChildContainers: cb.flattenSingleChildContainers,
    projects,
    getProject: cb.getProject,
    getTask: cb.getTask,
    getSuggestedTaskWindow: cb.getSuggestedTaskWindow,
    onPostponeOverdueTasks: cb.onPostponeOverdueTasks,
    onToggleOccurrenceCompletion: cb.onToggleOccurrenceCompletion,
    onOpenCreateTask: cb.onOpenCreateTask,
    onOpenEditSeries: cb.onOpenEditSeries,
    onOpenEditOccurrence: cb.onOpenEditOccurrence
  });
}
