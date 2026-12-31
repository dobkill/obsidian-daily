import { Task, TaskOccurrence } from "../types";
import { addDays, compareDateKeys, now, parseDateKey, toDateKey } from "../utils/date";
import {
  MAX_GENERATED_OCCURRENCES,
  addMonthsKeepingAnchorDay,
  advanceRecurrenceDate,
  isExecutableTask,
  isPermanentCount,
  shouldPostponeUncompleted
} from "./taskRules";

export type TaskExecutionProgress = {
  total: number;
  completed: number;
  remaining: number;
  completedSeries: boolean;
  isPermanent: boolean;
};

export function isCompletionGatedTask(task: Pick<Task, "kind" | "consumeRequiresCompletion">): boolean {
  return isExecutableTask(task) && task.consumeRequiresCompletion;
}

export function getEffectiveOccurrenceDates(task: Task, referenceDate: string): string[] {
  if (!shouldPostponeUncompleted(task)) {
    return [...task.occurrenceDates];
  }

  const completedDates = getCompletedOccurrenceDates(task);
  const activeDate = getPostponedActiveDate(task, referenceDate, completedDates);
  if (!activeDate) {
    return completedDates;
  }

  const progress = getTaskExecutionProgress(task, referenceDate);
  const skippedDates = new Set(
    (task.occurrenceOverrides ?? []).filter((item) => item.skipped).map((item) => item.date)
  );
  const completedSet = new Set(completedDates);
  const futureCountLimit = progress.isPermanent
    ? MAX_GENERATED_OCCURRENCES
    : Math.min(Math.max(1, progress.remaining), MAX_GENERATED_OCCURRENCES);

  const projected: string[] = [];
  let cursor = parseDateKey(activeDate);
  const anchorDay = parseDateKey(task.date).getDate();
  let safety = 0;

  while (projected.length < futureCountLimit && safety < MAX_GENERATED_OCCURRENCES * 2) {
    safety += 1;
    const key = toDateKey(cursor);
    if (task.recurrenceUntil && compareDateKeys(key, task.recurrenceUntil) > 0) {
      break;
    }
    if (!skippedDates.has(key) && !completedSet.has(key)) {
      projected.push(key);
    }
    cursor = advanceRecurrenceDate(cursor, task.recurrence, anchorDay);
  }

  return uniqueDateKeys([...completedDates, ...projected]);
}

export function getCompletionGatedActiveDate(task: Task, referenceDate: string): string | null {
  if (!shouldPostponeUncompleted(task)) {
    return null;
  }
  return getPostponedActiveDate(task, referenceDate, getCompletedOccurrenceDates(task));
}

function getPostponedActiveDate(task: Task, referenceDate: string, completedDates: string[]): string | null {
  const progress = getTaskExecutionProgress(task, referenceDate);
  if (progress.completedSeries) {
    return null;
  }

  const skippedDates = new Set(
    (task.occurrenceOverrides ?? []).filter((item) => item.skipped).map((item) => item.date)
  );
  const dueDate =
    completedDates.length === 0
      ? task.date
      : toDateKey(nextRecurrenceDateAfter(parseDateKey(completedDates[completedDates.length - 1]), task));

  let candidate = compareDateKeys(dueDate, referenceDate) < 0 ? referenceDate : dueDate;
  const anchorDay = parseDateKey(task.date).getDate();
  let safety = 0;
  while (skippedDates.has(candidate) && safety < MAX_GENERATED_OCCURRENCES) {
    safety += 1;
    candidate = toDateKey(advanceRecurrenceDate(parseDateKey(candidate), task.recurrence, anchorDay));
  }

  if (task.recurrenceUntil && compareDateKeys(candidate, task.recurrenceUntil) > 0) {
    return null;
  }
  return candidate;
}

export function isOccurrenceDateAvailable(task: Task, date: string, referenceDate: string): boolean {
  if (task.occurrenceDates.includes(date)) {
    return true;
  }
  return getEffectiveOccurrenceDates(task, referenceDate).includes(date);
}

