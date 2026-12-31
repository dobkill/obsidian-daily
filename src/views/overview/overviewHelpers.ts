import { Task, TaskOccurrence, TaskPriority, TaskStatus } from "../../types";
import { compareDateKeys, now, parseTimeToMinutes, toDateKey } from "../../utils/date";
import {
  deriveCompositePriority,
  deriveCompositeStatus,
  formatTaskRecurrenceSummary,
  isActionableStatus,
  isExecutableTask,
  priorityLabel as formatPriorityLabel,
  priorityTone as formatPriorityTone,
  statusLabel as formatStatusLabel
} from "../../domain/taskRules";
import { getEffectiveOccurrenceDates, getTaskExecutionProgress } from "../../domain/occurrenceSchedule";
import { CompositeDisplayOccurrence } from "../compositeDisplay";

export type ProjectTaskHierarchy = {
  topLevelTasks: Task[];
  childrenByParent: Map<string, Task[]>;
};

export function buildProjectTaskHierarchy(tasks: Task[]): ProjectTaskHierarchy {
  const taskById = new Map(tasks.map((task) => [task.id, task]));
  const hiddenTaskIds = new Set<string>();
  const childrenByParent = new Map<string, Task[]>();

  tasks.forEach((task) => {
    const parentId = getCompositeParentTaskId(task, taskById);
    if (!parentId) {
      return;
    }
    hiddenTaskIds.add(task.id);
    childrenByParent.set(parentId, [...(childrenByParent.get(parentId) ?? []), task]);
  });

  childrenByParent.forEach((children, parentId) =>
    childrenByParent.set(parentId, children.slice().sort(compareSeriesTasks))
  );

  return {
    topLevelTasks: tasks.filter((task) => !hiddenTaskIds.has(task.id)).sort(compareSeriesTasks),
    childrenByParent
  };
}

export function getCompositeParentTaskId(task: Task, taskById: Map<string, Task>): string | null {
  const parentId = task.viewState.mindmap.parentTaskId ?? null;
  if (!parentId) {
    return null;
  }
  const parent = taskById.get(parentId);
  return parent?.kind === "composite" ? parent.id : null;
}

export function appendBadge(container: HTMLElement, label: string, tone: string): HTMLElement {
  return container.createSpan({ text: label, cls: `pm-badge pm-badge-${tone}` });
}

export function statusLabel(status: TaskStatus): string {
  return formatStatusLabel(status);
}

export function priorityLabel(priority?: TaskPriority): string {
  return formatPriorityLabel(priority);
}

export function priorityTone(priority?: TaskPriority): string {
  return formatPriorityTone(priority);
}

export function recurrenceSummary(
  recurrence: Task["recurrence"],
  count?: number | null,
  until?: string | null,
  compact = false
): string {
  return formatTaskRecurrenceSummary(recurrence, count, until, compact);
}

export function resolveTaskEffectiveStatus(task: Task, childTasks: Task[]): TaskStatus {
  if (task.kind === "composite") {
    return deriveCompositeStatus(childTasks, seriesProgressWithChildren(task, childTasks));
  }
  return task.status;
}

export function resolveTaskEffectivePriority(task: Task, childTasks: Task[]): TaskPriority | undefined {
  if (task.kind === "composite") {
    return deriveCompositePriority(childTasks);
  }
  return task.priority;
}

export function getCurrentTimeMinutes(): number {
  const stamp = now();
  return stamp.getHours() * 60 + stamp.getMinutes();
}

export function isOccurrenceInCurrentWindow(task: TaskOccurrence, currentMinute: number): boolean {
  const start = parseTimeToMinutes(task.startTime);
  const end = parseTimeToMinutes(task.endTime);
  return start !== null && end !== null && start <= currentMinute && currentMinute < end;
}

export function isDisplayOccurrenceOverdue(
  item: CompositeDisplayOccurrence,
  today: string,
  currentMinute: number
): boolean {
  return (
    isOccurrenceOverdue(item.occurrence, today, currentMinute) ||
    item.childOccurrences.some((child) => isOccurrenceOverdue(child, today, currentMinute))
  );
}

export function isOccurrenceOverdue(task: TaskOccurrence, today: string, currentMinute: number): boolean {
  if (!isExecutableTask(task) || !isActionableStatus(task.status) || task.completed) {
    return false;
  }
  const dateCompare = compareDateKeys(task.date, today);
  if (dateCompare < 0) {
    return true;
  }
  if (dateCompare > 0) {
    return false;
  }
  const end = parseTimeToMinutes(task.endTime);
  return end !== null && end <= currentMinute;
}

export function formatOccurrenceWindow(task: Pick<Task | TaskOccurrence, "startTime" | "endTime">): string {
  return task.startTime && task.endTime ? `${task.startTime} - ${task.endTime}` : "未排期";
}

export function compareWeekTasks(a: TaskOccurrence, b: TaskOccurrence): number {
  const startA = parseTimeToMinutes(a.startTime);
  const startB = parseTimeToMinutes(b.startTime);
  if (startA === null && startB === null) {
    return a.title.localeCompare(b.title, "zh-Hans-CN");
  }
  if (startA === null) {
    return 1;
  }
  if (startB === null) {
    return -1;
  }
  return startA - startB || a.title.localeCompare(b.title, "zh-Hans-CN");
}

