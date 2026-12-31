import { Task, TaskKind, TaskOccurrence, TaskPriority, TaskRecurrence, TaskStatus } from "../types";
import { addDays, parseDateKey, toDateKey } from "../utils/date";

export const SINGLE_TASK_RECURRENCE_COUNT = 1;
export const PERMANENT_RECURRENCE_COUNT = 2_147_483_647;
export const PERMANENT_THRESHOLD = 1_000_000;
export const MAX_GENERATED_OCCURRENCES = 366;

export const TASK_STATUS_LABELS: Record<TaskStatus, string> = {
  todo: "待办",
  doing: "进行中",
  blocked: "阻塞",
  done: "已完成"
};

export const TASK_PRIORITY_LABELS: Record<TaskPriority, string> = {
  low: "低",
  medium: "中",
  high: "高",
  urgent: "紧急"
};

export const TASK_RECURRENCE_LABELS: Record<TaskRecurrence, string> = {
  daily: "每日此时重复",
  weekly: "每周此时重复",
  monthly: "每月此时重复"
};

export const TASK_RECURRENCE_SHORT_LABELS: Record<TaskRecurrence, string> = {
  daily: "每日",
  weekly: "每周",
  monthly: "每月"
};

export function recurrenceLabel(recurrence: TaskRecurrence): string {
  return TASK_RECURRENCE_LABELS[recurrence] ?? TASK_RECURRENCE_LABELS.daily;
}

export function formatTaskRecurrenceSummary(
  recurrence: TaskRecurrence,
  count?: number | null,
  until?: string | null,
  compact = false
): string {
  if (isPermanentCount(count)) {
    const cycle = compact ? TASK_RECURRENCE_SHORT_LABELS[recurrence] : recurrenceLabel(recurrence);
    return compact ? `永久·${cycle}` : `永久重复（${cycle}）`;
  }
  if (recurrence === "daily" && count === SINGLE_TASK_RECURRENCE_COUNT && !until) {
    return "单次任务";
  }
  return compact ? TASK_RECURRENCE_SHORT_LABELS[recurrence] ?? "每日" : recurrenceLabel(recurrence);
}

export function isPermanentCount(count?: number | null): boolean {
  return typeof count === "number" && count >= PERMANENT_THRESHOLD;
}

export function isSingleOccurrenceSeries(task: Pick<Task, "recurrence" | "recurrenceCount" | "recurrenceUntil" | "occurrenceDates">): boolean {
  if (task.recurrenceUntil) {
    return false;
  }
  if (task.recurrenceCount !== null && task.recurrenceCount !== undefined) {
    return task.recurrenceCount <= SINGLE_TASK_RECURRENCE_COUNT && task.occurrenceDates.length <= 1;
  }
  return task.occurrenceDates.length <= 1;
}

export function statusLabel(status: TaskStatus): string {
  return TASK_STATUS_LABELS[status] ?? TASK_STATUS_LABELS.todo;
}

export function priorityLabel(priority?: TaskPriority): string {
  if (!priority) {
    return "无";
  }
  return TASK_PRIORITY_LABELS[priority] ?? "无";
}

export function priorityTone(priority?: TaskPriority): string {
  if (priority === "urgent") {
    return "priority-urgent";
  }
  if (priority === "high") {
    return "priority-high";
  }
  if (priority === "medium") {
    return "priority-medium";
  }
  if (priority === "low") {
    return "priority-low";
  }
  return "muted";
}

export function deriveCompositeStatus(childTasks: Pick<Task, "status">[], progressRatio: number): TaskStatus {
  if (childTasks.length === 0) {
    return "todo";
  }
  if (progressRatio >= 1 || childTasks.every((child) => child.status === "done")) {
    return "done";
  }
  if (childTasks.some((child) => child.status === "doing")) {
    return "doing";
  }
  if (childTasks.some((child) => child.status === "blocked")) {
    return "blocked";
  }
  return "todo";
}

export function deriveCompositePriority(childTasks: Pick<Task, "priority">[]): TaskPriority | undefined {
  const rank: Record<TaskPriority, number> = {
    low: 1,
    medium: 2,
    high: 3,
    urgent: 4
  };
  let best: TaskPriority | undefined;
  let bestScore = 0;
  for (const child of childTasks) {
    if (!child.priority) {
      continue;
    }
    const score = rank[child.priority] ?? 0;
    if (score > bestScore) {
      bestScore = score;
      best = child.priority;
    }
  }
  return best;
}

export function isCompositeKind(kind: TaskKind): boolean {
  return kind === "composite";
}

export function isCompositeTask(task: Pick<Task | TaskOccurrence, "kind">): boolean {
  return task.kind === "composite";
}

export function isExecutableTask(task: Pick<Task | TaskOccurrence, "kind">): boolean {
  return task.kind === "simple";
}

export function isAttentionStatus(status: TaskStatus): boolean {
  return status === "todo" || status === "blocked";
}

export function isActionableStatus(status: TaskStatus): boolean {
  return status === "doing";
}

export function isActionableOccurrence(task: Pick<TaskOccurrence, "kind" | "status" | "completed">): boolean {
  return isExecutableTask(task) && isActionableStatus(task.status) && !task.completed;
}

export function isAttentionOccurrence(task: Pick<TaskOccurrence, "kind" | "status" | "completed">): boolean {
  return isExecutableTask(task) && isAttentionStatus(task.status) && !task.completed;
}

export function shouldPostponeUncompleted(
  task: Pick<Task | TaskOccurrence, "kind" | "status" | "consumeRequiresCompletion">
): boolean {
  if (!isExecutableTask(task)) {
    return false;
  }
  if (task.status === "done") {
    return false;
  }
  return task.consumeRequiresCompletion || isAttentionStatus(task.status);
}

export function shouldConsumeOccurrence(
  task: Pick<TaskOccurrence, "status" | "completed" | "consumeRequiresCompletion">
): boolean {
  if (task.completed) {
    return true;
  }
  if (task.consumeRequiresCompletion) {
    return false;
  }
  return !isAttentionStatus(task.status);
}

export function normalizeTaskRecurrence(value?: string): TaskRecurrence {
  if (value === "weekly" || value === "monthly") {
    return value;
  }
  return "daily";
}

export function advanceRecurrenceDate(date: Date, recurrence: TaskRecurrence, anchorDay: number): Date {
  if (recurrence === "weekly") {
    return addDays(date, 7);
  }
  if (recurrence === "monthly") {
    return addMonthsKeepingAnchorDay(date, 1, anchorDay);
  }
  return addDays(date, 1);
}

export function addMonthsKeepingAnchorDay(date: Date, months: number, anchorDay: number): Date {
  const target = new Date(date.getFullYear(), date.getMonth() + months, 1);
  const lastDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
  target.setDate(Math.min(anchorDay, lastDay));
  return target;
}

export function detectRecurrenceFromDates(dates: string[]): TaskRecurrence {
  if (dates.length <= 1) {
    return "daily";
  }
  const first = parseDateKey(dates[0]);
  const second = parseDateKey(dates[1]);
  const diffDays = Math.round((second.getTime() - first.getTime()) / (24 * 60 * 60 * 1000));
  if (diffDays === 7) {
    return "weekly";
  }
  if (isNextMonthlyDate(dates[0], dates[1])) {
    return "monthly";
  }
  return "daily";
}

function isNextMonthlyDate(left: string, right: string): boolean {
  const leftDate = parseDateKey(left);
  const expected = addMonthsKeepingAnchorDay(leftDate, 1, leftDate.getDate());
  return toDateKey(expected) === right;
}