export function getTaskExecutionProgress(
  task: Pick<
    Task,
    | "kind"
    | "status"
    | "consumeRequiresCompletion"
    | "recurrenceCount"
    | "recurrenceUntil"
    | "occurrenceDates"
    | "occurrenceStates"
  >,
  referenceDate = toDateKey(now())
): TaskExecutionProgress {
  if (!isExecutableTask(task)) {
    return { total: 0, completed: 0, remaining: 0, completedSeries: false, isPermanent: false };
  }

  const isPermanent = isPermanentCount(task.recurrenceCount);
  const rawCompleted = getCompletedOccurrenceCount(task);
  const expiredByUntil = Boolean(task.recurrenceUntil && compareDateKeys(referenceDate, task.recurrenceUntil) > 0);

  if (isPermanent) {
    if (task.status === "done" || expiredByUntil) {
      const total = Math.max(1, rawCompleted);
      return {
        total,
        completed: total,
        remaining: 0,
        completedSeries: true,
        isPermanent: true
      };
    }
    return {
      total: rawCompleted + 1,
      completed: rawCompleted,
      remaining: MAX_GENERATED_OCCURRENCES,
      completedSeries: false,
      isPermanent: true
    };
  }

  const targetTotal = shouldPostponeUncompleted(task)
    ? getExecutionTargetCount(task)
    : Math.max(1, task.occurrenceDates.length || getExecutionTargetCount(task));

  const completed = task.status === "done" && rawCompleted === 0 ? targetTotal : Math.min(targetTotal, rawCompleted);

  if (task.status === "done" || completed >= targetTotal || expiredByUntil) {
    return {
      total: targetTotal,
      completed: expiredByUntil ? completed : Math.max(completed, task.status === "done" ? targetTotal : completed),
      remaining: 0,
      completedSeries: true,
      isPermanent: false
    };
  }

  if (shouldPostponeUncompleted(task)) {
    const remaining = Math.max(0, targetTotal - completed);
    return {
      total: targetTotal,
      completed,
      remaining,
      completedSeries: remaining === 0,
      isPermanent: false
    };
  }

  // Normal "doing" task without consumeRequiresCompletion: past dates consume remaining executions
  const completedDateSet = new Set(getCompletedOccurrenceDates(task));
  const elapsedCount = task.occurrenceDates.filter(
    (date) => compareDateKeys(date, referenceDate) < 0 || completedDateSet.has(date)
  ).length;
  const remaining = Math.max(0, targetTotal - elapsedCount);

  return {
    total: targetTotal,
    completed,
    remaining,
    completedSeries: completed >= targetTotal,
    isPermanent: false
  };
}

export function appendOccurrenceDate(task: Task, date: string): Task {
  if (task.occurrenceDates.includes(date)) {
    return task;
  }
  task.occurrenceDates = uniqueDateKeys([...task.occurrenceDates, date]);
  return task;
}

export function occurrenceExecutionLabel(
  occurrence: Pick<
    TaskOccurrence,
    "kind" | "status" | "consumeRequiresCompletion" | "recurrenceCount" | "recurrenceUntil" | "completed" | "occurrenceNumber"
  >,
  seriesTask?: Task
): string | null {
  if (!isExecutableTask(occurrence)) {
    return null;
  }
  if (isPermanentCount(occurrence.recurrenceCount)) {
    const completedCount = seriesTask ? getCompletedOccurrenceCount(seriesTask) : occurrence.completed ? occurrence.occurrenceNumber : Math.max(0, occurrence.occurrenceNumber - 1);
    return completedCount > 0 ? `累计完成 ${completedCount} 次` : "永久重复";
  }
  if (seriesTask) {
    const progress = getTaskExecutionProgress(seriesTask);
    if (progress.total <= 1) {
      return null;
    }
    return `剩余 ${progress.remaining} 次`;
  }
  if (!occurrence.recurrenceCount || occurrence.recurrenceCount <= 1) {
    return null;
  }
  if (!shouldPostponeUncompleted(occurrence)) {
    return null;
  }
  const consumed = occurrence.completed ? occurrence.occurrenceNumber : Math.max(0, occurrence.occurrenceNumber - 1);
  const remaining = Math.max(0, occurrence.recurrenceCount - consumed);
  return `剩余 ${remaining} 次`;
}

function getExecutionTargetCount(task: Pick<Task, "recurrenceCount" | "occurrenceDates">): number {
  if (isPermanentCount(task.recurrenceCount)) {
    return MAX_GENERATED_OCCURRENCES;
  }
  return Math.max(1, task.recurrenceCount ?? task.occurrenceDates.length);
}

function getCompletedOccurrenceCount(task: Pick<Task, "occurrenceStates">): number {
  return getCompletedOccurrenceDates(task).length;
}

function getCompletedOccurrenceDates(task: Pick<Task, "occurrenceStates">): string[] {
  return uniqueDateKeys(task.occurrenceStates.filter((state) => Boolean(state.completedAt)).map((state) => state.date));
}

function nextRecurrenceDateAfter(reference: Date, task: Pick<Task, "date" | "recurrence">): Date {
  if (task.recurrence === "weekly") {
    const anchorWeekday = parseDateKey(task.date).getDay();
    const dayOffset = (anchorWeekday - reference.getDay() + 7) % 7 || 7;
    return addDays(reference, dayOffset);
  }
  if (task.recurrence === "monthly") {
    const anchorDay = parseDateKey(task.date).getDate();
    const sameMonth = addMonthsKeepingAnchorDay(new Date(reference.getFullYear(), reference.getMonth(), 1), 0, anchorDay);
    if (sameMonth.getTime() > reference.getTime()) {
      return sameMonth;
    }
    return addMonthsKeepingAnchorDay(reference, 1, anchorDay);
  }
  return addDays(reference, 1);
}

function uniqueDateKeys(dates: string[]): string[] {
  return [...new Set(dates)].sort(compareDateKeys);
}