export function compareSeriesTasks(a: Task, b: Task): number {
  const dateCompare = a.date.localeCompare(b.date);
  if (dateCompare !== 0) {
    return dateCompare;
  }
  const startA = parseTimeToMinutes(a.startTime);
  const startB = parseTimeToMinutes(b.startTime);
  if (startA === null && startB === null) {
    return a.title.localeCompare(b.title, "zh-Hans-CN");
  }
  if (startA === null) {
    return 1;
  }
  if (startB === null) {
    return -1;
  }
  return startA - startB || a.title.localeCompare(b.title, "zh-Hans-CN");
}

export function defaultCompletionDate(task: Task): string {
  const today = toDateKey(now());
  const effectiveDates = getEffectiveOccurrenceDates(task, today);
  return (
    task.recurrenceUntil ??
    effectiveDates[effectiveDates.length - 1] ??
    task.occurrenceDates[task.occurrenceDates.length - 1] ??
    task.date
  );
}

export function defaultCompletionDateWithChildren(task: Task, childTasks: Task[]): string {
  const candidates = task.kind === "composite" && childTasks.length > 0 ? childTasks : [task, ...childTasks];
  return candidates
    .map(defaultCompletionDate)
    .reduce((latest, date) => (compareDateKeys(date, latest) > 0 ? date : latest), defaultCompletionDate(candidates[0]));
}

export function taskEffectiveDateRange(task: Task, childTasks: Task[]): { startDate: string; endDate: string } {
  if (task.kind === "composite") {
    return containerDateRange(task, childTasks);
  }
  const today = toDateKey(now());
  const dates = getEffectiveOccurrenceDates(task, today);
  if (dates.length === 0) {
    return { startDate: task.date, endDate: task.date };
  }
  return {
    startDate: dates[0],
    endDate: task.recurrenceUntil && compareDateKeys(task.recurrenceUntil, dates[dates.length - 1]) > 0
      ? dates[dates.length - 1]
      : dates[dates.length - 1]
  };
}

export function containerDateRange(task: Task, childTasks: Task[]): { startDate: string; endDate: string } {
  if (childTasks.length === 0) {
    return { startDate: task.date, endDate: task.date };
  }
  const today = toDateKey(now());
  const dates = childTasks.flatMap((child) => {
    const effective = getEffectiveOccurrenceDates(child, today);
    return effective.length > 0 ? effective : child.occurrenceDates.length > 0 ? child.occurrenceDates : [child.date];
  });
  const startDate = dates.reduce((earliest, date) => (compareDateKeys(date, earliest) < 0 ? date : earliest), dates[0]);
  const endDate = childTasks
    .map(defaultCompletionDate)
    .reduce((latest, date) => (compareDateKeys(date, latest) > 0 ? date : latest), startDate);
  return { startDate, endDate };
}

export function completionSummaryWithChildren(task: Task, childTasks: Task[]): string {
  if (task.kind === "simple") {
    const exec = getTaskExecutionProgress(task);
    if (exec.isPermanent) {
      return exec.completedSeries ? `完成 ${exec.completed} 次 · 已结束` : `累计 ${exec.completed} 次 · 永久`;
    }
  }
  if (task.kind === "composite" && childTasks.length === 0) {
    return "暂无子任务";
  }
  const progress = aggregateTaskProgress(task, childTasks);
  const ratio = progress.total === 0 ? 0 : Math.round((progress.completed / progress.total) * 100);
  return `${progress.completed}/${progress.total} 步 · ${ratio}%`;
}

export function seriesProgressWithChildren(task: Task, childTasks: Task[]): number {
  const progress = aggregateTaskProgress(task, childTasks);
  return progress.total === 0 ? 0 : Math.min(1, progress.completed / progress.total);
}

export function isTaskSeriesCompletedWithChildren(task: Task, childTasks: Task[]): boolean {
  if (task.kind === "composite") {
    return childTasks.length > 0 && childTasks.every((child) => isTaskSeriesCompleted(child));
  }
  return isTaskSeriesCompleted(task);
}

export function aggregateTaskProgress(task: Task, childTasks: Task[]): { total: number; completed: number } {
  return [task, ...childTasks].reduce(
    (summary, item) => {
      const progress = taskProgressSteps(item);
      summary.total += progress.total;
      summary.completed += progress.completed;
      return summary;
    },
    { total: 0, completed: 0 }
  );
}

export function aggregateTasksProgress(tasks: Task[]): { total: number; completed: number } {
  return tasks.reduce(
    (summary, task) => {
      const progress = taskProgressSteps(task);
      summary.total += progress.total;
      summary.completed += progress.completed;
      return summary;
    },
    { total: 0, completed: 0 }
  );
}

export function taskProgressSteps(task: Task): { total: number; completed: number } {
  if (task.kind === "composite") {
    return { total: 0, completed: 0 };
  }
  const progress = getTaskExecutionProgress(task);
  return { total: progress.total, completed: progress.completed };
}

export function isTaskSeriesCompleted(task: Task): boolean {
  if (task.kind === "simple") {
    return getTaskExecutionProgress(task).completedSeries;
  }
  return false;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function truncateText(value: string, limit: number): string {
  if (value.length <= limit) {
    return value;
  }
  return `${value.slice(0, limit)}…`;
}
