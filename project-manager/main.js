"use strict";
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/main.ts
var main_exports = {};
__export(main_exports, {
  default: () => ProjectManagementPlugin
});
module.exports = __toCommonJS(main_exports);
var import_obsidian19 = require("obsidian");

// src/storage/store.ts
var import_obsidian = require("obsidian");

// src/utils/date.ts
var DAY_MS = 24 * 60 * 60 * 1e3;
var WEEKDAY_LABELS = ["\u5468\u65E5", "\u5468\u4E00", "\u5468\u4E8C", "\u5468\u4E09", "\u5468\u56DB", "\u5468\u4E94", "\u5468\u516D"];
function pad(value) {
  return String(value).padStart(2, "0");
}
function now() {
  return /* @__PURE__ */ new Date();
}
function toDateKey(date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}
function toMonthKey(date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}`;
}
function toIsoLocal(date) {
  const tz = -date.getTimezoneOffset();
  const sign = tz >= 0 ? "+" : "-";
  const abs = Math.abs(tz);
  const hours = pad(Math.floor(abs / 60));
  const minutes = pad(abs % 60);
  return `${toDateKey(date)}T${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}${sign}${hours}:${minutes}`;
}
function formatDateTimePattern(date, pattern) {
  return pattern.replace(/YYYY/g, String(date.getFullYear())).replace(/MM/g, pad(date.getMonth() + 1)).replace(/DD/g, pad(date.getDate())).replace(/HH/g, pad(date.getHours())).replace(/mm/g, pad(date.getMinutes())).replace(/ss/g, pad(date.getSeconds()));
}
function parseDateKey(value) {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day);
}
function parseTimeToMinutes(value) {
  if (!value) {
    return null;
  }
  const match = /^(\d{2}):(\d{2})$/.exec(value);
  if (!match) {
    return null;
  }
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) {
    return null;
  }
  return hours * 60 + minutes;
}
function formatMinutesToTime(total) {
  const safe = (total % 1440 + 1440) % 1440;
  const hours = Math.floor(safe / 60);
  const minutes = safe % 60;
  return `${pad(hours)}:${pad(minutes)}`;
}
function addDays(date, days) {
  return new Date(date.getTime() + days * DAY_MS);
}
function startOfWeek(date) {
  const current = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const day = current.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  return addDays(current, diff);
}
function getWeekDates(anchor) {
  const start = startOfWeek(anchor);
  return Array.from({ length: 7 }, (_, index) => addDays(start, index));
}
function getChineseWeekday(date) {
  return WEEKDAY_LABELS[date.getDay()];
}
function compareDateKeys(a, b) {
  return a.localeCompare(b);
}
function isToday(dateKey) {
  return dateKey === toDateKey(now());
}
function isWeekend(date) {
  const day = date.getDay();
  return day === 0 || day === 6;
}

// src/domain/taskRules.ts
var SINGLE_TASK_RECURRENCE_COUNT = 1;
var PERMANENT_RECURRENCE_COUNT = 2147483647;
var PERMANENT_THRESHOLD = 1e6;
var MAX_GENERATED_OCCURRENCES = 366;
var TASK_STATUS_LABELS = {
  todo: "\u5F85\u529E",
  doing: "\u8FDB\u884C\u4E2D",
  blocked: "\u963B\u585E",
  done: "\u5DF2\u5B8C\u6210"
};
var TASK_PRIORITY_LABELS = {
  low: "\u4F4E",
  medium: "\u4E2D",
  high: "\u9AD8",
  urgent: "\u7D27\u6025"
};
var TASK_RECURRENCE_LABELS = {
  daily: "\u6BCF\u65E5\u6B64\u65F6\u91CD\u590D",
  weekly: "\u6BCF\u5468\u6B64\u65F6\u91CD\u590D",
  monthly: "\u6BCF\u6708\u6B64\u65F6\u91CD\u590D"
};
var TASK_RECURRENCE_SHORT_LABELS = {
  daily: "\u6BCF\u65E5",
  weekly: "\u6BCF\u5468",
  monthly: "\u6BCF\u6708"
};
function recurrenceLabel(recurrence) {
  return TASK_RECURRENCE_LABELS[recurrence] ?? TASK_RECURRENCE_LABELS.daily;
}
function formatTaskRecurrenceSummary(recurrence, count, until, compact = false) {
  if (isPermanentCount(count)) {
    const cycle = compact ? TASK_RECURRENCE_SHORT_LABELS[recurrence] : recurrenceLabel(recurrence);
    return compact ? `\u6C38\u4E45\xB7${cycle}` : `\u6C38\u4E45\u91CD\u590D\uFF08${cycle}\uFF09`;
  }
  if (recurrence === "daily" && count === SINGLE_TASK_RECURRENCE_COUNT && !until) {
    return "\u5355\u6B21\u4EFB\u52A1";
  }
  return compact ? TASK_RECURRENCE_SHORT_LABELS[recurrence] ?? "\u6BCF\u65E5" : recurrenceLabel(recurrence);
}
function isPermanentCount(count) {
  return typeof count === "number" && count >= PERMANENT_THRESHOLD;
}
function isSingleOccurrenceSeries(task) {
  if (task.recurrenceUntil) {
    return false;
  }
  if (task.recurrenceCount !== null && task.recurrenceCount !== void 0) {
    return task.recurrenceCount <= SINGLE_TASK_RECURRENCE_COUNT && task.occurrenceDates.length <= 1;
  }
  return task.occurrenceDates.length <= 1;
}
function statusLabel(status) {
  return TASK_STATUS_LABELS[status] ?? TASK_STATUS_LABELS.todo;
}
function priorityLabel(priority) {
  if (!priority) {
    return "\u65E0";
  }
  return TASK_PRIORITY_LABELS[priority] ?? "\u65E0";
}
function priorityTone(priority) {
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
function deriveCompositeStatus(childTasks, progressRatio) {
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
function deriveCompositePriority(childTasks) {
  const rank = {
    low: 1,
    medium: 2,
    high: 3,
    urgent: 4
  };
  let best;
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
function isCompositeKind(kind) {
  return kind === "composite";
}
function isExecutableTask(task) {
  return task.kind === "simple";
}
function isAttentionStatus(status) {
  return status === "todo" || status === "blocked";
}
function isActionableStatus(status) {
  return status === "doing";
}
function isActionableOccurrence(task) {
  return isExecutableTask(task) && isActionableStatus(task.status) && !task.completed;
}
function isAttentionOccurrence(task) {
  return isExecutableTask(task) && isAttentionStatus(task.status) && !task.completed;
}
function shouldPostponeUncompleted(task) {
  if (!isExecutableTask(task)) {
    return false;
  }
  if (task.status === "done") {
    return false;
  }
  return task.consumeRequiresCompletion || isAttentionStatus(task.status);
}
function normalizeTaskRecurrence(value) {
  if (value === "weekly" || value === "monthly") {
    return value;
  }
  return "daily";
}
function advanceRecurrenceDate(date, recurrence, anchorDay) {
  if (recurrence === "weekly") {
    return addDays(date, 7);
  }
  if (recurrence === "monthly") {
    return addMonthsKeepingAnchorDay(date, 1, anchorDay);
  }
  return addDays(date, 1);
}
function addMonthsKeepingAnchorDay(date, months, anchorDay) {
  const target = new Date(date.getFullYear(), date.getMonth() + months, 1);
  const lastDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
  target.setDate(Math.min(anchorDay, lastDay));
  return target;
}
function detectRecurrenceFromDates(dates) {
  if (dates.length <= 1) {
    return "daily";
  }
  const first = parseDateKey(dates[0]);
  const second = parseDateKey(dates[1]);
  const diffDays = Math.round((second.getTime() - first.getTime()) / (24 * 60 * 60 * 1e3));
  if (diffDays === 7) {
    return "weekly";
  }
  if (isNextMonthlyDate(dates[0], dates[1])) {
    return "monthly";
  }
  return "daily";
}
function isNextMonthlyDate(left, right) {
  const leftDate = parseDateKey(left);
  const expected = addMonthsKeepingAnchorDay(leftDate, 1, leftDate.getDate());
  return toDateKey(expected) === right;
}

// src/importExport/formattedTasks.ts
var UNASSIGNED_PROJECT_LABEL = "\u672A\u5F52\u5C5E\u9879\u76EE";
function parseFormattedTaskText(text, options) {
  const tasks = [];
  const issues = [];
  const lines = text.split(/\r?\n/);
  let currentProjectId = options.projectId;
  let currentProjectName = options.projectId ? options.projects.find((project) => project.id === options.projectId)?.name : void 0;
  let currentTask = null;
  let currentCompositeParentTitle;
  const flushCurrent = () => {
    if (currentTask) {
      tasks.push(currentTask);
      currentTask = null;
    }
  };
  lines.forEach((line, index) => {
    const raw = line;
    const projectMatch = /^\s*#项目[:：]\s*(.*?)\s*$/.exec(line);
    if (projectMatch) {
      flushCurrent();
      const projectName = projectMatch[1].trim() || UNASSIGNED_PROJECT_LABEL;
      const strictProject = options.strictProjectId ? options.projects.find((project) => project.id === options.strictProjectId) : void 0;
      if (strictProject && projectName !== strictProject.name && projectName !== strictProject.id) {
        issues.push({
          line: index + 1,
          raw,
          blocking: true,
          message: `\u5BFC\u5165\u9879\u76EE\u540D\u5FC5\u987B\u662F\u300C${strictProject.name}\u300D`
        });
        currentProjectId = strictProject.id;
        currentProjectName = strictProject.name;
        currentCompositeParentTitle = void 0;
        return;
      }
      if (projectName === UNASSIGNED_PROJECT_LABEL) {
        currentProjectId = strictProject?.id;
        currentProjectName = strictProject?.name ?? UNASSIGNED_PROJECT_LABEL;
        currentCompositeParentTitle = void 0;
        return;
      }
      const existingProject = options.projects.find((project) => project.name === projectName || project.id === projectName);
      currentProjectId = strictProject?.id ?? existingProject?.id;
      currentProjectName = strictProject?.name ?? existingProject?.name ?? projectName;
      currentCompositeParentTitle = void 0;
      return;
    }
    const plannedTaskMatch = /^(\s*)\+\s*(任务|task|组合|composite)[:：]\s*(.+)$/.exec(line);
    if (plannedTaskMatch && plannedTaskMatch[1].length === 0) {
      flushCurrent();
      try {
        const prefix = plannedTaskMatch[2].toLowerCase();
        const parsed = parseTaskLine(plannedTaskMatch[3], {
          completed: false,
          forcedKind: prefix === "\u7EC4\u5408" || prefix === "composite" ? "composite" : "simple",
          projectId: currentProjectId,
          projectName: currentProjectName,
          defaultDate: options.defaultDate,
          source: options.source
        });
        currentTask = {
          line: index + 1,
          raw,
          input: parsed.input,
          projectName: parsed.projectName,
          parentTitle: parsed.parentTitle,
          dependencyTitles: parsed.dependencyTitles,
          completionMode: parsed.completionMode,
          syntax: "planned",
          createReady: parsed.hasExplicitDate,
          hasTimeRange: parsed.hasTimeRange
        };
        currentCompositeParentTitle = currentTask.input.kind === "composite" ? currentTask.input.title : void 0;
      } catch (error) {
        issues.push({ line: index + 1, message: error instanceof Error ? error.message : "\u4EFB\u52A1\u89E3\u6790\u5931\u8D25", raw });
      }
      return;
    }
    const childTaskMatch = /^(\s{2,})\+\s*(子任务|child)[:：]\s*(.+)$/.exec(line);
    if (childTaskMatch) {
      if (!currentCompositeParentTitle) {
        issues.push({ line: index + 1, message: "\u5B50\u4EFB\u52A1\u5FC5\u987B\u5199\u5728\u7EC4\u5408\u4EFB\u52A1\u4E0B\u65B9", raw, blocking: true });
        return;
      }
      flushCurrent();
      try {
        const parsed = parseTaskLine(childTaskMatch[3], {
          completed: false,
          forcedKind: "simple",
          parentTitle: currentCompositeParentTitle,
          projectId: currentProjectId,
          projectName: currentProjectName,
          defaultDate: options.defaultDate,
          source: options.source
        });
        currentTask = {
          line: index + 1,
          raw,
          input: parsed.input,
          projectName: parsed.projectName,
          parentTitle: parsed.parentTitle,
          dependencyTitles: parsed.dependencyTitles,
          completionMode: parsed.completionMode,
          syntax: "planned",
          createReady: parsed.hasExplicitDate,
          hasTimeRange: parsed.hasTimeRange
        };
      } catch (error) {
        issues.push({ line: index + 1, message: error instanceof Error ? error.message : "\u4EFB\u52A1\u89E3\u6790\u5931\u8D25", raw });
      }
      return;
    }
    const taskMatch = /^(\s*)-\s+\[( |x|X)\]\s+(.+)$/.exec(line);
    if (taskMatch && taskMatch[1].length === 0) {
      flushCurrent();
      try {
        const parsed = parseTaskLine(taskMatch[3], {
          completed: taskMatch[2].toLowerCase() === "x",
          projectId: currentProjectId,
          projectName: currentProjectName,
          defaultDate: options.defaultDate,
          source: options.source
        });
        currentTask = {
          line: index + 1,
          raw,
          input: parsed.input,
          projectName: parsed.projectName,
          parentTitle: parsed.parentTitle,
          dependencyTitles: parsed.dependencyTitles,
          completionMode: parsed.completionMode,
          syntax: "minimal",
          createReady: false,
          hasTimeRange: parsed.hasTimeRange
        };
        currentCompositeParentTitle = void 0;
      } catch (error) {
        issues.push({ line: index + 1, message: error instanceof Error ? error.message : "\u4EFB\u52A1\u89E3\u6790\u5931\u8D25", raw });
      }
      return;
    }
    const subtaskMatch = /^\s{2,}-\s+(.+)$/.exec(line);
    if (subtaskMatch && currentTask) {
      issues.push({ line: index + 1, message: "\u7EC4\u5408\u4EFB\u52A1\u4E0D\u518D\u652F\u6301\u8F7B\u91CF\u9879\uFF0C\u8BF7\u6539\u7528\u300C  + \u5B50\u4EFB\u52A1\uFF1A...\u300D", raw, blocking: true });
      return;
    }
    const descriptionMatch = /^\s{2,}>\s?(.*)$/.exec(line);
    if (descriptionMatch && currentTask) {
      currentTask.input.description = [currentTask.input.description, descriptionMatch[1]].filter(Boolean).join("\n");
      return;
    }
    if (line.trim()) {
      issues.push({ line: index + 1, message: "\u65E0\u6CD5\u8BC6\u522B\u7684\u884C", raw });
    }
  });
  flushCurrent();
  return { tasks, issues };
}
function renderTaskSeriesForExport(task, options = {}) {
  const parts = buildFormattedTaskParts(task, {
    includeKind: false,
    dependencyTitleForId: options.dependencyTitleForId
  });
  const prefix = options.child ? "  + \u5B50\u4EFB\u52A1" : task.kind === "composite" ? "+ \u7EC4\u5408" : "+ \u4EFB\u52A1";
  return `${prefix}\uFF1A${parts.join(" ")}`.trimEnd();
}
function renderDescriptionForExport(description) {
  const trimmed = description?.trim();
  if (!trimmed) {
    return [];
  }
  return trimmed.split(/\r?\n/).map((line) => `  > ${line}`);
}
function extractProjectTaskBlocks(text) {
  const blocks = [...text.matchAll(/<!--\s*pm:start\s*-->([\s\S]*?)<!--\s*pm:end\s*-->/g)].map((match) => match[1].trim());
  return blocks.length > 0 ? blocks.join("\n") : "";
}
function parseTaskLine(rawTitle, context) {
  let title = rawTitle.trim();
  const dateMatch = /@(\d{4}-\d{2}-\d{2})(?:\s+(\d{2}:\d{2})-(\d{2}:\d{2}))?/.exec(title);
  const kindMatch = /\b(?:kind|type):(simple|composite)\b/.exec(title);
  const repeatMatch = /\brepeat:(daily|weekly|monthly)\b/.exec(title);
  const countMatch = /\bcount:(\d+)\b/.exec(title);
  const untilMatch = /\buntil:(\d{4}-\d{2}-\d{2})\b/.exec(title);
  const datesMatch = /\bdates:((?:\d{4}-\d{2}-\d{2})(?:,\d{4}-\d{2}-\d{2})*)\b/.exec(title);
  const statusMatch = /\bstatus:(todo|doing|blocked|done)\b/.exec(title);
  const finishMatch = /\bfinish:(today|series)\b/.exec(title);
  const priorityMatch = /!(low|medium|high|urgent)\b/.exec(title);
  const boardMatch = /\bboard:(todo|doing|blocked|done)(?::(-?\d+))?\b/.exec(title);
  const ganttMatch = /\bgantt:([^\s]+)/.exec(title);
  const mindmapMatch = /\bmindmap:([^\s]+)/.exec(title);
  const parentMatch = /\bparent:([^\s]+)/.exec(title);
  const depsMatch = /\bdeps:([^\s]+)/.exec(title);
  const tags = [];
  const customDates = datesMatch?.[1].split(",").filter(Boolean) ?? [];
  const viewState = buildViewStatePatchFromTokens({
    status: statusMatch?.[1] ?? (context.completed ? "done" : "todo"),
    board: boardMatch?.[1],
    boardOrder: boardMatch?.[2] ? Number(boardMatch[2]) : void 0,
    gantt: ganttMatch?.[1],
    mindmap: mindmapMatch?.[1]
  });
  const parentTitle = context.parentTitle ?? (parentMatch ? decodeReferenceToken(parentMatch[1]) : void 0);
  const dependencyTitles = depsMatch ? depsMatch[1].split("|").map(decodeReferenceToken).filter(Boolean) : [];
  title = title.replace(/@\d{4}-\d{2}-\d{2}(?:\s+\d{2}:\d{2}-\d{2}:\d{2})?/g, "").replace(/\b(?:kind|type):(simple|composite)\b/g, "").replace(/\brepeat:(daily|weekly|monthly)\b/g, "").replace(/\bcount:\d+\b/g, "").replace(/\buntil:\d{4}-\d{2}-\d{2}\b/g, "").replace(/\bdates:(?:\d{4}-\d{2}-\d{2})(?:,\d{4}-\d{2}-\d{2})*\b/g, "").replace(/\bstatus:(todo|doing|blocked|done)\b/g, "").replace(/\bfinish:(today|series)\b/g, "").replace(/\bboard:(todo|doing|blocked|done)(?::[-]?\d+)?\b/g, "").replace(/\bgantt:[^\s]+/g, "").replace(/\bmindmap:[^\s]+/g, "").replace(/\bparent:[^\s]+/g, "").replace(/\bdeps:[^\s]+/g, "").replace(/!(low|medium|high|urgent)\b/g, "").replace(/#[^\s#]+/g, "").trim();
  if (!title) {
    throw new Error("\u4EFB\u52A1\u6807\u9898\u4E0D\u80FD\u4E3A\u7A7A");
  }
  return {
    input: {
      kind: kindMatch?.[1] ?? context.forcedKind ?? "simple",
      title,
      projectId: context.projectId,
      date: dateMatch?.[1] ?? customDates[0] ?? context.defaultDate,
      startTime: dateMatch?.[2],
      endTime: dateMatch?.[3],
      recurrence: repeatMatch?.[1] ?? "daily",
      recurrenceCount: countMatch ? Number(countMatch[1]) : untilMatch ? null : SINGLE_TASK_RECURRENCE_COUNT,
      recurrenceUntil: untilMatch?.[1] ?? null,
      occurrenceDates: customDates.length > 0 ? customDates : void 0,
      status: statusMatch?.[1] ?? (context.completed ? "done" : "todo"),
      priority: priorityMatch?.[1],
      tags,
      viewState,
      sourceLinks: context.source ? [context.source] : [],
      completed: context.completed
    },
    projectName: context.projectName,
    parentTitle,
    dependencyTitles,
    completionMode: context.completed ? finishMatch?.[1] ?? "today" : "pending",
    hasExplicitDate: Boolean(dateMatch?.[1]),
    hasTimeRange: Boolean(dateMatch?.[2] && dateMatch?.[3])
  };
}
function buildFormattedTaskParts(task, options = {}) {
  const parts = [task.title];
  if (options.includeKind !== false) {
    parts.push(`kind:${task.kind}`);
  }
  parts.push(`@${task.date}${task.startTime && task.endTime ? ` ${task.startTime}-${task.endTime}` : ""}`);
  if (task.priority) {
    parts.push(`!${task.priority}`);
  }
  if (task.kind !== "composite") {
    parts.push(`status:${task.status}`);
  }
  if (task.kind !== "composite" && !(task.recurrence === "daily" && task.recurrenceCount === SINGLE_TASK_RECURRENCE_COUNT && !task.recurrenceUntil)) {
    parts.push(`repeat:${task.recurrence}`);
  }
  if (task.kind !== "composite" && task.recurrenceCount && task.recurrenceCount !== SINGLE_TASK_RECURRENCE_COUNT) {
    parts.push(`count:${task.recurrenceCount}`);
  }
  if (task.kind !== "composite" && task.recurrenceUntil) {
    parts.push(`until:${task.recurrenceUntil}`);
  }
  if (task.viewState) {
    parts.push(`board:${task.viewState.board.columnId}:${task.viewState.board.order}`);
    const ganttParts = [`order=${task.viewState.gantt.rowOrder}`];
    if (task.viewState.gantt.locked) {
      ganttParts.push("locked");
    }
    if (task.viewState.gantt.milestone) {
      ganttParts.push("milestone");
    }
    parts.push(`gantt:${ganttParts.join(",")}`);
    const dependencyTitles = task.viewState.gantt.dependencyIds.map((id) => options.dependencyTitleForId?.(id)).filter((title) => Boolean(title));
    if (dependencyTitles.length > 0) {
      parts.push(`deps:${dependencyTitles.map(encodeReferenceToken).join("|")}`);
    }
    const mindmapParts = [
      `order=${task.viewState.mindmap.childOrder}`,
      task.viewState.mindmap.expanded ? "expanded" : "collapsed"
    ];
    if (Number.isFinite(task.viewState.mindmap.x)) {
      mindmapParts.push(`x=${task.viewState.mindmap.x}`);
    }
    if (Number.isFinite(task.viewState.mindmap.y)) {
      mindmapParts.push(`y=${task.viewState.mindmap.y}`);
    }
    parts.push(`mindmap:${mindmapParts.join(",")}`);
  }
  return parts;
}
function buildViewStatePatchFromTokens(input) {
  const viewState = {
    board: {
      columnId: input.board ?? input.status,
      order: Number.isFinite(input.boardOrder) ? input.boardOrder : 0
    }
  };
  if (input.gantt) {
    const parts = input.gantt.split(",").map((part) => part.trim()).filter(Boolean);
    const orderPart = parts.find((part) => part.startsWith("order="));
    viewState.gantt = {
      rowOrder: orderPart ? Number(orderPart.slice("order=".length)) || 0 : 0,
      dependencyIds: [],
      locked: parts.includes("locked"),
      milestone: parts.includes("milestone")
    };
  }
  if (input.mindmap) {
    const parts = input.mindmap.split(",").map((part) => part.trim()).filter(Boolean);
    const orderPart = parts.find((part) => part.startsWith("order="));
    const xPart = parts.find((part) => part.startsWith("x="));
    const yPart = parts.find((part) => part.startsWith("y="));
    const x = xPart ? Number(xPart.slice("x=".length)) : void 0;
    const y = yPart ? Number(yPart.slice("y=".length)) : void 0;
    viewState.mindmap = {
      parentTaskId: null,
      childOrder: orderPart ? Number(orderPart.slice("order=".length)) || 0 : 0,
      expanded: !parts.includes("collapsed"),
      x: Number.isFinite(x) ? x : void 0,
      y: Number.isFinite(y) ? y : void 0
    };
  }
  return viewState;
}
function encodeReferenceToken(value) {
  return encodeURIComponent(value.trim());
}
function decodeReferenceToken(value) {
  try {
    return decodeURIComponent(value).trim();
  } catch {
    return value.trim();
  }
}

// src/importExport/dataMigration.ts
var DATA_MIGRATION_SCHEMA = "obsidian-project-management/data-migration";
var DATA_MIGRATION_VERSION = 2;
var DATA_MIGRATION_FENCE = "pm-data-migration-json";
function buildDataMigrationJson(input) {
  const payload = {
    schema: DATA_MIGRATION_SCHEMA,
    version: DATA_MIGRATION_VERSION,
    exportedAt: input.exportedAt,
    projects: input.projects,
    progressPages: input.progressPages,
    tasks: input.tasks.map(taskToDataMigrationRecord)
  };
  return JSON.stringify(payload, null, 2);
}
function parseDataMigrationText(text) {
  const match = findDataMigrationJson(text);
  if (!match) {
    if (text.includes(DATA_MIGRATION_SCHEMA) || text.includes(DATA_MIGRATION_FENCE)) {
      return {
        kind: "invalid",
        issues: [{ line: 1, raw: firstNonEmptyLine(text), message: "\u6570\u636E\u8FC1\u79FB JSON \u683C\u5F0F\u4E0D\u5B8C\u6574\u6216\u4EE3\u7801\u5757\u6807\u8BB0\u9519\u8BEF", blocking: true }]
      };
    }
    return { kind: "none" };
  }
  try {
    const parsed = JSON.parse(match.content);
    if (!isDataMigrationPackage(parsed)) {
      throw new Error("JSON \u7ED3\u6784\u4E0D\u7B26\u5408\u6570\u636E\u8FC1\u79FB\u683C\u5F0F");
    }
    if (parsed.schema !== DATA_MIGRATION_SCHEMA) {
      throw new Error("\u6570\u636E\u8FC1\u79FB schema \u4E0D\u5339\u914D");
    }
    if (parsed.version !== DATA_MIGRATION_VERSION) {
      throw new Error(`\u4E0D\u652F\u6301\u7684\u6570\u636E\u8FC1\u79FB\u7248\u672C\uFF1A${parsed.version}`);
    }
    return { kind: "package", package: parsed };
  } catch (error) {
    return {
      kind: "invalid",
      issues: [
        {
          line: match.line,
          raw: firstNonEmptyLine(match.content),
          message: error instanceof Error ? error.message : "\u6570\u636E\u8FC1\u79FB JSON \u89E3\u6790\u5931\u8D25",
          blocking: true
        }
      ]
    };
  }
}
function summarizeDataMigrationPackage(records) {
  const tasks = records.tasks.map(dataMigrationRecordToTask);
  return {
    version: records.version,
    exportedAt: records.exportedAt,
    projects: records.projects.length,
    progressPages: records.progressPages.length,
    tasks: records.tasks.length,
    occurrences: tasks.reduce((count, task) => count + task.occurrenceDates.length, 0),
    compositeTasks: tasks.filter((task) => task.kind === "composite").length,
    mindmapLinks: tasks.filter((task) => Boolean(task.viewState?.mindmap?.parentTaskId)).length,
    ganttDependencies: tasks.reduce((count, task) => count + (task.viewState?.gantt?.dependencyIds?.length ?? 0), 0),
    mindmapComments: tasks.reduce((count, task) => count + task.mindmapComments.length, 0),
    taskNotes: tasks.reduce((count, task) => count + task.notes.length, 0),
    sourceLinks: tasks.reduce((count, task) => count + task.sourceLinks.length, 0),
    occurrenceStates: tasks.reduce((count, task) => count + task.occurrenceStates.length, 0),
    occurrenceOverrides: tasks.reduce((count, task) => count + task.occurrenceOverrides.length, 0)
  };
}
function dataMigrationPackageToTasks(records) {
  return records.tasks.map(dataMigrationRecordToTask);
}
function buildDataMigrationProjectPlan(projects, existingProjects) {
  const projectIdBySourceId = /* @__PURE__ */ new Map();
  const newProjectNames = [];
  const projectByTargetId = /* @__PURE__ */ new Map();
  projects.forEach((project) => {
    const existing = existingProjects.find((candidate) => candidate.id === project.id) ?? existingProjects.find((candidate) => candidate.name === project.name);
    const targetId = existing?.id ?? project.id;
    projectIdBySourceId.set(project.id, targetId);
    if (!existing) {
      newProjectNames.push(project.name);
    }
    projectByTargetId.set(targetId, { ...project, id: targetId });
  });
  return {
    projectIdBySourceId,
    projects: [...projectByTargetId.values()],
    newProjectNames
  };
}
function buildDataMigrationTaskPlan(tasks, existingTasks, projectIdBySourceId) {
  const taskIdBySourceId = /* @__PURE__ */ new Map();
  const matchedTargetIds = /* @__PURE__ */ new Set();
  const replacedTaskIds = [];
  let createCount = 0;
  let overwriteCount = 0;
  tasks.forEach((task) => {
    const projectId = task.projectId ? projectIdBySourceId.get(task.projectId) ?? task.projectId : void 0;
    const existingById = existingTasks.find((candidate) => candidate.id === task.id);
    const existingByIdentity = existingById ? void 0 : findTaskByMigrationIdentity(existingTasks, task.title, projectId, task.date);
    const existing = existingById ?? existingByIdentity;
    const targetId = existing && !matchedTargetIds.has(existing.id) ? existing.id : task.id;
    taskIdBySourceId.set(task.id, targetId);
    if (existing && targetId === existing.id) {
      matchedTargetIds.add(existing.id);
      replacedTaskIds.push(existing.id);
      overwriteCount += 1;
    } else {
      createCount += 1;
    }
  });
  return {
    taskIdBySourceId,
    tasks,
    replacedTaskIds,
    createCount,
    overwriteCount
  };
}
function findTaskByMigrationIdentity(tasks, title, projectId, date) {
  return tasks.filter((task) => normalizeImportIdentity(task.title) === normalizeImportIdentity(title) && (task.projectId ?? void 0) === projectId).find((task) => task.occurrenceDates.includes(date));
}
function taskToDataMigrationImportInput(task, projectId) {
  return {
    kind: task.kind,
    title: task.title,
    description: task.description,
    projectId,
    status: task.status,
    priority: task.priority,
    tags: [...task.tags],
    date: task.date,
    startTime: task.startTime,
    endTime: task.endTime,
    recurrence: task.recurrence,
    recurrenceCount: task.recurrenceCount ?? null,
    recurrenceUntil: task.recurrenceUntil ?? null,
    consumeRequiresCompletion: task.consumeRequiresCompletion,
    occurrenceDates: [...task.occurrenceDates],
    completedOccurrenceDates: task.occurrenceStates.filter((state) => Boolean(state.completedAt)).map((state) => state.date),
    occurrenceOverrides: task.occurrenceOverrides.map((override) => ({ ...override })),
    subtasks: [],
    viewState: cloneViewState(task.viewState),
    sourceLinks: task.sourceLinks.map((source) => ({ ...source })),
    notes: task.notes.map((note) => ({ ...note })),
    mindmapComments: task.mindmapComments.map((comment) => ({ ...comment })),
    completed: isTaskFullyCompleted(task)
  };
}
function remapDataMigrationProgressPages(pages, projectIdBySourceId, existingPages) {
  const pageByTargetId = /* @__PURE__ */ new Map();
  pages.forEach((page) => {
    const projectId = projectIdBySourceId.get(page.projectId) ?? page.projectId;
    const existing = existingPages.find((candidate) => candidate.id === page.id) ?? existingPages.find((candidate) => candidate.projectId === projectId);
    const id = existing?.id ?? page.id;
    pageByTargetId.set(id, {
      ...page,
      id,
      projectId,
      columnOrder: [...page.columnOrder]
    });
  });
  return [...pageByTargetId.values()];
}
function remapDataMigrationTask(task, taskIdBySourceId, projectIdBySourceId) {
  const id = taskIdBySourceId.get(task.id) ?? task.id;
  const projectId = task.projectId ? projectIdBySourceId.get(task.projectId) ?? task.projectId : void 0;
  return {
    ...task,
    id,
    projectId,
    tags: [...task.tags],
    subtasks: [],
    occurrenceDates: [...task.occurrenceDates],
    occurrenceStates: task.occurrenceStates.map((state) => ({
      ...state,
      completedSubtaskIds: [...state.completedSubtaskIds ?? []]
    })),
    occurrenceOverrides: task.occurrenceOverrides.map((override) => ({ ...override })),
    viewState: remapDataMigrationViewState(task.viewState, taskIdBySourceId),
    sourceLinks: task.sourceLinks.map((source) => ({ ...source })),
    notes: task.notes.map((note) => ({ ...note })),
    mindmapComments: task.mindmapComments.map((comment) => ({ ...comment, taskId: id }))
  };
}
function taskToDataMigrationRecord(task) {
  const status = task.status ?? "todo";
  const recurrence = task.recurrence ?? "daily";
  const record = {
    id: task.id,
    title: task.title,
    date: task.date,
    createdAt: task.createdAt,
    updatedAt: task.updatedAt,
    revision: task.revision
  };
  if (task.kind !== "simple") {
    record.kind = task.kind;
  }
  if (task.description?.trim()) {
    record.description = task.description;
  }
  if (task.projectId) {
    record.projectId = task.projectId;
  }
  if (status !== "todo") {
    record.status = status;
  }
  if (task.priority) {
    record.priority = task.priority;
  }
  if (task.tags.length > 0) {
    record.tags = [...task.tags];
  }
  if (task.startTime) {
    record.startTime = task.startTime;
  }
  if (task.endTime) {
    record.endTime = task.endTime;
  }
  if (task.kind !== "composite" && !(recurrence === "daily" && task.recurrenceCount === SINGLE_TASK_RECURRENCE_COUNT && !task.recurrenceUntil)) {
    record.recurrence = recurrence;
  }
  if (task.kind !== "composite" && task.recurrenceCount !== null && task.recurrenceCount !== void 0) {
    record.recurrenceCount = task.recurrenceCount;
  }
  if (task.kind !== "composite" && task.recurrenceUntil) {
    record.recurrenceUntil = task.recurrenceUntil;
  }
  if (task.kind !== "composite" && task.consumeRequiresCompletion) {
    record.consumeRequiresCompletion = true;
  }
  const occurrencePlan = buildOccurrencePlan(task);
  if (occurrencePlan) {
    record.occurrencePlan = occurrencePlan;
  }
  if (task.occurrenceStates.length > 0) {
    record.occurrenceStates = task.occurrenceStates.map((state) => ({
      ...state,
      completedSubtaskIds: [...state.completedSubtaskIds ?? []]
    }));
  }
  if (task.occurrenceOverrides.length > 0) {
    record.occurrenceOverrides = task.occurrenceOverrides.map((override) => ({ ...override }));
  }
  if (!isDefaultViewState(task.viewState, status)) {
    record.viewState = cloneViewState(task.viewState);
  }
  if (task.sourceLinks.length > 0) {
    record.sourceLinks = task.sourceLinks.map((source) => ({ ...source }));
  }
  if (task.notes.length > 0) {
    record.notes = task.notes.map((note) => ({ ...note }));
  }
  if (task.mindmapComments.length > 0) {
    record.mindmapComments = task.mindmapComments.map((comment) => ({ ...comment }));
  }
  return record;
}
function dataMigrationRecordToTask(record) {
  const kind = record.kind === "composite" ? "composite" : "simple";
  const status = normalizeTaskStatus(record.status);
  const recurrence = normalizeTaskRecurrence2(record.recurrence, record.occurrencePlan);
  const occurrenceDates = buildOccurrenceDatesFromRecord(record, recurrence);
  const date = occurrenceDates[0] ?? record.date;
  return {
    id: record.id,
    kind,
    title: record.title,
    description: record.description ?? "",
    projectId: record.projectId,
    status: kind === "composite" ? "todo" : status,
    priority: kind === "composite" ? void 0 : normalizeTaskPriority(record.priority),
    tags: kind === "composite" ? [] : [...record.tags ?? []],
    date,
    startTime: record.startTime,
    endTime: record.endTime,
    recurrence,
    recurrenceCount: kind === "composite" ? SINGLE_TASK_RECURRENCE_COUNT : record.recurrenceCount ?? null,
    recurrenceUntil: kind === "composite" ? null : record.recurrenceUntil ?? null,
    consumeRequiresCompletion: kind === "composite" ? false : Boolean(record.consumeRequiresCompletion),
    subtasks: [],
    occurrenceDates,
    occurrenceStates: (record.occurrenceStates ?? []).map((state) => ({
      ...state,
      completedSubtaskIds: [...state.completedSubtaskIds ?? []]
    })),
    occurrenceOverrides: (record.occurrenceOverrides ?? []).map((override) => ({ ...override })),
    viewState: mergeViewState(record.viewState, kind === "composite" ? "todo" : status),
    sourceLinks: (record.sourceLinks ?? []).map((source) => ({ ...source })),
    notes: (record.notes ?? []).map((note) => ({ ...note })),
    mindmapComments: (record.mindmapComments ?? []).map((comment) => ({ ...comment })),
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
    revision: record.revision ?? 1
  };
}
function buildOccurrencePlan(task) {
  const actualDates = normalizeDateList(task.occurrenceDates);
  const generatedDates = generateRecurrenceDates({
    date: task.date,
    recurrence: task.recurrence,
    recurrenceCount: task.recurrenceCount ?? null,
    recurrenceUntil: task.recurrenceUntil ?? null
  });
  if (sameDateList(actualDates, generatedDates)) {
    return void 0;
  }
  const actual = new Set(actualDates);
  const generated = new Set(generatedDates);
  const exclude = generatedDates.filter((date) => !actual.has(date));
  const include = actualDates.filter((date) => !generated.has(date));
  const plan = { source: "recurrence" };
  if (exclude.length > 0) {
    plan.exclude = packDateSet(exclude);
  }
  if (include.length > 0) {
    plan.include = packDateSet(include);
  }
  return plan.exclude || plan.include ? plan : void 0;
}
function buildOccurrenceDatesFromRecord(record, recurrence) {
  const plan = record.occurrencePlan;
  if (plan?.source === "dates") {
    return expandDateSet(plan);
  }
  const generated = generateRecurrenceDates({
    date: record.date,
    recurrence,
    recurrenceCount: record.recurrenceCount ?? null,
    recurrenceUntil: record.recurrenceUntil ?? null
  });
  if (plan?.source !== "recurrence") {
    return generated;
  }
  const exclude = new Set(plan.exclude ? expandDateSet(plan.exclude) : []);
  const include = plan.include ? expandDateSet(plan.include) : [];
  return normalizeDateList([...generated.filter((date) => !exclude.has(date)), ...include]);
}
function generateRecurrenceDates(input) {
  const recurrence = normalizeTaskRecurrence(input.recurrence);
  const countLimit = Math.min(input.recurrenceCount ?? MAX_GENERATED_OCCURRENCES, MAX_GENERATED_OCCURRENCES);
  const until = input.recurrenceUntil ?? null;
  const dates = [];
  let cursor = parseDateKey(input.date);
  const anchorDay = cursor.getDate();
  let createdCount = 0;
  while (true) {
    const dateKey = toDateKey(cursor);
    if (until && compareDateKeys(dateKey, until) > 0) {
      break;
    }
    if (createdCount >= countLimit) {
      break;
    }
    dates.push(dateKey);
    createdCount += 1;
    cursor = advanceRecurrenceDate(cursor, recurrence, anchorDay);
  }
  return dates.length > 0 ? dates : [input.date];
}
function packDateSet(dates) {
  const normalized = normalizeDateList(dates);
  const singles = [];
  const ranges = [];
  let index = 0;
  while (index < normalized.length) {
    const dailyRun = collectDateRun(normalized, index, 1);
    if (dailyRun.length >= 3) {
      ranges.push({ from: dailyRun[0], to: dailyRun[dailyRun.length - 1], every: "day" });
      index += dailyRun.length;
      continue;
    }
    const weeklyRun = collectDateRun(normalized, index, 7);
    if (weeklyRun.length >= 3) {
      ranges.push({ from: weeklyRun[0], to: weeklyRun[weeklyRun.length - 1], every: "week" });
      index += weeklyRun.length;
      continue;
    }
    singles.push(normalized[index]);
    index += 1;
  }
  return {
    ...singles.length > 0 ? { dates: singles } : {},
    ...ranges.length > 0 ? { ranges } : {}
  };
}
function collectDateRun(dates, startIndex, stepDays) {
  const run = [dates[startIndex]];
  let cursor = parseDateKey(dates[startIndex]);
  for (let index = startIndex + 1; index < dates.length; index += 1) {
    cursor = addDays(cursor, stepDays);
    const expected = toDateKey(cursor);
    if (dates[index] !== expected) {
      break;
    }
    run.push(dates[index]);
  }
  return run;
}
function expandDateSet(set) {
  const dates = [...set.dates ?? []];
  (set.ranges ?? []).forEach((range) => {
    let cursor = parseDateKey(range.from);
    const step = range.every === "week" ? 7 : 1;
    while (compareDateKeys(toDateKey(cursor), range.to) <= 0) {
      dates.push(toDateKey(cursor));
      cursor = addDays(cursor, step);
    }
  });
  return normalizeDateList(dates);
}
function normalizeDateList(dates) {
  return [...new Set(dates.filter((date) => /^\d{4}-\d{2}-\d{2}$/.test(date)))].sort(compareDateKeys);
}
function sameDateList(left, right) {
  return left.length === right.length && left.every((date, index) => date === right[index]);
}
function normalizeTaskRecurrence2(value, occurrencePlan) {
  return normalizeTaskRecurrence(value);
}
function normalizeTaskStatus(value) {
  return value === "doing" || value === "blocked" || value === "done" ? value : "todo";
}
function normalizeTaskPriority(value) {
  if (value === "low" || value === "medium" || value === "high" || value === "urgent") {
    return value;
  }
  return void 0;
}
function defaultTaskViewState(status) {
  return {
    board: {
      columnId: status,
      order: 0
    },
    gantt: {
      rowOrder: 0,
      dependencyIds: [],
      locked: false,
      milestone: false
    },
    mindmap: {
      parentTaskId: null,
      childOrder: 0,
      expanded: true
    }
  };
}
function mergeViewState(patch, status) {
  const base = defaultTaskViewState(status);
  return {
    board: {
      columnId: patch?.board?.columnId ?? base.board.columnId,
      order: patch?.board?.order ?? base.board.order
    },
    gantt: {
      rowOrder: patch?.gantt?.rowOrder ?? base.gantt.rowOrder,
      dependencyIds: [...patch?.gantt?.dependencyIds ?? base.gantt.dependencyIds],
      locked: patch?.gantt?.locked ?? base.gantt.locked,
      milestone: patch?.gantt?.milestone ?? base.gantt.milestone
    },
    mindmap: {
      parentTaskId: patch?.mindmap?.parentTaskId === void 0 ? base.mindmap.parentTaskId : patch.mindmap.parentTaskId,
      childOrder: patch?.mindmap?.childOrder ?? base.mindmap.childOrder,
      expanded: patch?.mindmap?.expanded ?? base.mindmap.expanded,
      x: patch?.mindmap?.x,
      y: patch?.mindmap?.y
    }
  };
}
function isDefaultViewState(viewState, status) {
  const base = defaultTaskViewState(status);
  return viewState.board.columnId === base.board.columnId && viewState.board.order === base.board.order && viewState.gantt.rowOrder === base.gantt.rowOrder && viewState.gantt.dependencyIds.length === 0 && viewState.gantt.locked === base.gantt.locked && viewState.gantt.milestone === base.gantt.milestone && (viewState.mindmap.parentTaskId ?? null) === base.mindmap.parentTaskId && viewState.mindmap.childOrder === base.mindmap.childOrder && viewState.mindmap.expanded === base.mindmap.expanded && viewState.mindmap.x === void 0 && viewState.mindmap.y === void 0;
}
function cloneViewState(viewState) {
  return {
    board: { ...viewState.board },
    gantt: {
      ...viewState.gantt,
      dependencyIds: [...viewState.gantt.dependencyIds]
    },
    mindmap: { ...viewState.mindmap }
  };
}
function remapDataMigrationViewState(viewState, taskIdBySourceId) {
  const parentTaskId = viewState.mindmap.parentTaskId ?? null;
  return {
    board: {
      ...viewState.board
    },
    gantt: {
      ...viewState.gantt,
      dependencyIds: viewState.gantt.dependencyIds.map((id) => taskIdBySourceId.get(id) ?? id)
    },
    mindmap: {
      ...viewState.mindmap,
      parentTaskId: parentTaskId ? taskIdBySourceId.get(parentTaskId) ?? parentTaskId : parentTaskId
    }
  };
}
function isTaskFullyCompleted(task) {
  return task.occurrenceDates.every((date) => isOccurrenceCompleted(task, date));
}
function isOccurrenceCompleted(task, date) {
  const state = task.occurrenceStates.find((item) => item.date === date);
  if (task.kind === "simple") {
    return Boolean(state);
  }
  if (task.subtasks.length === 0) {
    return Boolean(state?.completedAt);
  }
  const completedIds = new Set(state?.completedSubtaskIds ?? []);
  return task.subtasks.every((subtask) => completedIds.has(subtask.id));
}
function normalizeImportIdentity(value) {
  return value.trim().replace(/\s+/g, " ").toLocaleLowerCase("zh-Hans-CN");
}
function findDataMigrationJson(text) {
  const trimmed = text.trim();
  if (trimmed.startsWith("{") && trimmed.endsWith("}")) {
    return { content: trimmed, line: 1 };
  }
  const fence = new RegExp("```\\s*" + DATA_MIGRATION_FENCE + "\\s*\\r?\\n([\\s\\S]*?)```", "i");
  const match = fence.exec(text);
  if (!match) {
    return null;
  }
  const before = text.slice(0, match.index);
  return {
    content: match[1].trim(),
    line: before.split(/\r?\n/).length
  };
}
function firstNonEmptyLine(text) {
  return text.split(/\r?\n/).find((line) => line.trim())?.trim() ?? "";
}
function isDataMigrationPackage(value) {
  return isRecord(value) && value.schema === DATA_MIGRATION_SCHEMA && value.version === DATA_MIGRATION_VERSION && typeof value.exportedAt === "string" && Array.isArray(value.projects) && value.projects.every(isProjectRecord) && Array.isArray(value.progressPages) && value.progressPages.every(isProgressPageRecord) && Array.isArray(value.tasks) && value.tasks.every(isDataMigrationTaskRecord);
}
function isProjectRecord(value) {
  return isRecord(value) && typeof value.id === "string" && typeof value.name === "string" && typeof value.status === "string" && typeof value.createdAt === "string" && typeof value.updatedAt === "string";
}
function isProgressPageRecord(value) {
  return isRecord(value) && typeof value.id === "string" && typeof value.projectId === "string" && typeof value.name === "string" && Array.isArray(value.columnOrder) && value.columnOrder.every((item) => typeof item === "string");
}
function isDataMigrationTaskRecord(value) {
  if (!isRecord(value)) {
    return false;
  }
  return typeof value.id === "string" && typeof value.title === "string" && typeof value.date === "string" && typeof value.createdAt === "string" && typeof value.updatedAt === "string" && (value.kind === void 0 || value.kind === "simple" || value.kind === "composite") && (value.status === void 0 || ["todo", "doing", "blocked", "done"].includes(String(value.status))) && (value.recurrence === void 0 || ["daily", "weekly", "monthly"].includes(String(value.recurrence))) && (value.tags === void 0 || Array.isArray(value.tags) && value.tags.every((tag) => typeof tag === "string")) && (value.subtasks === void 0 || Array.isArray(value.subtasks) && value.subtasks.every(isTaskSubtaskRecord)) && (value.occurrenceStates === void 0 || Array.isArray(value.occurrenceStates) && value.occurrenceStates.every(isOccurrenceStateRecord)) && (value.occurrenceOverrides === void 0 || Array.isArray(value.occurrenceOverrides) && value.occurrenceOverrides.every(isOccurrenceOverrideRecord)) && (value.mindmapComments === void 0 || Array.isArray(value.mindmapComments) && value.mindmapComments.every(isMindmapCommentRecord)) && (value.sourceLinks === void 0 || Array.isArray(value.sourceLinks)) && (value.notes === void 0 || Array.isArray(value.notes)) && (value.viewState === void 0 || isRecord(value.viewState)) && (value.occurrencePlan === void 0 || isOccurrencePlanRecord(value.occurrencePlan));
}
function isTaskSubtaskRecord(value) {
  return isRecord(value) && typeof value.id === "string" && typeof value.title === "string";
}
function isOccurrenceStateRecord(value) {
  return isRecord(value) && typeof value.date === "string";
}
function isOccurrenceOverrideRecord(value) {
  return isRecord(value) && typeof value.date === "string";
}
function isMindmapCommentRecord(value) {
  return isRecord(value) && typeof value.id === "string" && typeof value.taskId === "string" && typeof value.content === "string";
}
function isOccurrencePlanRecord(value) {
  if (!isRecord(value)) {
    return false;
  }
  if (value.source === "dates") {
    return isDateSetRecord(value);
  }
  if (value.source === "recurrence") {
    return (value.exclude === void 0 || isDateSetRecord(value.exclude)) && (value.include === void 0 || isDateSetRecord(value.include));
  }
  return false;
}
function isDateSetRecord(value) {
  return isRecord(value) && (value.dates === void 0 || Array.isArray(value.dates) && value.dates.every((date) => typeof date === "string")) && (value.ranges === void 0 || Array.isArray(value.ranges) && value.ranges.every(isDateRangeRecord));
}
function isDateRangeRecord(value) {
  return isRecord(value) && typeof value.from === "string" && typeof value.to === "string" && (value.every === "day" || value.every === "week");
}
function isRecord(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

// docs/markdown——type.md
var markdown_type_default = '# \u5FEB\u901F\u8BB0\u5F55\u683C\u5F0F\u89C4\u8303\r\n\r\n\u5F53\u524D\u5FEB\u901F\u8BB0\u5F55-\u521B\u5EFA\u4EFB\u52A1\u652F\u6301\u4E09\u7C7B\u8F93\u5165\u683C\u5F0F\u3002\r\n\r\n1. \u6570\u636E\u8FC1\u79FB JSON\uFF1A\u7528\u4E8E\u77E5\u8BC6\u5E93\u8FC1\u79FB\u548C\u5B8C\u6574\u6062\u590D\u3002\r\n2. \u4ECA\u65E5\u5B8C\u6210\u6781\u7B80 Markdown\uFF1A\u7528\u4E8E\u5B8C\u6210\u4ECA\u5929\u5DF2\u6709\u4EFB\u52A1\u3002\r\n3. \u65B0\u4EFB\u52A1\u8BA1\u5212\u590D\u6742 Markdown\uFF1A\u7528\u4E8E\u521B\u5EFA\u6216\u8986\u76D6\u4EFB\u52A1\u8BA1\u5212\u3002\r\n\r\n## \u6570\u636E\u8FC1\u79FB JSON\r\n\r\n\u201C\u5BFC\u51FA\u5168\u90E8\u8BB0\u5F55\u201D\u590D\u5236\u7684\u6570\u636E\u5C31\u662F\u6570\u636E\u8FC1\u79FB JSON\u3002\r\n\r\n```json\r\n{\r\n  "schema": "obsidian-project-management/data-migration",\r\n  "version": 2,\r\n  "exportedAt": "2026-05-26T12:00:00+08:00",\r\n  "projects": [],\r\n  "progressPages": [],\r\n  "tasks": []\r\n}\r\n```\r\n\r\n\u4EFB\u52A1\u7D27\u51D1\u89C4\u5219\uFF1A\r\n\r\n1. `daily`\u3001`weekly`\u3001`monthly` \u53EF\u7531 `date + recurrence + recurrenceCount/recurrenceUntil` \u63A8\u5BFC\u65F6\uFF0C\u4E0D\u5BFC\u51FA\u5B8C\u6574\u65E5\u671F\u6570\u7EC4\u3002\r\n2. \u5220\u9664\u6216\u8865\u5145\u8FC7\u7684\u5B9E\u4F8B\u5199\u5165 `occurrencePlan.include` \u548C `occurrencePlan.exclude`\u3002\r\n3. \u7A7A\u5B57\u6BB5\u548C\u9ED8\u8BA4\u89C6\u56FE\u72B6\u6001\u4E0D\u5BFC\u51FA\u3002\r\n4. `consumeRequiresCompletion`\u3001`occurrenceStates`\u3001`occurrenceOverrides`\u3001`viewState`\u3001`mindmapComments`\u3001`notes`\u3001`sourceLinks` \u4FDD\u7559\u5B8C\u6574\u4E1A\u52A1\u72B6\u6001\u3002\r\n\r\n## \u4ECA\u65E5\u5B8C\u6210\u6781\u7B80 Markdown\r\n\r\n\u4ECA\u65E5\u4EFB\u52A1\u9875\u5BFC\u51FA\u6B64\u683C\u5F0F\uFF1A\r\n\r\n```md\r\n#\u9879\u76EE\uFF1A\u82F1\u8BED\u56DB\u7EA7\u51B2\u523A\r\n- [ ] \u6BCF\u65E5\u80CC\u8BCD\r\n- [ ] \u542C\u529B\u7CBE\u542C\r\n```\r\n\r\n\u628A\u5B8C\u6210\u7684\u4EFB\u52A1\u6539\u6210 `[x]` \u540E\u7C98\u56DE\u5FEB\u901F\u8BB0\u5F55\uFF1A\r\n\r\n```md\r\n#\u9879\u76EE\uFF1A\u82F1\u8BED\u56DB\u7EA7\u51B2\u523A\r\n- [x] \u6BCF\u65E5\u80CC\u8BCD\r\n- [ ] \u542C\u529B\u7CBE\u542C\r\n```\r\n\r\n\u89C4\u5219\uFF1A\r\n\r\n1. `- [x] \u6807\u9898` \u53EA\u5339\u914D\u540C\u9879\u76EE\u3001\u540C\u6807\u9898\u3001\u4ECA\u5929\u53D1\u751F\u7684\u4EFB\u52A1\u5E76\u5B8C\u6210\u5F53\u5929\u5B9E\u4F8B\u3002\r\n2. `- [ ] \u6807\u9898` \u4E0D\u521B\u5EFA\u4EFB\u52A1\uFF0C\u4E5F\u4E0D\u8986\u76D6\u4EFB\u52A1\u5B57\u6BB5\u3002\r\n3. \u627E\u4E0D\u5230\u4ECA\u65E5\u5DF2\u6709\u4EFB\u52A1\u65F6\u4F1A\u963B\u6B62\u5BFC\u5165\u3002\r\n\r\n## \u65B0\u4EFB\u52A1\u8BA1\u5212\u590D\u6742 Markdown\r\n\r\n\u590D\u6742 Markdown \u4F7F\u7528 `+ \u4EFB\u52A1\uFF1A`\u3001`+ \u7EC4\u5408\uFF1A` \u548C\u7F29\u8FDB\u7684 `+ \u5B50\u4EFB\u52A1\uFF1A`\u3002\r\n\r\n```md\r\n#\u9879\u76EE\uFF1A\u82F1\u8BED\u56DB\u7EA7\u51B2\u523A\r\n+ \u4EFB\u52A1\uFF1A\u642D\u5EFA\u590D\u4E60\u770B\u677F @2026-05-27 09:00-10:30 !high status:doing\r\n+ \u4EFB\u52A1\uFF1A\u6574\u7406\u9519\u9898\u7D22\u5F15 @2026-05-28 status:todo\r\n+ \u7EC4\u5408\uFF1A\u62C6\u89E3\u6BCF\u65E5\u80CC\u8BCD @2026-05-27 12:00-12:40 board:todo:0 gantt:order=20 mindmap:order=20,expanded\r\n  + \u5B50\u4EFB\u52A1\uFF1A\u590D\u4E60\u6628\u5929\u9519\u8BCD @2026-05-27 12:00-12:10 status:todo repeat:daily count:5\r\n  + \u5B50\u4EFB\u52A1\uFF1A\u65B0\u589E 30 \u4E2A\u9AD8\u9891\u8BCD @2026-05-27 12:10-12:30 status:doing repeat:monthly count:5\r\n  > \u6BCF\u5929\u5B8C\u6210\u540E\u53EF\u5728\u4ECA\u65E5\u4EFB\u52A1\u9875\u52FE\u9009\u3002\r\n```\r\n\r\n\u89C4\u5219\uFF1A\r\n\r\n1. `+ \u4EFB\u52A1\uFF1A` \u8868\u793A\u666E\u901A\u4EFB\u52A1\uFF1B\u5FC5\u987B\u5199\u663E\u5F0F\u65E5\u671F `@YYYY-MM-DD`\u3002\u53EF\u4EE5\u5199\u5B8C\u6574 `@YYYY-MM-DD HH:mm-HH:mm`\uFF0C\u4E5F\u53EF\u4EE5\u53EA\u5199\u65E5\u671F\u8868\u793A\u672A\u6392\u671F\u4EFB\u52A1\u3002\r\n2. `+ \u7EC4\u5408\uFF1A` \u8868\u793A\u5BB9\u5668\uFF1B\u5BB9\u5668\u4E0D\u652F\u6301\u72B6\u6001\u548C\u91CD\u590D\u89C4\u5219\u3002\r\n3. \u7F29\u8FDB\u4E24\u4E2A\u6216\u66F4\u591A\u7A7A\u683C\u7684 `+ \u5B50\u4EFB\u52A1\uFF1A` \u5FC5\u987B\u5199\u5728\u67D0\u4E2A `+ \u7EC4\u5408\uFF1A` \u4E0B\u65B9\uFF1B\u5B50\u4EFB\u52A1\u662F\u72EC\u7ACB\u666E\u901A\u4EFB\u52A1\u3002\r\n4. \u65F6\u95F4\u8303\u56F4\u4E3A `00:00` \u81F3 `23:59`\uFF0C\u7ED3\u675F\u65F6\u95F4\u5FC5\u987B\u665A\u4E8E\u5F00\u59CB\u65F6\u95F4\u3002\r\n5. `#\u9879\u76EE\uFF1A\u9879\u76EE\u540D` \u8868\u793A\u540E\u7EED\u4EFB\u52A1\u5F52\u5165\u8BE5\u9879\u76EE\uFF1B\u9879\u76EE\u4E0D\u5B58\u5728\u65F6\u81EA\u52A8\u521B\u5EFA\u3002\r\n6. `#\u9879\u76EE\uFF1A` \u6216 `#\u9879\u76EE\uFF1A\u672A\u5F52\u5C5E\u9879\u76EE` \u8868\u793A\u672A\u5F52\u5C5E\u4EFB\u52A1\u3002\r\n7. \u9879\u76EE\u9875\u6279\u91CF\u5BFC\u5165\u65F6\uFF0C`#\u9879\u76EE\uFF1A` \u5FC5\u987B\u7B49\u4E8E\u5F53\u524D\u9879\u76EE\uFF1B\u540C\u9879\u76EE\u540C\u540D\u4EFB\u52A1\u4F1A\u88AB\u8986\u76D6\u8BA1\u5212\u5B57\u6BB5\u5E76\u4FDD\u7559\u65E2\u6709\u5B8C\u6210\u8BB0\u5F55\uFF0C\u5426\u5219\u521B\u5EFA\u65B0\u4EFB\u52A1\u3002\r\n8. \u65F6\u95F4\u51B2\u7A81\u4F1A\u81EA\u52A8\u987A\u5EF6\u8C03\u6574\u5230\u540C\u65E5\u53EF\u7528\u65F6\u95F4\u7A97\uFF08\u4F18\u5148\u4FDD\u6301\u539F\u4EFB\u52A1\u65F6\u957F\u5E76\u6309\u65F6\u95F4\u7C92\u5EA6\u5BF9\u9F50\uFF0C\u5F53\u65E5\u65E0\u5B8C\u6574\u7A7A\u6863\u65F6\u56DE\u9000\u5230 1 \u5206\u949F\u7A7A\u6863\uFF09\u3002\r\n9. \u7F29\u8FDB\u4E24\u4E2A\u6216\u66F4\u591A\u7A7A\u683C\u7684 `>` \u884C\u662F\u4EFB\u52A1\u63CF\u8FF0\uFF0C\u5F52\u5165\u5B83\u524D\u9762\u6700\u8FD1\u7684\u4EFB\u52A1\u6216\u5B50\u4EFB\u52A1\uFF1B\u591A\u884C\u63CF\u8FF0\u4F1A\u7528\u6362\u884C\u8FDE\u63A5\u3002\r\n10. \u53C2\u6570\u7528\u7A7A\u683C\u5206\u9694\uFF1B\u4EFB\u52A1\u6807\u9898\u662F\u79FB\u9664 `@\u65E5\u671F`\u3001`!\u4F18\u5148\u7EA7`\u3001`status`\u3001`repeat` \u7B49\u53C2\u6570\u540E\u5269\u4E0B\u7684\u6587\u672C\u3002\r\n\r\n## \u590D\u6742 Markdown \u53C2\u6570\r\n\r\n| \u53C2\u6570 | \u793A\u4F8B | \u4F5C\u7528 |\r\n| --- | --- | --- |\r\n| `!\u4F18\u5148\u7EA7` | `!low`\u3001`!medium`\u3001`!high`\u3001`!urgent` | \u5199\u5165\u4EFB\u52A1\u4F18\u5148\u7EA7\u3002 |\r\n| `status` | `status:todo`\u3001`status:doing`\u3001`status:blocked`\u3001`status:done` | \u5199\u5165\u666E\u901A\u4EFB\u52A1\u6216\u5B50\u4EFB\u52A1\u72B6\u6001\u3002 |\r\n| `repeat` | `repeat:daily`\u3001`repeat:weekly`\u3001`repeat:monthly` | \u91CD\u590D\u89C4\u5219\u3002 |\r\n| `count` | `count:5` | \u91CD\u590D\u6B21\u6570\uFF1B\u5355\u6B21\u4EFB\u52A1\u4F7F\u7528 `count:1`\u3002 |\r\n| `until` | `until:2026-06-30` | \u91CD\u590D\u7ED3\u675F\u65E5\u671F\u3002 |\r\n| `board` | `board:doing:10` | \u770B\u677F\u5217\u4E0E\u6392\u5E8F\u3002 |\r\n| `gantt` | `gantt:order=10,locked,milestone` | \u7518\u7279\u56FE\u6392\u5E8F\u3001\u9501\u5B9A\u548C\u91CC\u7A0B\u7891\u3002 |\r\n| `deps` | `deps:%E4%BB%BB%E5%8A%A1A|%E4%BB%BB%E5%8A%A1B` | \u7518\u7279\u4F9D\u8D56\uFF0C\u4EFB\u52A1\u6807\u9898\u4F7F\u7528 URL \u7F16\u7801\u3002 |\r\n| `parent` | `parent:%E7%BB%84%E5%90%88%E4%BB%BB%E5%8A%A1A` | \u6302\u5165\u540C\u9879\u76EE\u4E0B\u6307\u5B9A\u7EC4\u5408\u4EFB\u52A1\u3002 |\r\n| `mindmap` | `mindmap:order=20,expanded,x=280,y=120` | \u601D\u7EF4\u5BFC\u56FE\u6392\u5E8F\u3001\u5C55\u5F00\u72B6\u6001\u548C\u5750\u6807\u3002 |\r\n\r\n## \u91CD\u590D\u89C4\u5219\u8865\u5145\r\n\r\n1. \u4E0D\u5199 `repeat` \u65F6\u9ED8\u8BA4\u4E3A\u5355\u6B21\u4EFB\u52A1\uFF0C\u5373 `daily + count:1`\u3002\r\n2. \u6C38\u4E45\u91CD\u590D\u5728\u5F39\u7A97\u4E2D\u4FDD\u5B58\u4E3A `count:2147483647`\uFF0C\u5E76\u652F\u6301\u9009\u62E9\u6BCF\u65E5\u3001\u6BCF\u5468\u6216\u6BCF\u6708\u5FAA\u73AF\u9891\u7387\u3002\r\n3. `consumeRequiresCompletion` \u53EA\u901A\u8FC7\u5F39\u7A97\u548C\u6570\u636E\u8FC1\u79FB JSON \u4FDD\u5B58\uFF0C\u590D\u6742 Markdown \u4E0D\u5199\u6B64\u5B57\u6BB5\u3002\r\n\r\n## \u7B14\u8BB0\u540C\u6B65\u5757\r\n\r\n\u5168\u5E93 Markdown \u626B\u63CF\u53EA\u8BFB\u53D6 `pm:start` \u4E0E `pm:end` \u4E4B\u95F4\u7684\u590D\u6742 Markdown\uFF1A\r\n\r\n```md\r\n<!-- pm:start -->\r\n#\u9879\u76EE\uFF1A\u82F1\u8BED\u56DB\u7EA7\u51B2\u523A\r\n+ \u4EFB\u52A1\uFF1A\u542C\u529B\u7CBE\u542C @2026-05-27 20:00-20:30 status:todo\r\n<!-- pm:end -->\r\n```\r\n';

// src/utils/markdownGuide.ts
var MARKDOWN_FORMAT_GUIDE = markdown_type_default.trimEnd();

// src/utils/themeMode.ts
var TONE_ROTATION = ["accent", "blue", "emerald", "violet", "amber", "cyan", "rose"];
function normalizeUiThemeMode(raw) {
  if (raw === "light" || raw === "dark" || raw === "obsidian") {
    return raw;
  }
  return "obsidian";
}
function applyPmThemeMode(element, config) {
  const mode = normalizeUiThemeMode(config?.uiThemeMode);
  element.toggleClass("pm-theme-obsidian", mode === "obsidian");
  element.toggleClass("pm-theme-light", mode === "light");
  element.toggleClass("pm-theme-dark", mode === "dark");
  element.removeClass("pm-theme-daylight", "pm-theme-follow");
}
function resolveObsidianAccentHex(fallback = "#3b82f6") {
  if (typeof document === "undefined" || typeof getComputedStyle === "undefined") {
    return fallback;
  }
  const probe = document.createElement("span");
  probe.style.color = "var(--interactive-accent)";
  probe.style.display = "none";
  document.body.appendChild(probe);
  const computed = getComputedStyle(probe).color;
  probe.remove();
  const match = computed.match(/^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
  if (!match) {
    return fallback;
  }
  const toHex = (val) => Math.max(0, Math.min(255, Number(val))).toString(16).padStart(2, "0");
  return `#${toHex(match[1])}${toHex(match[2])}${toHex(match[3])}`;
}
function resolvePastelTone(label, fallbackIndex) {
  const text = (label ?? "").trim();
  if (!text) {
    return fallbackIndex !== void 0 ? TONE_ROTATION[Math.abs(fallbackIndex) % TONE_ROTATION.length] : "slate";
  }
  const lower = text.toLowerCase();
  if (/python|agent|ai|算法|八股|模型|llm/.test(lower)) {
    return "violet";
  }
  if (/java|后端|架构|系统|会议|部署|开题|学业/.test(lower)) {
    return "blue";
  }
  if (/论文|科研|实验|文献|vue|前端|开发|linknest|健康|减肥|运动|生活/.test(lower)) {
    return "emerald";
  }
  if (/量化|金融|数学|项目|数据|语料|兼职|日常/.test(lower)) {
    return "amber";
  }
  let hash = 0;
  for (let i = 0; i < text.length; i++) {
    hash = hash * 31 + text.charCodeAt(i) | 0;
  }
  return TONE_ROTATION[Math.abs(hash) % TONE_ROTATION.length];
}
function shortCategoryLabel(raw) {
  const text = (raw ?? "").trim();
  if (!text) {
    return "";
  }
  const maxUnits = 12;
  let totalUnits = 0;
  for (const ch of text) {
    totalUnits += ch.charCodeAt(0) > 255 ? 2 : 1;
  }
  if (totalUnits <= maxUnits) {
    return text;
  }
  let acc = 0;
  let out = "";
  for (const ch of text) {
    const w = ch.charCodeAt(0) > 255 ? 2 : 1;
    if (acc + w > maxUnits - 2) {
      break;
    }
    out += ch;
    acc += w;
  }
  return `${out.trim()}\u2026`;
}

// src/domain/occurrenceSchedule.ts
function isCompletionGatedTask(task) {
  return isExecutableTask(task) && task.consumeRequiresCompletion;
}
function getEffectiveOccurrenceDates(task, referenceDate) {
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
  const futureCountLimit = progress.isPermanent ? MAX_GENERATED_OCCURRENCES : Math.min(Math.max(1, progress.remaining), MAX_GENERATED_OCCURRENCES);
  const projected = [];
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
function getPostponedActiveDate(task, referenceDate, completedDates) {
  const progress = getTaskExecutionProgress(task, referenceDate);
  if (progress.completedSeries) {
    return null;
  }
  const skippedDates = new Set(
    (task.occurrenceOverrides ?? []).filter((item) => item.skipped).map((item) => item.date)
  );
  const dueDate = completedDates.length === 0 ? task.date : toDateKey(nextRecurrenceDateAfter(parseDateKey(completedDates[completedDates.length - 1]), task));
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
function isOccurrenceDateAvailable(task, date, referenceDate) {
  if (task.occurrenceDates.includes(date)) {
    return true;
  }
  return getEffectiveOccurrenceDates(task, referenceDate).includes(date);
}
function getTaskExecutionProgress(task, referenceDate = toDateKey(now())) {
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
  const targetTotal = shouldPostponeUncompleted(task) ? getExecutionTargetCount(task) : Math.max(1, task.occurrenceDates.length || getExecutionTargetCount(task));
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
    const remaining2 = Math.max(0, targetTotal - completed);
    return {
      total: targetTotal,
      completed,
      remaining: remaining2,
      completedSeries: remaining2 === 0,
      isPermanent: false
    };
  }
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
function appendOccurrenceDate(task, date) {
  if (task.occurrenceDates.includes(date)) {
    return task;
  }
  task.occurrenceDates = uniqueDateKeys([...task.occurrenceDates, date]);
  return task;
}
function occurrenceExecutionLabel(occurrence, seriesTask) {
  if (!isExecutableTask(occurrence)) {
    return null;
  }
  if (isPermanentCount(occurrence.recurrenceCount)) {
    const completedCount = seriesTask ? getCompletedOccurrenceCount(seriesTask) : occurrence.completed ? occurrence.occurrenceNumber : Math.max(0, occurrence.occurrenceNumber - 1);
    return completedCount > 0 ? `\u7D2F\u8BA1\u5B8C\u6210 ${completedCount} \u6B21` : "\u6C38\u4E45\u91CD\u590D";
  }
  if (seriesTask) {
    const progress = getTaskExecutionProgress(seriesTask);
    if (progress.total <= 1) {
      return null;
    }
    return `\u5269\u4F59 ${progress.remaining} \u6B21`;
  }
  if (!occurrence.recurrenceCount || occurrence.recurrenceCount <= 1) {
    return null;
  }
  if (!shouldPostponeUncompleted(occurrence)) {
    return null;
  }
  const consumed = occurrence.completed ? occurrence.occurrenceNumber : Math.max(0, occurrence.occurrenceNumber - 1);
  const remaining = Math.max(0, occurrence.recurrenceCount - consumed);
  return `\u5269\u4F59 ${remaining} \u6B21`;
}
function getExecutionTargetCount(task) {
  if (isPermanentCount(task.recurrenceCount)) {
    return MAX_GENERATED_OCCURRENCES;
  }
  return Math.max(1, task.recurrenceCount ?? task.occurrenceDates.length);
}
function getCompletedOccurrenceCount(task) {
  return getCompletedOccurrenceDates(task).length;
}
function getCompletedOccurrenceDates(task) {
  return uniqueDateKeys(task.occurrenceStates.filter((state) => Boolean(state.completedAt)).map((state) => state.date));
}
function nextRecurrenceDateAfter(reference, task) {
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
function uniqueDateKeys(dates) {
  return [...new Set(dates)].sort(compareDateKeys);
}

// src/storage/store.ts
var DEFAULT_CONFIG = {
  version: "0.3.0",
  dataFolder: "project-manager-data",
  uiThemeMode: "obsidian",
  flattenSingleChildContainers: true,
  overviewTab1Name: "\u4EFB\u52A1\u603B\u89C8",
  overviewTab2Name: "\u9879\u76EE\u8FDB\u5EA6",
  dialogTabName: "\u5FEB\u901F\u8BB0\u5F55",
  weekStartsOn: "monday",
  timeSlotMinutes: 15,
  showCompletedTasks: true,
  defaultTaskDurationMinutes: 30,
  defaultTaskStartTime: "07:00",
  dailyNoteFolder: "\u65E5\u8BB0",
  dailyNoteDateFormat: "YYYY-MM-DD",
  dailyNoteMode: "per-day",
  dailyNoteSingleFilePath: "\u65E5\u8BB0/\u5FEB\u901F\u8BB0\u5F55.md",
  taskNoteRecentLimit: 8,
  defaultDialogTarget: "daily-note",
  noteAppendHeader: {
    enabled: true,
    headingLevel: 2,
    includeTime: true,
    dateFormat: "YYYY-MM-DD",
    timeFormat: "HH:mm:ss",
    separator: " ",
    prefix: "",
    suffix: ""
  },
  dailyNoteHeader: {
    enabled: true,
    headingLevel: 2,
    includeTime: true,
    dateFormat: "YYYY-MM-DD",
    timeFormat: "HH:mm:ss",
    separator: " ",
    prefix: "",
    suffix: ""
  },
  desktopTimelineAlwaysOnTop: true,
  desktopTimelineOpacity: 0.88,
  desktopTimelineShowCompleted: false
};
var PROJECTS_FILE = "projects.json";
var PROGRESS_FILE = "project-pages.json";
var CONFIG_FILE = "config.json";
var NOTE_TASK_INDEX_FILE = "note-task-index.json";
var WRITE_HISTORY_FILE = "write-history.json";
var TASKS_DIR = "tasks";
var MARKDOWN_GUIDE_FILE = "markdown-format-guide.md";
var ProjectManagementStore = class extends import_obsidian.Events {
  constructor(app, config) {
    super();
    this.projects = [];
    this.progressPages = [];
    this.tasks = /* @__PURE__ */ new Map();
    this.noteTaskIndex = [];
    this.writeHistory = [];
    this.writeQueue = Promise.resolve();
    this.readOnlyReason = null;
    this.app = app;
    this.config = config;
  }
  getSnapshot() {
    return {
      config: structuredClone(this.config),
      projects: this.getProjects(),
      progressPages: this.getProgressPages(),
      tasks: this.getAllTasks(),
      occurrences: this.getAllTaskOccurrences(),
      noteTaskIndex: this.noteTaskIndex.map((entry) => ({ ...entry, taskIds: [...entry.taskIds] })),
      writeHistory: this.writeHistory.map((record) => ({ ...record, taskIds: [...record.taskIds] }))
    };
  }
  getConfig() {
    return structuredClone(this.config);
  }
  getWriteHistory() {
    return this.writeHistory.map((record) => ({ ...record, taskIds: [...record.taskIds] }));
  }
  getRecentDialogFilePaths(limit = 10) {
    const unique = /* @__PURE__ */ new Set();
    for (const record of this.writeHistory) {
      if (record.type !== "dialog") {
        continue;
      }
      const path = typeof record.after === "object" && record.after && "path" in record.after && typeof record.after.path === "string" ? record.after.path : void 0;
      if (!path || unique.has(path)) {
        continue;
      }
      unique.add(path);
      if (unique.size >= limit) {
        break;
      }
    }
    return [...unique];
  }
  async recordDialogWrite(path, summary) {
    await this.recordWriteHistory({
      type: "dialog",
      summary,
      taskIds: [],
      after: { path }
    });
  }
  async setConfig(next) {
    this.assertWritable();
    const previousFolder = sanitizeFolder(this.config.dataFolder);
    const nextFolder = sanitizeFolder(next.dataFolder);
    const nextConfig = { ...next, dataFolder: nextFolder };
    if (previousFolder !== nextFolder) {
      await this.flushPendingWrites();
      const currentData = this.captureDataState();
      const usage = await this.inspectDataFolder(nextFolder);
      this.config = structuredClone(nextConfig);
      await this.ensureDataFolder();
      if (usage.hasData && usage.invalidPaths.length === 0) {
        const failedPaths = await this.loadCurrentFolderData();
        if (failedPaths.length === 0) {
          await this.flushAll();
          await this.reloadCurrentFolderData();
          new import_obsidian.Notice(`\u6570\u636E\u76EE\u5F55\u5DF2\u5207\u6362\u5230 ${nextFolder}\uFF0C\u5DF2\u4F7F\u7528\u76EE\u6807\u76EE\u5F55\u4E2D\u7684\u73B0\u6709\u6570\u636E`);
        } else {
          this.restoreDataState(currentData);
          this.config = structuredClone(nextConfig);
          await this.flushAll();
          await this.reloadCurrentFolderData();
          new import_obsidian.Notice(`\u76EE\u6807\u76EE\u5F55\u6570\u636E\u683C\u5F0F\u5F02\u5E38\uFF0C\u5DF2\u7528\u5F53\u524D\u6570\u636E\u91CD\u65B0\u521B\u5EFA\uFF1A${failedPaths.join("\u3001")}`, 0);
        }
      } else {
        this.restoreDataState(currentData);
        await this.flushAll();
        await this.reloadCurrentFolderData();
        if (usage.invalidPaths.length > 0) {
          new import_obsidian.Notice(`\u76EE\u6807\u76EE\u5F55\u6570\u636E\u683C\u5F0F\u5F02\u5E38\uFF0C\u5DF2\u7528\u5F53\u524D\u6570\u636E\u91CD\u65B0\u521B\u5EFA\uFF1A${usage.invalidPaths.join("\u3001")}`, 0);
        } else {
          new import_obsidian.Notice(`\u6570\u636E\u76EE\u5F55\u5DF2\u5207\u6362\u5230 ${nextFolder}\uFF0C\u5DF2\u521B\u5EFA\u65B0\u7684\u6570\u636E\u6587\u4EF6`);
        }
      }
    } else {
      this.config = structuredClone(nextConfig);
      await this.ensureDataFolder();
      await this.enqueueWrite(() => this.writeJson(this.pathFor(CONFIG_FILE), this.config));
      await this.reloadCurrentFolderData();
    }
    this.trigger("changed");
  }
  getProjects() {
    return this.projects.map((project) => ({ ...project }));
  }
  getProgressPages() {
    return this.progressPages.map((page) => ({ ...page, columnOrder: [...page.columnOrder] }));
  }
  getAllTasks() {
    return [...this.tasks.values()].flat().map(cloneTask);
  }
  getAllTaskOccurrences() {
    const referenceDate = toDateKey(now());
    return this.getAllTasks().flatMap((task) => expandTask(task, referenceDate)).sort(compareOccurrences);
  }
  getTasksForDate(date) {
    return this.getAllTasks().flatMap((task) => expandTask(task, date)).filter((task) => task.date === date).sort(compareOccurrences);
  }
  getTasksForProject(projectId) {
    return this.getAllTasks().filter((task) => task.projectId === projectId).sort(compareSeriesTasks);
  }
  getCompositeTasks(projectId) {
    return this.getAllTasks().filter((task) => task.kind === "composite" && (projectId === void 0 || task.projectId === projectId)).sort(compareSeriesTasks);
  }
  getChildTasks(parentTaskId) {
    return this.getAllTasks().filter((task) => (task.viewState.mindmap.parentTaskId ?? null) === parentTaskId).sort((left, right) => left.viewState.mindmap.childOrder - right.viewState.mindmap.childOrder || compareSeriesTasks(left, right));
  }
  getOccurrencesForProject(projectId) {
    return this.getAllTaskOccurrences().filter((task) => task.projectId === projectId).sort(compareOccurrences);
  }
  getOccurrencesForTask(taskId) {
    const task = this.findTask(taskId);
    return task ? expandTask(task, toDateKey(now())).sort(compareOccurrences) : [];
  }
  getTask(taskId) {
    const task = this.findTask(taskId);
    return task ? cloneTask(task) : void 0;
  }
  getProject(projectId) {
    if (!projectId) {
      return void 0;
    }
    return this.projects.find((project) => project.id === projectId);
  }
  getSuggestedTaskWindow(date) {
    const scheduled = this.getTasksForDate(date).filter((task) => task.startTime && task.endTime).sort(compareOccurrences);
    const duration = Math.max(5, Math.min(240, this.config.defaultTaskDurationMinutes || 30));
    const slot = Math.max(1, Math.min(60, this.config.timeSlotMinutes || 15));
    const defaultStartMinutes = parseTimeToMinutes(this.config.defaultTaskStartTime) ?? 7 * 60;
    const buildClampedWindow = (startMinutes) => {
      const safeStart = Math.max(0, Math.min(startMinutes, 23 * 60 + 50));
      const safeEnd = Math.min(23 * 60 + 59, safeStart + duration);
      return {
        startTime: formatMinutesToTime(safeStart),
        endTime: formatMinutesToTime(Math.max(safeStart + 1, safeEnd))
      };
    };
    const fallback = buildClampedWindow(defaultStartMinutes);
    if (scheduled.length === 0) {
      return fallback;
    }
    const latestEndMinutes = scheduled.reduce((maxEnd, task) => {
      const end = parseTimeToMinutes(task.endTime);
      return end !== null && end > maxEnd ? end : maxEnd;
    }, -1);
    if (latestEndMinutes < 0 || latestEndMinutes >= 23 * 60 + 50) {
      return fallback;
    }
    const snappedStart = Math.min(snapMinutes(latestEndMinutes, slot), 23 * 60 + 50);
    return buildClampedWindow(snappedStart);
  }
  async initialize() {
    const configResult = await this.loadConfigFile();
    this.config = configResult.config;
    await this.ensureDataFolder();
    const failedPaths = [...configResult.failedPaths, ...await this.loadCurrentFolderData()].filter((path, index, list) => list.indexOf(path) === index);
    if (failedPaths.length > 0) {
      this.readOnlyReason = `\u68C0\u6D4B\u5230\u6570\u636E\u6587\u4EF6\u8BFB\u53D6\u5931\u8D25\uFF0C\u5DF2\u8FDB\u5165\u53EA\u8BFB\u4FDD\u62A4\uFF1A${failedPaths.join("\u3001")}`;
      new import_obsidian.Notice(this.readOnlyReason, 0);
      console.error(this.readOnlyReason);
      return;
    }
    this.readOnlyReason = null;
    this.seedDefaultDataIfEmpty();
    await this.flushAll();
  }
  async refreshFromDisk(options = {}) {
    const { triggerChange = true } = options;
    const failedPaths = await this.loadCurrentFolderData();
    if (failedPaths.length > 0) {
      this.readOnlyReason = `\u68C0\u6D4B\u5230\u6570\u636E\u6587\u4EF6\u8BFB\u53D6\u5931\u8D25\uFF0C\u5DF2\u8FDB\u5165\u53EA\u8BFB\u4FDD\u62A4\uFF1A${failedPaths.join("\u3001")}`;
      throw new Error(this.readOnlyReason);
    }
    this.readOnlyReason = null;
    if (triggerChange) {
      this.trigger("changed");
    }
  }
  async flushPendingWrites() {
    await this.writeQueue;
    if (!this.readOnlyReason) {
      await this.flushAll();
    }
  }
  async validateDataFolder(path) {
    const raw = path.trim();
    const cleaned = sanitizeFolder(path);
    if (!cleaned) {
      return { ok: false, message: "\u6570\u636E\u76EE\u5F55\u4E0D\u80FD\u4E3A\u7A7A" };
    }
    if (raw.startsWith("/") || cleaned.includes("..")) {
      return { ok: false, message: "\u6570\u636E\u76EE\u5F55\u5FC5\u987B\u662F Vault \u5185\u76F8\u5BF9\u8DEF\u5F84" };
    }
    const normalized = (0, import_obsidian.normalizePath)(cleaned);
    const abstract = this.app.vault.getAbstractFileByPath(normalized);
    const stat = abstract ? null : await this.app.vault.adapter.stat(normalized);
    if (!abstract && !stat) {
      return { ok: true };
    }
    if (abstract && !(abstract instanceof import_obsidian.TFolder)) {
      return { ok: false, message: "\u6570\u636E\u76EE\u5F55\u8DEF\u5F84\u5DF2\u88AB\u6587\u4EF6\u5360\u7528" };
    }
    if (!abstract && stat?.type !== "folder") {
      return { ok: false, message: "\u6570\u636E\u76EE\u5F55\u8DEF\u5F84\u5DF2\u88AB\u6587\u4EF6\u5360\u7528" };
    }
    const children = abstract instanceof import_obsidian.TFolder ? abstract.children.map((child) => ({ name: child.name, isFolder: child instanceof import_obsidian.TFolder })) : await this.listFolderEntries(normalized);
    const allowed = /* @__PURE__ */ new Set([CONFIG_FILE, PROJECTS_FILE, PROGRESS_FILE, NOTE_TASK_INDEX_FILE, WRITE_HISTORY_FILE, MARKDOWN_GUIDE_FILE, TASKS_DIR]);
    const invalid = children.some((child) => !allowed.has(child.name));
    if (invalid) {
      return { ok: false, message: "\u76EE\u5F55\u4E2D\u5B58\u5728\u975E\u63D2\u4EF6\u6587\u4EF6\uFF0C\u62D2\u7EDD\u4F7F\u7528" };
    }
    const invalidTasksPath = children.some((child) => child.name === TASKS_DIR && !child.isFolder);
    if (invalidTasksPath) {
      return { ok: false, message: "tasks \u8DEF\u5F84\u5DF2\u88AB\u6587\u4EF6\u5360\u7528" };
    }
    return { ok: true };
  }
  async createTask(input, options = { autoResolveConflicts: true }) {
    this.assertWritable();
    const normalized = this.normalizeTaskInput(input);
    const built = this.buildSeriesTask(normalized);
    const [created] = options.autoResolveConflicts !== false ? this.autoResolveTaskConflicts([built], /* @__PURE__ */ new Set()) : [built];
    if (!created) {
      throw new Error("\u4EFB\u52A1\u521B\u5EFA\u5931\u8D25");
    }
    assertValidTaskMindmapParent(created, this.getAllTasks());
    this.assertCompositeTaskConsistency([created], /* @__PURE__ */ new Set());
    this.assertNoConflicts([created], /* @__PURE__ */ new Set());
    this.insertTask(created);
    await this.persistMonths(monthsForTasks([created]));
    await this.reloadCurrentFolderData();
    this.trigger("changed");
    return cloneTask(this.findTask(created.id) ?? created);
  }
  async updateTask(taskId, patch, _scope = "series", options = {}) {
    this.assertWritable();
    const original = this.findTask(taskId);
    if (!original) {
      throw new Error("\u4EFB\u52A1\u4E0D\u5B58\u5728");
    }
    const merged = this.normalizeTaskInput({
      kind: patch.kind ?? original.kind,
      title: patch.title ?? original.title,
      description: patch.description ?? original.description,
      projectId: patch.projectId === void 0 ? original.projectId : patch.projectId,
      status: patch.status ?? original.status,
      priority: patch.priority === void 0 ? original.priority : patch.priority,
      tags: patch.tags ?? original.tags,
      date: patch.date ?? original.date,
      startTime: patch.startTime === void 0 ? original.startTime : patch.startTime,
      endTime: patch.endTime === void 0 ? original.endTime : patch.endTime,
      recurrence: patch.recurrence ?? original.recurrence,
      recurrenceCount: patch.recurrenceCount === void 0 ? original.recurrenceCount ?? void 0 : patch.recurrenceCount,
      recurrenceUntil: patch.recurrenceUntil === void 0 ? original.recurrenceUntil ?? void 0 : patch.recurrenceUntil,
      consumeRequiresCompletion: patch.consumeRequiresCompletion === void 0 ? original.consumeRequiresCompletion : patch.consumeRequiresCompletion,
      occurrenceDates: patch.occurrenceDates ?? original.occurrenceDates,
      occurrenceOverrides: patch.occurrenceOverrides ?? original.occurrenceOverrides,
      subtasks: patch.subtasks ?? original.subtasks,
      viewState: patch.viewState ?? original.viewState,
      sourceLinks: patch.sourceLinks ?? original.sourceLinks,
      notes: patch.notes ?? original.notes,
      mindmapComments: patch.mindmapComments ?? original.mindmapComments,
      completed: patch.completed
    });
    const built = this.buildSeriesTask(merged, original, patch.completed);
    if (built.kind === "simple" && patch.completed === void 0) {
      syncSeriesCompletionWithStatusTransition(built, original.status);
    }
    const [next] = options.autoResolveConflicts ? this.autoResolveTaskConflicts([built], occurrenceKeysForTask(original)) : [built];
    if (!next) {
      throw new Error("\u4EFB\u52A1\u66F4\u65B0\u5931\u8D25");
    }
    assertValidTaskMindmapParent(next, this.getAllTasks().filter((task) => task.id !== original.id));
    this.assertCompositeTaskConsistency([next], /* @__PURE__ */ new Set([original.id]));
    this.assertNoConflicts([next], occurrenceKeysForTask(original));
    this.replaceTasks([original.id], [next]);
    await this.persistMonths(monthsForTasks([original, next]));
    await this.reloadCurrentFolderData();
    this.trigger("changed");
    return cloneTask(this.findTask(next.id) ?? next);
  }
  async updateTaskOccurrenceCompletion(taskId, date, completed) {
    this.assertWritable();
    const original = this.findTask(taskId);
    if (!original) {
      throw new Error("\u4EFB\u52A1\u4E0D\u5B58\u5728");
    }
    if (!isOccurrenceDateAvailable(original, date, date)) {
      throw new Error("\u4EFB\u52A1\u53D1\u751F\u65E5\u671F\u4E0D\u5B58\u5728");
    }
    const next = cloneTask(original);
    appendOccurrenceDate(next, date);
    next.occurrenceStates = completed ? upsertOccurrenceState(original, date, {
      completedSubtaskIds: getAllSubtaskIds(original),
      completedAt: toIsoLocal(now())
    }) : next.occurrenceStates.filter((item) => item.date !== date);
    if (next.kind === "simple") {
      if (!completed && next.status === "done") {
        next.status = "doing";
        next.viewState = mergeViewState2(next.viewState, { board: { ...next.viewState.board, columnId: "doing" } }, "doing");
      } else if (completed && !isPermanentCount(next.recurrenceCount)) {
        const probeStatus = next.status === "done" ? "doing" : next.status;
        if (getTaskExecutionProgress({ ...next, status: probeStatus }).completedSeries) {
          next.status = "done";
          next.viewState = mergeViewState2(next.viewState, { board: { ...next.viewState.board, columnId: "done" } }, "done");
        }
      }
    }
    next.updatedAt = toIsoLocal(now());
    next.revision = (next.revision ?? 0) + 1;
    this.replaceTasks([original.id], [next]);
    await this.persistMonths(monthsForTasks([original, next]));
    await this.reloadCurrentFolderData();
    this.trigger("changed");
  }
  async updateTaskOccurrenceSubtaskCompletion(taskId, date, subtaskId, completed) {
    this.assertWritable();
    const original = this.findTask(taskId);
    if (!original) {
      throw new Error("\u4EFB\u52A1\u4E0D\u5B58\u5728");
    }
    if (original.kind !== "composite") {
      throw new Error("\u5F53\u524D\u4EFB\u52A1\u4E0D\u662F\u7EC4\u5408\u4EFB\u52A1");
    }
    if (!original.occurrenceDates.includes(date)) {
      throw new Error("\u4EFB\u52A1\u53D1\u751F\u65E5\u671F\u4E0D\u5B58\u5728");
    }
    if (!original.subtasks.some((item) => item.id === subtaskId)) {
      throw new Error("\u5B50\u4EFB\u52A1\u4E0D\u5B58\u5728");
    }
    const state = getOccurrenceState(original, date);
    const completedSubtaskIds = new Set(state?.completedSubtaskIds ?? []);
    if (completed) {
      completedSubtaskIds.add(subtaskId);
    } else {
      completedSubtaskIds.delete(subtaskId);
    }
    const next = cloneTask(original);
    const nextCompletedIds = original.subtasks.map((item) => item.id).filter((id) => completedSubtaskIds.has(id));
    next.occurrenceStates = nextCompletedIds.length === 0 ? next.occurrenceStates.filter((item) => item.date !== date) : upsertOccurrenceState(original, date, {
      completedSubtaskIds: nextCompletedIds,
      completedAt: nextCompletedIds.length === original.subtasks.length ? toIsoLocal(now()) : null
    });
    next.updatedAt = toIsoLocal(now());
    next.revision = (next.revision ?? 0) + 1;
    this.replaceTasks([original.id], [next]);
    await this.persistMonths(monthsForTasks([original, next]));
    await this.reloadCurrentFolderData();
    this.trigger("changed");
  }
  async updateTaskOccurrenceDetails(taskId, date, patch) {
    this.assertWritable();
    const original = this.findTask(taskId);
    if (!original) {
      throw new Error("\u4EFB\u52A1\u4E0D\u5B58\u5728");
    }
    if (!isOccurrenceDateAvailable(original, date, date)) {
      throw new Error("\u4EFB\u52A1\u53D1\u751F\u65E5\u671F\u4E0D\u5B58\u5728");
    }
    const source = cloneTask(original);
    appendOccurrenceDate(source, date);
    if (source.occurrenceDates.length === 1) {
      await this.updateTask(
        taskId,
        {
          title: patch.title ?? source.title,
          description: patch.description ?? source.description,
          startTime: patch.startTime ?? source.startTime,
          endTime: patch.endTime ?? source.endTime
        },
        "series"
      );
      return;
    }
    const occurrence = expandTask(source, date).find((item) => item.date === date);
    if (!occurrence) {
      throw new Error("\u4EFB\u52A1\u53D1\u751F\u65E5\u671F\u4E0D\u5B58\u5728");
    }
    const title = (patch.title ?? occurrence.title).trim();
    if (!title) {
      throw new Error("\u4EFB\u52A1\u6807\u9898\u4E0D\u80FD\u4E3A\u7A7A");
    }
    const description = patch.description === void 0 ? occurrence.description ?? "" : patch.description.trim();
    const start = patch.startTime === void 0 ? occurrence.startTime ?? "" : normalizeClockTime(patch.startTime, "\u5F00\u59CB\u65F6\u95F4") ?? "";
    const end = patch.endTime === void 0 ? occurrence.endTime ?? "" : normalizeClockTime(patch.endTime, "\u7ED3\u675F\u65F6\u95F4") ?? "";
    if (start && !end || !start && end) {
      throw new Error("\u5F00\u59CB\u65F6\u95F4\u548C\u7ED3\u675F\u65F6\u95F4\u5FC5\u987B\u540C\u65F6\u586B\u5199");
    }
    const startMinutes = parseTimeToMinutes(start);
    const endMinutes = parseTimeToMinutes(end);
    if (startMinutes !== null && endMinutes !== null && startMinutes >= endMinutes) {
      throw new Error("\u7ED3\u675F\u65F6\u95F4\u5FC5\u987B\u665A\u4E8E\u5F00\u59CB\u65F6\u95F4");
    }
    const next = cloneTask(source);
    next.occurrenceOverrides = replaceOccurrenceOverride(
      next,
      date,
      buildOccurrenceDetailsOverride(source, date, {
        title,
        description,
        startTime: start || void 0,
        endTime: end || void 0
      })
    );
    next.updatedAt = toIsoLocal(now());
    next.revision = (next.revision ?? 0) + 1;
    this.assertCompositeTaskConsistency([next], /* @__PURE__ */ new Set([original.id]));
    this.assertNoConflicts([next], occurrenceKeysForTask(original));
    this.replaceTasks([original.id], [next]);
    await this.persistMonths(monthsForTasks([original, next]));
    await this.reloadCurrentFolderData();
    this.trigger("changed");
  }
  async updateTaskOccurrenceWindow(taskId, date, startTime, endTime) {
    await this.updateTaskOccurrenceDetails(taskId, date, { startTime, endTime });
  }
  async patchTask(taskId, patch) {
    this.assertWritable();
    const original = this.findTask(taskId);
    if (!original) {
      throw new Error("\u4EFB\u52A1\u4E0D\u5B58\u5728");
    }
    const next = cloneTask(original);
    if (patch.status && next.kind !== "composite") {
      next.status = normalizeTaskStatus2(patch.status);
    }
    if (patch.priority !== void 0 && next.kind !== "composite") {
      next.priority = normalizeTaskPriority2(patch.priority);
    }
    next.tags = [];
    if (patch.viewState) {
      next.viewState = mergeViewState2(next.viewState, patch.viewState, next.status);
    }
    if (patch.status && next.kind !== "composite") {
      next.viewState = mergeViewState2(next.viewState, { board: { ...next.viewState.board, columnId: next.status } }, next.status);
      syncSeriesCompletionWithStatusTransition(next, original.status);
    }
    if (patch.notes) {
      next.notes = normalizeTaskNotes(patch.notes);
    }
    if (patch.sourceLinks) {
      next.sourceLinks = normalizeSourceLinks(patch.sourceLinks);
    }
    if (patch.mindmapComments) {
      next.mindmapComments = normalizeMindmapComments(patch.mindmapComments, next.id);
    }
    assertValidTaskMindmapParent(next, this.getAllTasks().filter((task) => task.id !== original.id));
    next.updatedAt = toIsoLocal(now());
    next.revision = (next.revision ?? 0) + 1;
    this.assertCompositeTaskConsistency([next], /* @__PURE__ */ new Set([original.id]));
    this.replaceTasks([original.id], [next]);
    await this.persistMonths(monthsForTasks([original, next]));
    await this.reloadCurrentFolderData();
    this.trigger("changed");
    return cloneTask(this.findTask(next.id) ?? next);
  }
  async addTaskMindmapComment(taskId, content, parentCommentId) {
    this.assertWritable();
    const task = this.findTask(taskId);
    if (!task) {
      throw new Error("\u4EFB\u52A1\u4E0D\u5B58\u5728");
    }
    const trimmed = content.trim();
    if (!trimmed) {
      throw new Error("\u8BC4\u8BED\u5185\u5BB9\u4E0D\u80FD\u4E3A\u7A7A");
    }
    if (parentCommentId && !task.mindmapComments.some((comment2) => comment2.id === parentCommentId)) {
      throw new Error("\u7236\u7EA7\u8BC4\u8BED\u4E0D\u5B58\u5728");
    }
    const timestamp = toIsoLocal(now());
    const siblingCount = task.mindmapComments.filter((comment2) => (comment2.parentCommentId ?? null) === (parentCommentId ?? null)).length;
    const comment = {
      id: crypto.randomUUID(),
      taskId,
      parentCommentId: parentCommentId ?? null,
      content: trimmed,
      childOrder: Date.now() + siblingCount,
      createdAt: timestamp,
      updatedAt: timestamp
    };
    await this.patchTask(taskId, { mindmapComments: [...task.mindmapComments, comment] });
    return comment;
  }
  async updateTaskMindmapComment(taskId, commentId, patch) {
    this.assertWritable();
    const task = this.findTask(taskId);
    if (!task) {
      throw new Error("\u4EFB\u52A1\u4E0D\u5B58\u5728");
    }
    const comment = task.mindmapComments.find((item) => item.id === commentId);
    if (!comment) {
      throw new Error("\u8BC4\u8BED\u4E0D\u5B58\u5728");
    }
    if (patch.parentCommentId && !task.mindmapComments.some((item) => item.id === patch.parentCommentId)) {
      throw new Error("\u7236\u7EA7\u8BC4\u8BED\u4E0D\u5B58\u5728");
    }
    const nextParentCommentId = patch.parentCommentId === void 0 ? comment.parentCommentId ?? null : patch.parentCommentId;
    assertValidCommentParent(task.mindmapComments, comment.id, nextParentCommentId ?? null);
    const nextComment = {
      ...comment,
      ...patch,
      parentCommentId: nextParentCommentId,
      content: patch.content === void 0 ? comment.content : patch.content.trim(),
      updatedAt: toIsoLocal(now())
    };
    if (!nextComment.content) {
      throw new Error("\u8BC4\u8BED\u5185\u5BB9\u4E0D\u80FD\u4E3A\u7A7A");
    }
    await this.patchTask(taskId, {
      mindmapComments: task.mindmapComments.map((item) => item.id === commentId ? nextComment : item)
    });
  }
  async deleteTaskMindmapComment(taskId, commentId) {
    this.assertWritable();
    const task = this.findTask(taskId);
    if (!task) {
      throw new Error("\u4EFB\u52A1\u4E0D\u5B58\u5728");
    }
    const removeIds = /* @__PURE__ */ new Set([commentId]);
    let changed = true;
    while (changed) {
      changed = false;
      for (const comment of task.mindmapComments) {
        if (comment.parentCommentId && removeIds.has(comment.parentCommentId) && !removeIds.has(comment.id)) {
          removeIds.add(comment.id);
          changed = true;
        }
      }
    }
    await this.patchTask(taskId, {
      mindmapComments: task.mindmapComments.filter((comment) => !removeIds.has(comment.id))
    });
  }
  async addTaskNote(taskId, content, source = "manual") {
    const task = this.findTask(taskId);
    if (!task) {
      throw new Error("\u4EFB\u52A1\u4E0D\u5B58\u5728");
    }
    const note = {
      id: crypto.randomUUID(),
      content: content.trim(),
      createdAt: toIsoLocal(now()),
      source
    };
    if (!note.content) {
      throw new Error("\u7B14\u8BB0\u5185\u5BB9\u4E0D\u80FD\u4E3A\u7A7A");
    }
    await this.patchTask(taskId, { notes: [...task.notes, note] });
  }
  previewFormattedTasks(text, options = {}) {
    const migration = parseDataMigrationText(text);
    if (migration.kind === "invalid") {
      return {
        ...createEmptyTaskImportPreview(),
        sourceFormat: "data-migration",
        issues: migration.issues
      };
    }
    if (migration.kind === "package") {
      return this.buildDataMigrationImportPreview(migration.package);
    }
    const parsed = parseFormattedTaskText(text, {
      projects: this.projects,
      projectId: options.projectId,
      strictProjectId: options.strictProjectId,
      defaultDate: options.defaultDate ?? toDateKey(now()),
      source: options.source
    });
    return this.buildTaskImportPreview(parsed.tasks, parsed.issues);
  }
  async importFormattedTasks(text, options = {}) {
    this.assertWritable();
    const migration = parseDataMigrationText(text);
    if (migration.kind === "invalid") {
      const issue = migration.issues[0];
      throw new Error(issue ? `\u7B2C ${issue.line} \u884C\uFF1A${issue.message}` : "\u6570\u636E\u8FC1\u79FB JSON \u89E3\u6790\u5931\u8D25");
    }
    if (migration.kind === "package") {
      return this.importDataMigrationPackage(migration.package, options.historySummary);
    }
    const preview = this.previewFormattedTasks(text, options);
    const blockingIssue = preview.issues.find((issue) => issue.blocking);
    if (blockingIssue) {
      throw new Error(`\u7B2C ${blockingIssue.line} \u884C\uFF1A${blockingIssue.message}`);
    }
    if (preview.tasks.length === 0) {
      throw new Error(preview.issues[0]?.message ?? "\u6CA1\u6709\u53EF\u5BFC\u5165\u7684\u4EFB\u52A1");
    }
    const changed = [];
    const applied = [];
    for (const entry of preview.tasks) {
      const task = await this.applyImportTask(entry);
      changed.push(task);
      applied.push({ entry, task });
    }
    for (const item of applied) {
      if (!item.entry.dependencyTitles?.length) {
        continue;
      }
      const current = this.getTask(item.task.id);
      if (!current) {
        continue;
      }
      const dependencyIds = item.entry.dependencyTitles.map((title) => this.findTaskByTitle(title, current.projectId)?.id).filter((id) => Boolean(id));
      await this.patchTask(current.id, {
        viewState: {
          gantt: {
            ...current.viewState.gantt,
            dependencyIds
          }
        }
      });
    }
    await this.recordWriteHistory({
      type: options.source?.type === "note" ? "note-sync" : "import",
      summary: options.historySummary ?? `\u6279\u91CF\u5BFC\u5165 ${preview.summary.total} \u6761\uFF1A\u65B0\u589E ${preview.summary.createCount}\uFF0C\u8986\u76D6 ${preview.summary.overwriteCount}\uFF0C\u5B8C\u6210\u4ECA\u65E5 ${preview.summary.completeTodayCount}\uFF0C\u63D0\u524D\u7ED3\u675F ${preview.summary.completeSeriesCount}`,
      taskIds: [...new Set(changed.map((task) => task.id))]
    });
    return changed;
  }
  exportTasksAsMinimalCompletionText(tasks) {
    const grouped = /* @__PURE__ */ new Map();
    tasks.slice().sort(compareOccurrences).forEach((task) => {
      const key = task.projectId ?? UNASSIGNED_PROJECT_LABEL;
      grouped.set(key, [...grouped.get(key) ?? [], task]);
    });
    const sections = [];
    [...grouped.entries()].forEach(([projectKey, group], index) => {
      const projectName = projectKey === UNASSIGNED_PROJECT_LABEL ? UNASSIGNED_PROJECT_LABEL : this.getProject(projectKey)?.name ?? UNASSIGNED_PROJECT_LABEL;
      if (index > 0) {
        sections.push("");
      }
      sections.push(`#\u9879\u76EE\uFF1A${projectName}`);
      group.forEach((task) => {
        sections.push(`- [${task.completed ? "x" : " "}] ${task.title}`);
      });
    });
    return sections.join("\n").trim();
  }
  exportProjectAsFormattedText(projectId) {
    const project = this.getProject(projectId);
    if (!project) {
      throw new Error("\u9879\u76EE\u4E0D\u5B58\u5728");
    }
    const tasks = this.getTasksForProject(projectId);
    const taskById = new Map(tasks.map((task) => [task.id, task]));
    const childrenByParent = /* @__PURE__ */ new Map();
    const childTaskIds = /* @__PURE__ */ new Set();
    tasks.forEach((task) => {
      const parentId = task.viewState.mindmap.parentTaskId ?? null;
      const parent = parentId ? taskById.get(parentId) : void 0;
      if (parent?.kind !== "composite") {
        return;
      }
      childTaskIds.add(task.id);
      childrenByParent.set(parent.id, [...childrenByParent.get(parent.id) ?? [], task]);
    });
    childrenByParent.forEach((children, parentId) => childrenByParent.set(parentId, children.slice().sort(compareSeriesTasks)));
    const topLevelTasks = tasks.filter((task) => !childTaskIds.has(task.id)).sort(compareSeriesTasks);
    const dependencyTitleForId = (taskId) => tasks.find((task) => task.id === taskId)?.title;
    const lines = [`#\u9879\u76EE\uFF1A${project.name}`];
    topLevelTasks.forEach((task) => {
      lines.push(renderTaskSeriesForExport(task, { dependencyTitleForId }));
      renderDescriptionForExport(task.description).forEach((line) => {
        lines.push(line);
      });
      (childrenByParent.get(task.id) ?? []).forEach((child) => {
        lines.push(renderTaskSeriesForExport(child, { child: true, dependencyTitleForId }));
        renderDescriptionForExport(child.description).forEach((line) => {
          lines.push(`  ${line}`);
        });
      });
    });
    return lines.join("\n").trim();
  }
  exportAllRecordsAsDataMigrationJson() {
    return buildDataMigrationJson({
      projects: this.getProjects(),
      progressPages: this.getProgressPages(),
      tasks: this.getAllTasks().sort(compareSeriesTasks),
      exportedAt: toIsoLocal(now())
    });
  }
  async exportMarkdownGuide() {
    this.assertWritable();
    const path = this.pathFor(MARKDOWN_GUIDE_FILE);
    await this.enqueueWrite(() => this.writeText(path, MARKDOWN_FORMAT_GUIDE));
    return path;
  }
  async autoArrangeDate(date, options = {}) {
    this.assertWritable();
    assertMutableOccurrenceDate(date);
    const config = {
      direction: options.direction ?? "forward",
      scope: options.scope ?? "same-day",
      includeCompleted: options.includeCompleted ?? false,
      includeLocked: options.includeLocked ?? false,
      timeSlotMinutes: options.timeSlotMinutes ?? this.config.timeSlotMinutes
    };
    const occurrences = this.getAllTaskOccurrences().filter((task) => task.date === date).filter((task) => task.startTime && task.endTime).filter((task) => config.includeCompleted || !task.completed).filter((task) => {
      const series = this.findTask(task.taskId);
      return config.includeLocked || !series?.viewState.gantt.locked;
    }).sort((a, b) => (parseTimeToMinutes(a.startTime) ?? 0) - (parseTimeToMinutes(b.startTime) ?? 0));
    const moved = [];
    const skipped = [];
    if (config.direction === "forward") {
      let cursor = null;
      for (const occurrence of occurrences) {
        const start = parseTimeToMinutes(occurrence.startTime);
        const end = parseTimeToMinutes(occurrence.endTime);
        if (start === null || end === null) {
          continue;
        }
        const duration = end - start;
        const nextStart = cursor === null ? start : Math.max(start, cursor);
        const snappedStart = snapMinutes(nextStart, config.timeSlotMinutes);
        const snappedEnd = snappedStart + duration;
        if (snappedEnd > 24 * 60) {
          skipped.push(occurrence.title);
          continue;
        }
        if (snappedStart !== start) {
          const from = `${occurrence.startTime}-${occurrence.endTime}`;
          const to = `${formatMinutesToTime(snappedStart)}-${formatMinutesToTime(snappedEnd)}`;
          await this.updateTaskOccurrenceWindow(occurrence.taskId, occurrence.date, formatMinutesToTime(snappedStart), formatMinutesToTime(snappedEnd));
          moved.push({ taskId: occurrence.taskId, date: occurrence.date, title: occurrence.title, from, to });
        }
        cursor = snappedEnd;
      }
    } else {
      let cursor = 24 * 60;
      for (const occurrence of [...occurrences].reverse()) {
        const start = parseTimeToMinutes(occurrence.startTime);
        const end = parseTimeToMinutes(occurrence.endTime);
        if (start === null || end === null) {
          continue;
        }
        const duration = end - start;
        const nextEnd = Math.min(end, cursor);
        const snappedEnd = snapMinutes(nextEnd, config.timeSlotMinutes);
        const snappedStart = snappedEnd - duration;
        if (snappedStart < 0) {
          skipped.push(occurrence.title);
          continue;
        }
        if (snappedStart !== start) {
          const from = `${occurrence.startTime}-${occurrence.endTime}`;
          const to = `${formatMinutesToTime(snappedStart)}-${formatMinutesToTime(snappedEnd)}`;
          await this.updateTaskOccurrenceWindow(occurrence.taskId, occurrence.date, formatMinutesToTime(snappedStart), formatMinutesToTime(snappedEnd));
          moved.push({ taskId: occurrence.taskId, date: occurrence.date, title: occurrence.title, from, to });
        }
        cursor = snappedStart;
      }
    }
    if (moved.length > 0) {
      await this.recordWriteHistory({
        type: "arrange",
        summary: `${date} \u81EA\u52A8\u6392\u7A0B\uFF0C\u79FB\u52A8 ${moved.length} \u4E2A\u4EFB\u52A1`,
        taskIds: moved.map((item) => item.taskId),
        after: moved
      });
    }
    return { moved, skipped };
  }
  async syncAllNoteTasks() {
    this.assertWritable();
    let total = 0;
    for (const file of this.app.vault.getMarkdownFiles()) {
      total += await this.syncNoteFile(file);
    }
    return total;
  }
  async syncNoteFile(fileOrPath) {
    this.assertWritable();
    const file = typeof fileOrPath === "string" ? this.app.vault.getAbstractFileByPath(fileOrPath) : fileOrPath;
    if (!(file instanceof import_obsidian.TFile) || file.extension !== "md") {
      return 0;
    }
    const raw = await this.app.vault.cachedRead(file);
    const blockText = extractProjectTaskBlocks(raw);
    const existingIndex = this.noteTaskIndex.find((entry) => entry.path === file.path);
    if (!blockText && !existingIndex) {
      return 0;
    }
    const hash = hashText(blockText);
    if (existingIndex?.hash === hash) {
      return 0;
    }
    const stat = await this.app.vault.adapter.stat(file.path);
    const sourceBase = {
      type: "note",
      path: file.path,
      syncMode: "linked",
      lastSyncedAt: toIsoLocal(now())
    };
    const parsed = parseFormattedTaskText(blockText, {
      projects: this.projects,
      defaultDate: toDateKey(now()),
      source: {
        id: crypto.randomUUID(),
        ...sourceBase,
        hash
      }
    });
    const createdIds = [];
    for (const [index, parsedTask] of parsed.tasks.entries()) {
      const projectId = parsedTask.input.projectId ?? await this.ensureImportProject(parsedTask.projectName);
      const taskHash = hashText(JSON.stringify(parsedTask.input));
      const sourceLink = {
        id: crypto.randomUUID(),
        ...sourceBase,
        line: parsedTask.line,
        hash: taskHash
      };
      const existingTask = this.findTaskBySource(file.path, taskHash);
      const input = {
        ...parsedTask.input,
        projectId,
        sourceLinks: [sourceLink]
      };
      try {
        const isPastInput = compareDateKeys(input.date, toDateKey(now())) < 0;
        const saved = existingTask ? await this.updateTask(existingTask.id, { ...input, completed: false }, "series", { autoResolveConflicts: true }) : await this.createTask({ ...input, completed: input.completed && (parsedTask.completionMode === "pending" || isPastInput) }, { autoResolveConflicts: true });
        if (isPastInput) {
          createdIds.push(saved.id);
          continue;
        }
        if (input.completed && parsedTask.completionMode === "today") {
          await this.updateTaskOccurrenceCompletion(saved.id, input.date, true);
        } else if (input.completed && parsedTask.completionMode === "series") {
          await this.completeTaskSeries(saved.id);
        }
        createdIds.push(saved.id);
      } catch (error) {
        console.error("Failed to sync note task", file.path, error);
      }
    }
    const missingTaskIds = existingIndex?.taskIds.filter((taskId) => !createdIds.includes(taskId)) ?? [];
    for (const taskId of missingTaskIds) {
      const task = this.findTask(taskId);
      if (!task) {
        continue;
      }
      await this.patchTask(taskId, {
        sourceLinks: task.sourceLinks.map((source) => source.path === file.path ? { ...source, missing: true } : source)
      });
    }
    const nextIndex = {
      path: file.path,
      mtime: stat?.mtime ?? Date.now(),
      hash,
      taskIds: createdIds,
      parsedAt: toIsoLocal(now())
    };
    this.noteTaskIndex = [...this.noteTaskIndex.filter((entry) => entry.path !== file.path), nextIndex];
    await this.enqueueWrite(() => this.writeJson(this.pathFor(NOTE_TASK_INDEX_FILE), { files: this.noteTaskIndex }));
    if (createdIds.length > 0 || missingTaskIds.length > 0) {
      await this.recordWriteHistory({
        type: "note-sync",
        summary: `\u540C\u6B65\u7B14\u8BB0 ${file.path}\uFF0C\u4EFB\u52A1 ${createdIds.length} \u4E2A`,
        taskIds: createdIds
      });
      this.trigger("changed");
    }
    return createdIds.length;
  }
  async deleteTask(taskId, scope = "series") {
    this.assertWritable();
    const task = this.findTask(taskId);
    if (!task) {
      return;
    }
    if (scope === "single" && task.occurrenceDates.length > 1) {
      await this.deleteTaskOccurrence(taskId, task.date);
      return;
    }
    const timestamp = toIsoLocal(now());
    const childrenToReparent = this.getAllTasks().filter((candidate) => (candidate.viewState.mindmap.parentTaskId ?? null) === taskId);
    const childMutations = childrenToReparent.map((child, index) => {
      const next = cloneTask(child);
      next.viewState = mergeViewState2(next.viewState, {
        mindmap: {
          ...next.viewState.mindmap,
          parentTaskId: task.viewState.mindmap.parentTaskId ?? null,
          childOrder: Date.now() + index
        }
      }, next.status);
      next.updatedAt = timestamp;
      next.revision = (next.revision ?? 0) + 1;
      return next;
    });
    const childIds = new Set(childrenToReparent.map((child) => child.id));
    const removed = this.replaceTasks([taskId, ...childIds], childMutations);
    await this.persistMonths(monthsForTasks([...removed, ...childMutations]));
    await this.reloadCurrentFolderData();
    this.trigger("changed");
  }
  async deleteTaskOccurrence(taskId, date) {
    this.assertWritable();
    const task = this.findTask(taskId);
    if (!task) {
      return;
    }
    if (!isOccurrenceDateAvailable(task, date, date)) {
      throw new Error("\u4EFB\u52A1\u53D1\u751F\u65E5\u671F\u4E0D\u5B58\u5728");
    }
    const source = cloneTask(task);
    appendOccurrenceDate(source, date);
    const executionProgress = getTaskExecutionProgress(source);
    if (source.occurrenceDates.length === 1 || isCompletionGatedTask(source) && executionProgress.total <= 1) {
      const removed = this.replaceTasks([task.id], []);
      await this.persistMonths(monthsForTasks(removed));
      await this.reloadCurrentFolderData();
      this.trigger("changed");
      return;
    }
    if (isCompletionGatedTask(source)) {
      const next2 = cloneTask(source);
      next2.occurrenceDates = source.occurrenceDates.filter((entry) => entry !== date);
      next2.occurrenceStates = source.occurrenceStates.filter((entry) => entry.date !== date);
      next2.occurrenceOverrides = replaceOccurrenceOverride(next2, date, { date, skipped: true, reason: "deleted" });
      next2.recurrenceCount = Math.max(1, executionProgress.total - 1);
      next2.updatedAt = toIsoLocal(now());
      next2.revision = (next2.revision ?? 0) + 1;
      this.assertCompositeTaskConsistency([next2], /* @__PURE__ */ new Set([task.id]));
      this.replaceTasks([task.id], [next2]);
      await this.persistMonths(monthsForTasks([task, next2]));
      await this.reloadCurrentFolderData();
      this.trigger("changed");
      return;
    }
    const next = cloneTask(source);
    next.occurrenceDates = source.occurrenceDates.filter((entry) => entry !== date);
    next.occurrenceStates = source.occurrenceStates.filter((entry) => entry.date !== date);
    next.occurrenceOverrides = source.occurrenceOverrides.filter((entry) => entry.date !== date);
    if (next.occurrenceDates.length > 0) {
      next.date = next.occurrenceDates[0];
      next.recurrence = detectRecurrenceFromDates(next.occurrenceDates);
      next.recurrenceCount = next.occurrenceDates.length;
      next.recurrenceUntil = next.occurrenceDates.length > 1 ? next.occurrenceDates[next.occurrenceDates.length - 1] : null;
    }
    next.updatedAt = toIsoLocal(now());
    next.revision = (next.revision ?? 0) + 1;
    this.assertCompositeTaskConsistency([next], /* @__PURE__ */ new Set([task.id]));
    this.replaceTasks([task.id], [next]);
    await this.persistMonths(monthsForTasks([task, next]));
    await this.reloadCurrentFolderData();
    this.trigger("changed");
  }
  async completeTaskSeries(taskId, throughDate) {
    this.assertWritable();
    const task = this.findTask(taskId);
    if (!task) {
      return;
    }
    const effectiveDate = throughDate ?? (shouldPostponeUncompleted(task) ? getEffectiveOccurrenceDates(task, toDateKey(now())).slice(-1)[0] ?? toDateKey(now()) : task.occurrenceDates[task.occurrenceDates.length - 1]);
    if (!isOccurrenceDateAvailable(task, effectiveDate, effectiveDate)) {
      throw new Error("\u4EFB\u52A1\u53D1\u751F\u65E5\u671F\u4E0D\u5B58\u5728");
    }
    const source = cloneTask(task);
    appendOccurrenceDate(source, effectiveDate);
    const next = cloneTask(source);
    const effectiveDates = shouldPostponeUncompleted(source) ? getEffectiveOccurrenceDates(source, effectiveDate) : source.occurrenceDates;
    const datesToComplete = effectiveDates.filter((date) => compareDateKeys(date, effectiveDate) <= 0);
    if (datesToComplete.length === 0) {
      throw new Error("\u6CA1\u6709\u53EF\u4FDD\u7559\u7684\u4EFB\u52A1\u53D1\u751F\u65E5\u671F");
    }
    const stamp = toIsoLocal(now());
    next.occurrenceDates = datesToComplete;
    next.occurrenceOverrides = source.occurrenceOverrides.filter((entry) => datesToComplete.includes(entry.date));
    next.occurrenceStates = datesToComplete.reduce((records, date) => {
      const existing = getOccurrenceState(source, date);
      records.push(
        buildNormalizedOccurrenceState(date, source.kind, source.subtasks, getAllSubtaskIds(source), existing?.completedAt ?? stamp)
      );
      return records;
    }, []);
    next.date = next.occurrenceDates[0];
    if (shouldPostponeUncompleted(next)) {
      next.recurrenceCount = next.occurrenceDates.length;
      next.recurrenceUntil = null;
    } else {
      next.recurrence = detectRecurrenceFromDates(next.occurrenceDates);
      next.recurrenceCount = next.occurrenceDates.length;
      next.recurrenceUntil = next.occurrenceDates.length > 1 ? next.occurrenceDates[next.occurrenceDates.length - 1] : null;
    }
    if (next.kind === "simple") {
      next.status = "done";
      next.viewState = mergeViewState2(next.viewState, { board: { ...next.viewState.board, columnId: "done" } }, "done");
    }
    next.updatedAt = stamp;
    next.revision = (next.revision ?? 0) + 1;
    this.assertCompositeTaskConsistency([next], /* @__PURE__ */ new Set([task.id]));
    this.replaceTasks([task.id], [next]);
    await this.persistMonths(monthsForTasks([task, next]));
    await this.reloadCurrentFolderData();
    this.trigger("changed");
  }
  async createProject(input) {
    this.assertWritable();
    const timestamp = toIsoLocal(now());
    const project = {
      id: crypto.randomUUID(),
      name: input.name.trim() || "\u672A\u547D\u540D\u9879\u76EE",
      description: input.description?.trim() || "",
      color: input.color?.trim() || randomColor(),
      status: input.status ?? "active",
      createdAt: timestamp,
      updatedAt: timestamp
    };
    const page = {
      id: crypto.randomUUID(),
      projectId: project.id,
      name: project.name,
      columnOrder: ["title", "status", "priority", "tags", "recurrence", "schedule", "completion", "description", "actions"],
      createdAt: timestamp,
      updatedAt: timestamp
    };
    this.projects.push(project);
    this.progressPages.push(page);
    await this.enqueueWrite(async () => {
      await this.writeJson(this.pathFor(PROJECTS_FILE), { projects: this.projects });
      await this.writeJson(this.pathFor(PROGRESS_FILE), { pages: this.progressPages });
    });
    await this.reloadCurrentFolderData();
    this.trigger("changed");
    return { ...project };
  }
  async updateProject(projectId, patch) {
    this.assertWritable();
    const project = this.projects.find((entry) => entry.id === projectId);
    if (!project) {
      throw new Error("\u9879\u76EE\u4E0D\u5B58\u5728");
    }
    project.name = patch.name?.trim() || project.name;
    project.description = patch.description?.trim() ?? project.description;
    project.color = patch.color?.trim() || project.color;
    project.status = patch.status ?? project.status;
    project.updatedAt = toIsoLocal(now());
    const page = this.progressPages.find((entry) => entry.projectId === projectId);
    if (page) {
      page.name = project.name;
      page.updatedAt = project.updatedAt;
    }
    await this.enqueueWrite(async () => {
      await this.writeJson(this.pathFor(PROJECTS_FILE), { projects: this.projects });
      await this.writeJson(this.pathFor(PROGRESS_FILE), { pages: this.progressPages });
    });
    await this.reloadCurrentFolderData();
    this.trigger("changed");
  }
  async deleteProject(projectId) {
    this.assertWritable();
    this.projects = this.projects.filter((project) => project.id !== projectId);
    this.progressPages = this.progressPages.filter((page) => page.projectId !== projectId);
    const removedTasks = this.replaceTasks(
      this.getTasksForProject(projectId).map((task) => task.id),
      []
    );
    const affectedMonths = [...new Set(monthsForTasks(removedTasks))];
    await this.enqueueWrite(async () => {
      await this.writeJson(this.pathFor(PROJECTS_FILE), { projects: this.projects });
      await this.writeJson(this.pathFor(PROGRESS_FILE), { pages: this.progressPages });
      for (const month of affectedMonths) {
        await this.flushMonth(month);
      }
    });
    await this.reloadCurrentFolderData();
    this.trigger("changed");
  }
  async reorderProgressPage(projectId, direction) {
    this.assertWritable();
    const index = this.progressPages.findIndex((page) => page.projectId === projectId);
    const target = index + direction;
    if (index < 0 || target < 0 || target >= this.progressPages.length) {
      return;
    }
    const [item] = this.progressPages.splice(index, 1);
    this.progressPages.splice(target, 0, item);
    await this.enqueueWrite(() => this.writeJson(this.pathFor(PROGRESS_FILE), { pages: this.progressPages }));
    await this.reloadCurrentFolderData();
    this.trigger("changed");
  }
  getProjectExecutionSummary(projectId) {
    const executableTasks = this.getTasksForProject(projectId).filter((task) => task.kind === "simple");
    const totals = executableTasks.reduce(
      (acc, task) => {
        const progress2 = getTaskExecutionProgress(task);
        acc.totalSteps += progress2.total;
        acc.completedSteps += progress2.completed;
        return acc;
      },
      { totalSteps: 0, completedSteps: 0 }
    );
    const progress = totals.totalSteps === 0 ? 0 : Math.round(totals.completedSteps / totals.totalSteps * 100);
    return {
      totalSteps: totals.totalSteps,
      completedSteps: totals.completedSteps,
      progress
    };
  }
  getProjectProgress(projectId) {
    return this.getProjectExecutionSummary(projectId).progress;
  }
  buildTaskImportPreview(tasks, issues) {
    const newProjectNames = /* @__PURE__ */ new Set();
    const previewTasks = [];
    tasks.forEach((entry) => {
      const projectResolution = this.resolveImportProject(entry);
      const isCompletionInput = entry.input.completed === true;
      const isPlannedInput = entry.syntax === "planned";
      const matched = isCompletionInput ? this.findTaskByCompletionIdentity(entry.input.title, projectResolution.projectId, entry.input.date) : this.findTaskByImportIdentity(entry.input.title, projectResolution.projectId, entry.input.date);
      if (!matched && !entry.createReady) {
        issues.push({
          line: entry.line,
          raw: entry.raw,
          blocking: true,
          message: isCompletionInput ? `\u6CA1\u6709\u627E\u5230\u4ECA\u65E5\u5DF2\u6709\u4EFB\u52A1\u300C${entry.input.title}\u300D\uFF0C\u6781\u7B80\u5B8C\u6210\u8F93\u5165\u4E0D\u4F1A\u521B\u5EFA\u65B0\u4EFB\u52A1` : isPlannedInput ? "\u521B\u5EFA\u4EFB\u52A1\u5FC5\u987B\u63D0\u4F9B\u65E5\u671F\uFF0C\u4F8B\u5982 @2026-05-25\uFF1B\u666E\u901A\u4EFB\u52A1\u7684\u65F6\u95F4\u6BB5\u53EF\u7701\u7565" : "\u6781\u7B80\u672A\u5B8C\u6210\u884C\u4E0D\u4F1A\u521B\u5EFA\u4EFB\u52A1\uFF1B\u521B\u5EFA\u4EFB\u52A1\u8BF7\u4F7F\u7528\u300C+ \u4EFB\u52A1\uFF1A\u300D\u8BA1\u5212\u8BED\u6CD5"
        });
        return;
      }
      if (matched && !isCompletionInput && !entry.createReady) {
        issues.push({
          line: entry.line,
          raw: entry.raw,
          blocking: true,
          message: isPlannedInput ? "\u8986\u76D6\u4EFB\u52A1\u5FC5\u987B\u63D0\u4F9B\u65E5\u671F\uFF0C\u4F8B\u5982 @2026-05-25\uFF1B\u666E\u901A\u4EFB\u52A1\u7684\u65F6\u95F4\u6BB5\u53EF\u7701\u7565" : "\u6781\u7B80\u672A\u5B8C\u6210\u884C\u4E0D\u4F1A\u521B\u5EFA\u6216\u8986\u76D6\u4EFB\u52A1\uFF1B\u8986\u76D6\u4EFB\u52A1\u8BF7\u4F7F\u7528\u300C+ \u4EFB\u52A1\uFF1A\u300D\u8BA1\u5212\u8BED\u6CD5"
        });
        return;
      }
      if (isPlannedInput && entry.input.kind === "composite" && !entry.hasTimeRange) {
        issues.push({
          line: entry.line,
          raw: entry.raw,
          blocking: true,
          message: "\u7EC4\u5408\u4EFB\u52A1\u5FC5\u987B\u63D0\u4F9B\u5B8C\u6574\u5F00\u59CB\u65F6\u95F4\u548C\u7ED3\u675F\u65F6\u95F4\uFF0C\u4F8B\u5982 @2026-05-25 09:00-09:30"
        });
        return;
      }
      if (isPlannedInput && entry.parentTitle && !entry.hasTimeRange) {
        issues.push({
          line: entry.line,
          raw: entry.raw,
          blocking: true,
          message: "\u7EC4\u5408\u4EFB\u52A1\u7684\u5B50\u4EFB\u52A1\u5FC5\u987B\u63D0\u4F9B\u5B8C\u6574\u5F00\u59CB\u65F6\u95F4\u548C\u7ED3\u675F\u65F6\u95F4\uFF0C\u4F8B\u5982 @2026-05-25 09:00-09:30"
        });
        return;
      }
      if (projectResolution.newProjectName) {
        newProjectNames.add(projectResolution.newProjectName);
      }
      previewTasks.push({
        line: entry.line,
        raw: entry.raw,
        input: {
          ...entry.input,
          projectId: projectResolution.projectId,
          viewState: applyMarkdownReferencePreview(entry.input.viewState, entry.parentTitle)
        },
        projectId: projectResolution.projectId,
        projectName: projectResolution.projectName,
        parentTitle: entry.parentTitle,
        dependencyTitles: entry.dependencyTitles,
        matchedTaskId: matched?.id,
        matchedTaskTitle: matched?.title,
        action: resolveTaskImportAction(Boolean(matched), entry.completionMode, isCompletionInput),
        completionMode: entry.completionMode
      });
    });
    const isPlannedMarkdown = tasks.length > 0 && tasks.every((task) => task.syntax === "planned" && task.input.completed !== true);
    return {
      sourceFormat: isPlannedMarkdown ? "markdown-planned" : "markdown-minimal",
      tasks: previewTasks,
      issues,
      summary: {
        total: previewTasks.length,
        completed: previewTasks.filter((task) => task.input.completed || (task.input.completedOccurrenceDates?.length ?? 0) > 0).length,
        composite: previewTasks.filter((task) => task.input.kind === "composite").length,
        createCount: previewTasks.filter((task) => task.action === "create").length,
        overwriteCount: previewTasks.filter((task) => task.action === "overwrite").length,
        completeTodayCount: previewTasks.filter((task) => task.action === "complete-today").length,
        completeSeriesCount: previewTasks.filter((task) => task.action === "complete-series").length,
        newProjectNames: [...newProjectNames]
      }
    };
  }
  buildDataMigrationImportPreview(records) {
    const importedTasks = dataMigrationPackageToTasks(records);
    const projectPlan = buildDataMigrationProjectPlan(records.projects, this.projects);
    const taskPlan = buildDataMigrationTaskPlan(importedTasks, this.getAllTasks(), projectPlan.projectIdBySourceId);
    const dataMigration = summarizeDataMigrationPackage(records);
    const previewTasks = importedTasks.map((task) => {
      const targetTaskId = taskPlan.taskIdBySourceId.get(task.id) ?? task.id;
      const targetProjectId = task.projectId ? projectPlan.projectIdBySourceId.get(task.projectId) ?? task.projectId : void 0;
      const matched = this.findTask(targetTaskId) ?? findTaskByMigrationIdentity(this.getAllTasks(), task.title, targetProjectId, task.date);
      return {
        line: 0,
        raw: task.title,
        input: taskToDataMigrationImportInput(task, targetProjectId),
        projectId: targetProjectId,
        projectName: targetProjectId ? this.getProject(targetProjectId)?.name ?? records.projects.find((project) => project.id === task.projectId)?.name : UNASSIGNED_PROJECT_LABEL,
        matchedTaskId: matched?.id,
        matchedTaskTitle: matched?.title,
        action: matched ? "overwrite" : "create",
        completionMode: "pending"
      };
    });
    return {
      sourceFormat: "data-migration",
      tasks: previewTasks,
      issues: [],
      dataMigration,
      summary: {
        total: records.tasks.length,
        completed: importedTasks.filter(isTaskFullyCompleted2).length,
        composite: dataMigration.compositeTasks,
        createCount: taskPlan.createCount,
        overwriteCount: taskPlan.overwriteCount,
        completeTodayCount: 0,
        completeSeriesCount: 0,
        newProjectNames: projectPlan.newProjectNames
      }
    };
  }
  resolveImportProject(entry) {
    if (entry.projectName === UNASSIGNED_PROJECT_LABEL) {
      return { projectName: UNASSIGNED_PROJECT_LABEL };
    }
    if (entry.input.projectId) {
      return {
        projectId: entry.input.projectId,
        projectName: this.getProject(entry.input.projectId)?.name
      };
    }
    if (entry.projectName) {
      const existing = this.projects.find((project) => project.name === entry.projectName);
      if (existing) {
        return { projectId: existing.id, projectName: existing.name };
      }
      return { projectName: entry.projectName, newProjectName: entry.projectName };
    }
    return {};
  }
  findTaskByImportIdentity(title, projectId, date) {
    const sameProject = this.getAllTasks().filter(
      (task) => normalizeImportIdentity2(task.title) === normalizeImportIdentity2(title) && (task.projectId ?? void 0) === projectId
    );
    const sameDate = sameProject.find((task) => isOccurrenceDateAvailable(task, date, date));
    if (sameDate) {
      return sameDate;
    }
    return sameProject.sort((left, right) => right.updatedAt.localeCompare(left.updatedAt))[0];
  }
  findTaskByCompletionIdentity(title, projectId, date) {
    return this.getAllTasks().find(
      (task) => normalizeImportIdentity2(task.title) === normalizeImportIdentity2(title) && (task.projectId ?? void 0) === projectId && isOccurrenceDateAvailable(task, date, date)
    );
  }
  findTaskByTitle(title, projectId) {
    return this.getAllTasks().filter((task) => normalizeImportIdentity2(task.title) === normalizeImportIdentity2(title) && (task.projectId ?? void 0) === projectId).sort((left, right) => right.updatedAt.localeCompare(left.updatedAt))[0];
  }
  findCompositeTaskByTitle(title, projectId) {
    return this.getAllTasks().filter((task) => task.kind === "composite").filter((task) => normalizeImportIdentity2(task.title) === normalizeImportIdentity2(title) && (task.projectId ?? void 0) === projectId).sort((left, right) => right.updatedAt.localeCompare(left.updatedAt))[0];
  }
  resolveMarkdownViewState(viewState, parentTaskId, dependencyTitles, projectId) {
    const dependencyIds = dependencyTitles.map((title) => this.findTaskByTitle(title, projectId)?.id).filter((id) => Boolean(id));
    return {
      ...viewState ?? {},
      gantt: {
        ...viewState?.gantt ?? {},
        rowOrder: viewState?.gantt?.rowOrder ?? 0,
        dependencyIds,
        locked: viewState?.gantt?.locked ?? false,
        milestone: viewState?.gantt?.milestone ?? false
      },
      mindmap: {
        ...viewState?.mindmap ?? {},
        parentTaskId,
        childOrder: viewState?.mindmap?.childOrder ?? Date.now(),
        expanded: viewState?.mindmap?.expanded ?? true
      }
    };
  }
  async ensureImportProject(projectName) {
    if (!projectName || projectName === UNASSIGNED_PROJECT_LABEL) {
      return void 0;
    }
    const existing = this.projects.find((project) => project.name === projectName);
    if (existing) {
      return existing.id;
    }
    const created = await this.createProject({ name: projectName, status: "active" });
    return created.id;
  }
  async applyImportTask(entry) {
    const projectId = entry.input.projectId ?? await this.ensureImportProject(entry.projectName);
    const parent = entry.parentTitle ? this.findCompositeTaskByTitle(entry.parentTitle, projectId) : void 0;
    if (entry.parentTitle && !parent) {
      throw new Error(`\u672A\u627E\u5230\u7EC4\u5408\u4EFB\u52A1\u300C${entry.parentTitle}\u300D\uFF0C\u65E0\u6CD5\u6302\u5165\u5B50\u4EFB\u52A1`);
    }
    const input = {
      ...entry.input,
      projectId,
      kind: parent ? "simple" : entry.input.kind,
      subtasks: [],
      viewState: this.resolveMarkdownViewState(entry.input.viewState, parent?.id ?? null, entry.dependencyTitles ?? [], projectId)
    };
    const existing = entry.action === "complete-today" || entry.action === "complete-series" ? this.findTaskByCompletionIdentity(input.title, projectId, input.date) : this.findTaskByImportIdentity(input.title, projectId, input.date);
    if (existing) {
      if (entry.action === "complete-today") {
        await this.updateTaskOccurrenceCompletion(existing.id, input.date, true);
        return this.getTask(existing.id) ?? existing;
      }
      if (entry.action === "complete-series") {
        await this.completeTaskSeries(existing.id, input.date);
        return this.getTask(existing.id) ?? existing;
      }
      const normalizedPatch = {
        ...input,
        occurrenceOverrides: input.occurrenceOverrides ?? [],
        completed: void 0
      };
      const updated = await this.updateTask(existing.id, normalizedPatch, "series", { autoResolveConflicts: true });
      return updated;
    }
    const created = await this.createTask(
      {
        ...input,
        completed: input.completed && (entry.completionMode === "pending" || compareDateKeys(input.date, toDateKey(now())) < 0)
      },
      { autoResolveConflicts: true }
    );
    if (compareDateKeys(input.date, toDateKey(now())) < 0) {
      return this.getTask(created.id) ?? created;
    }
    if (input.completed && entry.completionMode === "today") {
      await this.updateTaskOccurrenceCompletion(created.id, input.date, true);
      return this.getTask(created.id) ?? created;
    }
    if (input.completed && entry.completionMode === "series") {
      await this.completeTaskSeries(created.id);
      return this.getTask(created.id) ?? created;
    }
    return created;
  }
  async importDataMigrationPackage(records, historySummary) {
    this.assertWritable();
    const importedTasks = dataMigrationPackageToTasks(records);
    const projectPlan = buildDataMigrationProjectPlan(records.projects, this.projects);
    const progressPages = remapDataMigrationProgressPages(records.progressPages, projectPlan.projectIdBySourceId, this.progressPages);
    const taskPlan = buildDataMigrationTaskPlan(importedTasks, this.getAllTasks(), projectPlan.projectIdBySourceId);
    const nextTasks = taskPlan.tasks.map((task) => normalizeStoredTask(remapDataMigrationTask(task, taskPlan.taskIdBySourceId, projectPlan.projectIdBySourceId)));
    const replacedIds = new Set(taskPlan.replacedTaskIds);
    const existingTasks = this.getAllTasks();
    const existingAfterReplace = existingTasks.filter((task) => !replacedIds.has(task.id));
    const allTasksAfterImport = [...existingAfterReplace, ...nextTasks];
    nextTasks.forEach((task) => {
      assertValidTaskMindmapParent(task, allTasksAfterImport.filter((candidate) => candidate.id !== task.id));
    });
    this.assertCompositeTaskConsistency(nextTasks, replacedIds);
    this.assertNoConflicts(
      nextTasks,
      new Set(existingTasks.filter((task) => replacedIds.has(task.id)).flatMap((task) => [...occurrenceKeysForTask(task)]))
    );
    const importedProjectIds = new Set(projectPlan.projects.map((project) => project.id));
    const importedPageIds = new Set(progressPages.map((page) => page.id));
    const importedPageProjectIds = new Set(progressPages.map((page) => page.projectId));
    this.projects = [
      ...this.projects.filter((project) => !importedProjectIds.has(project.id)),
      ...projectPlan.projects
    ];
    this.progressPages = [
      ...this.progressPages.filter((page) => !importedPageIds.has(page.id) && !importedPageProjectIds.has(page.projectId)),
      ...progressPages
    ];
    const removedTasks = this.replaceTasks([...replacedIds], nextTasks);
    const affectedMonths = monthsForTasks([...removedTasks, ...nextTasks]);
    await this.enqueueWrite(async () => {
      await this.writeJson(this.pathFor(PROJECTS_FILE), { projects: this.projects });
      await this.writeJson(this.pathFor(PROGRESS_FILE), { pages: this.progressPages });
      for (const month of affectedMonths) {
        await this.flushMonth(month);
      }
    });
    await this.reloadCurrentFolderData();
    const changed = nextTasks.map((task) => this.getTask(task.id) ?? task);
    await this.recordWriteHistory({
      type: "import",
      summary: historySummary ?? `\u5BFC\u5165\u6570\u636E\u8FC1\u79FB JSON\uFF1A\u9879\u76EE ${records.projects.length} \u4E2A\uFF0C\u4EFB\u52A1 ${records.tasks.length} \u4E2A\uFF0C\u65B0\u589E ${taskPlan.createCount}\uFF0C\u8986\u76D6 ${taskPlan.overwriteCount}`,
      taskIds: changed.map((task) => task.id)
    });
    this.trigger("changed");
    return changed;
  }
  normalizeTaskInput(input) {
    const title = input.title.trim();
    if (!title) {
      throw new Error("\u4EFB\u52A1\u6807\u9898\u4E0D\u80FD\u4E3A\u7A7A");
    }
    const date = input.date.trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      throw new Error("\u4EFB\u52A1\u65E5\u671F\u683C\u5F0F\u9519\u8BEF");
    }
    const startTime = normalizeClockTime(input.startTime, "\u5F00\u59CB\u65F6\u95F4");
    const endTime = normalizeClockTime(input.endTime, "\u7ED3\u675F\u65F6\u95F4");
    const start = parseTimeToMinutes(startTime);
    const end = parseTimeToMinutes(endTime);
    if (startTime && !endTime || !startTime && endTime) {
      throw new Error("\u5F00\u59CB\u65F6\u95F4\u548C\u7ED3\u675F\u65F6\u95F4\u5FC5\u987B\u540C\u65F6\u586B\u5199");
    }
    if (start !== null && end !== null) {
      if (start >= end) {
        throw new Error("\u7ED3\u675F\u65F6\u95F4\u5FC5\u987B\u665A\u4E8E\u5F00\u59CB\u65F6\u95F4");
      }
    }
    const kind = input.kind ?? "simple";
    const recurrence = isCompositeKind(kind) ? "daily" : normalizeTaskRecurrence(input.recurrence);
    const recurrenceUntil = isCompositeKind(kind) ? null : normalizeDateOrUndefined(input.recurrenceUntil);
    const normalizedRecurrenceCount = normalizePositiveInteger(input.recurrenceCount);
    const recurrenceCount = isCompositeKind(kind) ? SINGLE_TASK_RECURRENCE_COUNT : normalizedRecurrenceCount ?? (recurrenceUntil ? null : SINGLE_TASK_RECURRENCE_COUNT);
    const subtasks = normalizeSubtaskInputs(input.subtasks, kind);
    if (recurrenceUntil && compareDateKeys(recurrenceUntil, date) < 0) {
      throw new Error("\u91CD\u590D\u7ED3\u675F\u65E5\u671F\u4E0D\u80FD\u65E9\u4E8E\u9996\u4E2A\u4EFB\u52A1\u65E5\u671F");
    }
    return {
      kind,
      title,
      description: input.description?.trim() || "",
      projectId: input.projectId || void 0,
      status: normalizeTaskStatus2(input.status),
      priority: normalizeTaskPriority2(input.priority),
      tags: [],
      date,
      startTime,
      endTime,
      recurrence,
      recurrenceCount,
      recurrenceUntil,
      consumeRequiresCompletion: isCompositeKind(kind) ? false : Boolean(input.consumeRequiresCompletion),
      occurrenceDates: normalizeOccurrenceDates(input.occurrenceDates),
      completedOccurrenceDates: normalizeOccurrenceDates(input.completedOccurrenceDates),
      occurrenceOverrides: normalizeOccurrenceOverrides(input.occurrenceOverrides),
      subtasks,
      viewState: input.viewState,
      sourceLinks: normalizeSourceLinks(input.sourceLinks),
      notes: normalizeTaskNotes(input.notes),
      mindmapComments: normalizeMindmapComments(input.mindmapComments, ""),
      completed: input.completed ?? false
    };
  }
  buildSeriesTask(input, original, completedPatch) {
    const timestamp = toIsoLocal(now());
    const id = original?.id ?? crypto.randomUUID();
    const resolvedKind = input.kind ?? "simple";
    const resolvedStatus = resolvedKind === "composite" ? "todo" : input.status ?? original?.status ?? "todo";
    const generatedDates = buildOccurrenceDates(input);
    const subtasks = resolveTaskSubtasks(input.subtasks, resolvedKind, original?.subtasks ?? []);
    const occurrenceStates = resolveOccurrenceStates({
      input,
      original,
      subtasks,
      occurrenceDates: generatedDates,
      timestamp,
      completedPatch
    });
    const completedHistoryDates = occurrenceStates.filter((state) => Boolean(state.completedAt)).map((state) => state.date);
    const occurrenceDates = [.../* @__PURE__ */ new Set([...generatedDates, ...completedHistoryDates])].sort(compareDateKeys);
    const mergedViewState = mergeViewState2(original?.viewState, input.viewState, resolvedStatus);
    if (resolvedKind === "simple") {
      mergedViewState.board.columnId = resolvedStatus;
    }
    return {
      id,
      kind: resolvedKind,
      title: input.title,
      description: input.description,
      projectId: input.projectId,
      status: resolvedStatus,
      priority: resolvedKind === "composite" ? void 0 : input.priority ?? original?.priority,
      tags: [],
      date: generatedDates[0] ?? occurrenceDates[0],
      startTime: input.startTime,
      endTime: input.endTime,
      recurrence: resolvedKind === "composite" ? "daily" : input.recurrence,
      recurrenceCount: resolvedKind === "composite" ? SINGLE_TASK_RECURRENCE_COUNT : input.recurrenceCount ?? null,
      recurrenceUntil: resolvedKind === "composite" ? null : input.recurrenceUntil ?? null,
      consumeRequiresCompletion: resolvedKind === "composite" ? false : Boolean(input.consumeRequiresCompletion),
      subtasks,
      occurrenceDates,
      occurrenceStates,
      occurrenceOverrides: (input.occurrenceOverrides ?? original?.occurrenceOverrides ?? []).filter(
        (override) => occurrenceDates.includes(override.date) || override.skipped === true
      ),
      viewState: mergedViewState,
      sourceLinks: input.sourceLinks ?? original?.sourceLinks ?? [],
      notes: input.notes ?? original?.notes ?? [],
      mindmapComments: normalizeMindmapComments(input.mindmapComments ?? original?.mindmapComments, id),
      createdAt: original?.createdAt ?? timestamp,
      updatedAt: timestamp,
      revision: original ? (original.revision ?? 0) + 1 : 1
    };
  }
  assertNoConflicts(candidates, excludedOccurrenceKeys) {
    const existing = this.getAllTaskOccurrences().filter((task) => !excludedOccurrenceKeys.has(task.id));
    const candidateOccurrences = candidates.flatMap((task) => expandTask(task));
    const taskById = new Map([...this.getAllTasks(), ...candidates].map((task) => [task.id, task]));
    for (const task of candidateOccurrences) {
      this.assertTaskWindowValid(task, existing, taskById);
    }
    for (let index = 0; index < candidateOccurrences.length; index += 1) {
      this.assertTaskWindowValid(
        candidateOccurrences[index],
        candidateOccurrences.filter((_, innerIndex) => innerIndex !== index),
        taskById
      );
    }
  }
  assertTaskWindowValid(task, against, taskById) {
    const start = parseTimeToMinutes(task.startTime);
    const end = parseTimeToMinutes(task.endTime);
    if (start === null || end === null) {
      return;
    }
    const overlapped = against.some((item) => {
      if (item.date !== task.date) {
        return false;
      }
      if (shareCompositeSchedulingContainer(task.taskId, item.taskId, taskById)) {
        return false;
      }
      const otherStart = parseTimeToMinutes(item.startTime);
      const otherEnd = parseTimeToMinutes(item.endTime);
      return otherStart !== null && otherEnd !== null && start < otherEnd && end > otherStart;
    });
    if (overlapped) {
      throw new Error(`\u4EFB\u52A1\u65F6\u95F4\u51B2\u7A81\uFF1A${task.date} ${task.startTime}-${task.endTime}`);
    }
  }
  autoResolveTaskConflicts(candidates, excludedOccurrenceKeys) {
    const adjusted = candidates.map(cloneTask);
    const taskById = new Map([...this.getAllTasks(), ...adjusted].map((task) => [task.id, task]));
    const occupied = buildOccupiedOccurrenceMap(this.getAllTaskOccurrences().filter((task) => !excludedOccurrenceKeys.has(task.id)));
    adjusted.forEach((task) => {
      expandTask(task).sort(compareOccurrences).forEach((occurrence) => {
        const start = parseTimeToMinutes(occurrence.startTime);
        const end = parseTimeToMinutes(occurrence.endTime);
        if (start === null || end === null) {
          return;
        }
        const dateOccupied = occupied.get(occurrence.date) ?? [];
        const blockingIntervals = dateOccupied.filter((interval) => !shareCompositeSchedulingContainer(occurrence.taskId, interval.taskId, taskById));
        if (!hasTimeOverlap(blockingIntervals, start, end)) {
          dateOccupied.push({ taskId: occurrence.taskId, start, end });
          occupied.set(occurrence.date, sortOccupiedMinutes(dateOccupied));
          return;
        }
        const duration = Math.max(1, end - start);
        const resolved = findAvailableTaskWindow(blockingIntervals, start, duration, this.config.timeSlotMinutes);
        applyOccurrenceWindow(task, occurrence.date, resolved.startTime, resolved.endTime);
        dateOccupied.push({ taskId: occurrence.taskId, start: resolved.start, end: resolved.end });
        occupied.set(occurrence.date, sortOccupiedMinutes(dateOccupied));
      });
    });
    return adjusted;
  }
  assertCompositeTaskConsistency(candidates, excludedTaskIds) {
    const taskById = new Map(this.getAllTasks().filter((task) => !excludedTaskIds.has(task.id)).map((task) => [task.id, task]));
    candidates.forEach((task) => taskById.set(task.id, task));
    const validateTaskAndChildren = (task) => {
      assertCompositeDefinitionValid(task);
      const parentId = task.viewState.mindmap.parentTaskId ?? null;
      if (parentId) {
        const parent = taskById.get(parentId);
        if (parent?.kind === "composite") {
          assertChildTaskWithinComposite(task, parent);
        }
      }
      if (task.kind === "composite") {
        [...taskById.values()].filter((candidate) => (candidate.viewState.mindmap.parentTaskId ?? null) === task.id).forEach((child) => assertChildTaskWithinComposite(child, task));
      }
    };
    candidates.forEach(validateTaskAndChildren);
  }
  insertTask(task) {
    const month = toMonthKeyFromTask(task);
    const existing = this.tasks.get(month) ?? [];
    existing.push(task);
    existing.sort(compareSeriesTasks);
    this.tasks.set(month, existing);
  }
  replaceTasks(idsToRemove, replacements) {
    const removed = [];
    const targetIds = new Set(idsToRemove);
    for (const [month, tasks] of this.tasks.entries()) {
      const nextTasks = tasks.filter((task) => {
        const shouldKeep = !targetIds.has(task.id);
        if (!shouldKeep) {
          removed.push(task);
        }
        return shouldKeep;
      });
      if (nextTasks.length === 0) {
        this.tasks.delete(month);
      } else {
        this.tasks.set(month, nextTasks);
      }
    }
    for (const task of replacements) {
      this.insertTask(task);
    }
    return removed;
  }
  findTask(taskId) {
    for (const tasks of this.tasks.values()) {
      const found = tasks.find((task) => task.id === taskId);
      if (found) {
        return found;
      }
    }
    return void 0;
  }
  findTaskBySource(path, hash) {
    return this.getAllTasks().find((task) => task.sourceLinks.some((source) => source.path === path && source.hash === hash));
  }
  async recordWriteHistory(input) {
    const record = {
      id: crypto.randomUUID(),
      createdAt: toIsoLocal(now()),
      ...input
    };
    this.writeHistory = [record, ...this.writeHistory].slice(0, 100);
    await this.enqueueWrite(() => this.writeJson(this.pathFor(WRITE_HISTORY_FILE), { records: this.writeHistory }));
  }
  seedDefaultDataIfEmpty() {
    if (this.projects.length > 0 || this.getAllTasks().length > 0) {
      return;
    }
    const timestamp = toIsoLocal(now());
    const today = toDateKey(now());
    const projectId = crypto.randomUUID();
    const project = {
      id: projectId,
      name: "\u63D2\u4EF6\u4F53\u9A8C\u793A\u4F8B",
      description: "\u7528\u4E8E\u5C55\u793A\u4ECA\u65E5\u4EFB\u52A1\u3001\u770B\u677F\u3001\u7518\u7279\u56FE\u3001\u601D\u7EF4\u5BFC\u56FE\u4E0E\u5FEB\u901F\u8BB0\u5F55\u80FD\u529B\uFF0C\u53EF\u76F4\u63A5\u5220\u9664\u3002",
      color: "#2979ff",
      status: "active",
      createdAt: timestamp,
      updatedAt: timestamp
    };
    const page = {
      id: crypto.randomUUID(),
      projectId,
      name: project.name,
      columnOrder: ["title", "status", "priority", "tags", "recurrence", "schedule", "completion", "description", "actions"],
      createdAt: timestamp,
      updatedAt: timestamp
    };
    this.projects = [project];
    this.progressPages = [page];
    const planTask = this.buildSeriesTask({
      title: "\u68B3\u7406\u63D2\u4EF6\u4F7F\u7528\u6D41\u7A0B",
      description: "\u770B\u677F\u4E2D\u53EF\u4EE5\u5207\u6362\u72B6\u6001\uFF0C\u7518\u7279\u56FE\u4F1A\u5C55\u793A\u8BA1\u5212\u65F6\u95F4\u3002",
      projectId,
      status: "doing",
      priority: "high",
      tags: ["\u793A\u4F8B", "\u89C4\u5212"],
      date: today,
      startTime: "09:00",
      endTime: "10:00",
      recurrence: "daily",
      recurrenceCount: SINGLE_TASK_RECURRENCE_COUNT,
      viewState: {
        board: { columnId: "doing", order: 10 },
        mindmap: { parentTaskId: null, childOrder: 10, expanded: true, x: 280, y: 110 }
      },
      mindmapComments: []
    });
    planTask.mindmapComments = normalizeMindmapComments(
      [
        {
          id: crypto.randomUUID(),
          taskId: planTask.id,
          parentCommentId: null,
          content: "\u8BC4\u8BED\u8282\u70B9\u53EA\u5728\u601D\u7EF4\u5BFC\u56FE\u4E2D\u663E\u793A\uFF0C\u4E0D\u4F1A\u8FDB\u5165\u4EFB\u52A1\u5217\u8868\u3002",
          childOrder: 10,
          x: 540,
          y: 70,
          createdAt: timestamp,
          updatedAt: timestamp
        },
        {
          id: crypto.randomUUID(),
          taskId: planTask.id,
          parentCommentId: null,
          content: "\u53EF\u4EE5\u4ECE\u5FEB\u901F\u8BB0\u5F55\u9875\u7EE7\u7EED\u8FFD\u52A0\u8BC4\u8BED\u3002",
          childOrder: 20,
          x: 540,
          y: 160,
          createdAt: timestamp,
          updatedAt: timestamp
        }
      ],
      planTask.id
    );
    const buildTask = this.buildSeriesTask({
      title: "\u5B8C\u6210\u4E00\u4E2A\u7EC4\u5408\u4EFB\u52A1",
      description: "\u7EC4\u5408\u4EFB\u52A1\u53EF\u4EE5\u6302\u8F7D\u5355\u6B21\u3001\u6BCF\u65E5\u548C\u6BCF\u5468\u5B50\u4EFB\u52A1\uFF0C\u8FDB\u5EA6\u4F1A\u540C\u6B65\u5230\u603B\u89C8\u3002",
      projectId,
      status: "todo",
      priority: "medium",
      tags: ["\u793A\u4F8B"],
      date: today,
      startTime: "10:30",
      endTime: "11:30",
      recurrence: "daily",
      recurrenceCount: SINGLE_TASK_RECURRENCE_COUNT,
      kind: "composite",
      viewState: {
        board: { columnId: "todo", order: 20 },
        mindmap: { parentTaskId: planTask.id, childOrder: 20, expanded: true, x: 540, y: 270 }
      }
    });
    const createProjectTask = this.buildSeriesTask({
      title: "\u521B\u5EFA\u9879\u76EE",
      projectId,
      status: "todo",
      priority: "medium",
      tags: ["\u793A\u4F8B"],
      date: today,
      startTime: "10:35",
      endTime: "10:50",
      recurrence: "daily",
      recurrenceCount: SINGLE_TASK_RECURRENCE_COUNT,
      viewState: {
        board: { columnId: "todo", order: 21 },
        mindmap: { parentTaskId: buildTask.id, childOrder: 10, expanded: true, x: 800, y: 210 }
      }
    });
    const dailyDialogTask = this.buildSeriesTask({
      title: "\u5199\u5165\u65E5\u8BB0",
      projectId,
      status: "todo",
      priority: "medium",
      tags: ["\u793A\u4F8B"],
      date: today,
      startTime: "10:50",
      endTime: "11:05",
      recurrence: "daily",
      recurrenceCount: 5,
      viewState: {
        board: { columnId: "todo", order: 22 },
        mindmap: { parentTaskId: buildTask.id, childOrder: 20, expanded: true, x: 800, y: 290 }
      }
    });
    const weeklyReviewTask = this.buildSeriesTask({
      title: "\u5468\u590D\u76D8",
      projectId,
      status: "todo",
      priority: "low",
      tags: ["\u793A\u4F8B", "\u590D\u76D8"],
      date: today,
      startTime: "11:05",
      endTime: "11:20",
      recurrence: "weekly",
      recurrenceCount: 4,
      viewState: {
        board: { columnId: "todo", order: 23 },
        mindmap: { parentTaskId: buildTask.id, childOrder: 30, expanded: true, x: 800, y: 370 }
      }
    });
    const reviewTask = this.buildSeriesTask({
      title: "\u590D\u76D8\u4ECA\u65E5\u8BB0\u5F55",
      projectId,
      status: "done",
      priority: "low",
      tags: ["\u793A\u4F8B", "\u590D\u76D8"],
      date: today,
      startTime: "17:00",
      endTime: "17:30",
      recurrence: "daily",
      recurrenceCount: SINGLE_TASK_RECURRENCE_COUNT,
      completed: true,
      viewState: {
        board: { columnId: "done", order: 30 },
        mindmap: { parentTaskId: null, childOrder: 30, expanded: true, x: 280, y: 390 }
      }
    });
    [planTask, buildTask, createProjectTask, dailyDialogTask, weeklyReviewTask, reviewTask].forEach((task) => this.insertTask(task));
    this.writeHistory = [
      {
        id: crypto.randomUUID(),
        type: "import",
        summary: "\u521D\u59CB\u5316\u9ED8\u8BA4\u6F14\u793A\u6570\u636E",
        taskIds: [planTask.id, buildTask.id, createProjectTask.id, dailyDialogTask.id, weeklyReviewTask.id, reviewTask.id],
        createdAt: timestamp
      }
    ];
  }
  async loadConfigFile() {
    const path = this.pathFor(CONFIG_FILE);
    const dataFolder = sanitizeFolder(this.config.dataFolder);
    const existing = await this.readJson(path, isPartialPluginConfig);
    const merged = { ...DEFAULT_CONFIG, ...this.config, ...existing.value ?? {}, dataFolder };
    return {
      config: { ...merged, uiThemeMode: normalizeUiThemeMode(merged.uiThemeMode) },
      failedPaths: existing.ok ? [] : [existing.path]
    };
  }
  async loadProjects() {
    const data = await this.readJson(this.pathFor(PROJECTS_FILE), isProjectsFile);
    this.projects = data.value?.projects ?? [];
    return { failedPaths: data.ok ? [] : [data.path] };
  }
  async loadProgressPages() {
    const data = await this.readJson(this.pathFor(PROGRESS_FILE), isProgressPagesFile);
    this.progressPages = data.value?.pages ?? [];
    return { failedPaths: data.ok ? [] : [data.path] };
  }
  async loadNoteTaskIndex() {
    const data = await this.readJson(this.pathFor(NOTE_TASK_INDEX_FILE), isNoteTaskIndexFile);
    this.noteTaskIndex = data.value?.files ?? [];
    return { failedPaths: data.ok ? [] : [data.path] };
  }
  async loadWriteHistory() {
    const data = await this.readJson(this.pathFor(WRITE_HISTORY_FILE), isWriteHistoryFile);
    this.writeHistory = data.value?.records ?? [];
    return { failedPaths: data.ok ? [] : [data.path] };
  }
  async loadTasks() {
    const tasksFolder = this.pathFor(TASKS_DIR);
    const folder = this.app.vault.getAbstractFileByPath(tasksFolder);
    const folderStat = folder ? null : await this.app.vault.adapter.stat(tasksFolder);
    if (folder && !(folder instanceof import_obsidian.TFolder) || !folder && folderStat && folderStat.type !== "folder") {
      return { failedPaths: [tasksFolder] };
    }
    if (!folder && !folderStat) {
      this.tasks.clear();
      return { failedPaths: [] };
    }
    this.tasks.clear();
    const failedPaths = [];
    const monthFiles = await this.collectMonthFilePaths(tasksFolder);
    for (const childPath of monthFiles) {
      const data = await this.readJson(childPath, isTasksFile);
      const month = childPath.split("/").pop()?.replace(/\.json$/, "") ?? "";
      if (!data.ok) {
        failedPaths.push(childPath);
      }
      try {
        this.tasks.set(month, (data.value?.tasks ?? []).map(normalizeStoredTask));
      } catch (error) {
        console.error("Failed to normalize task file", childPath, error);
        new import_obsidian.Notice(`\u8BFB\u53D6\u6570\u636E\u5931\u8D25\uFF0C\u5DF2\u505C\u6B62\u81EA\u52A8\u5199\u56DE: ${childPath}`, 0);
        failedPaths.push(childPath);
        this.tasks.set(month, []);
      }
    }
    return { failedPaths };
  }
  async loadCurrentFolderData() {
    const configResult = await this.loadConfigFile();
    this.config = configResult.config;
    await this.ensureDataFolder();
    const projectResult = await this.loadProjects();
    const progressResult = await this.loadProgressPages();
    const taskResult = await this.loadTasks();
    const noteIndexResult = await this.loadNoteTaskIndex();
    const writeHistoryResult = await this.loadWriteHistory();
    return [
      ...configResult.failedPaths,
      ...projectResult.failedPaths,
      ...progressResult.failedPaths,
      ...taskResult.failedPaths,
      ...noteIndexResult.failedPaths,
      ...writeHistoryResult.failedPaths
    ].filter(
      (path, index, list) => list.indexOf(path) === index
    );
  }
  async reloadCurrentFolderData() {
    await this.refreshFromDisk({ triggerChange: false });
  }
  async ensureDataFolder() {
    const validated = await this.validateDataFolder(this.config.dataFolder);
    if (!validated.ok) {
      throw new Error(validated.message);
    }
    await this.ensureFolder(this.config.dataFolder);
    await this.ensureFolder(this.pathFor(TASKS_DIR));
  }
  pathFor(child) {
    return this.pathInFolder(this.config.dataFolder, child);
  }
  pathInFolder(folder, child) {
    return (0, import_obsidian.normalizePath)(`${sanitizeFolder(folder)}/${child}`);
  }
  async ensureFolder(path) {
    const normalized = (0, import_obsidian.normalizePath)(path);
    const existing = this.app.vault.getAbstractFileByPath(normalized);
    if (existing instanceof import_obsidian.TFolder) {
      return;
    }
    if (existing) {
      throw new Error(`${normalized} \u5DF2\u88AB\u6587\u4EF6\u5360\u7528`);
    }
    const existingStat = await this.app.vault.adapter.stat(normalized);
    if (existingStat?.type === "folder") {
      return;
    }
    if (existingStat?.type === "file") {
      throw new Error(`${normalized} \u5DF2\u88AB\u6587\u4EF6\u5360\u7528`);
    }
    try {
      await this.app.vault.createFolder(normalized);
    } catch (error) {
      const current = this.app.vault.getAbstractFileByPath(normalized);
      const currentStat = current ? null : await this.app.vault.adapter.stat(normalized);
      if ((current instanceof import_obsidian.TFolder || currentStat?.type === "folder") && isFolderAlreadyExistsError(error)) {
        return;
      }
      throw error;
    }
  }
  async readJson(path, validate, notifyOnError = true) {
    const file = this.app.vault.getAbstractFileByPath(path);
    try {
      const raw = file ? await this.app.vault.cachedRead(file) : await this.readTextFromAdapter(path);
      if (raw === null) {
        return { ok: true, value: null };
      }
      const parsed = JSON.parse(raw);
      if (validate && !validate(parsed)) {
        throw new Error("\u6570\u636E\u7ED3\u6784\u4E0D\u7B26\u5408\u5F53\u524D\u63D2\u4EF6\u683C\u5F0F");
      }
      return { ok: true, value: parsed };
    } catch (error) {
      console.error("Failed to read JSON file", path, error);
      if (notifyOnError) {
        new import_obsidian.Notice(`\u8BFB\u53D6\u6570\u636E\u5931\u8D25\uFF0C\u5DF2\u505C\u6B62\u81EA\u52A8\u5199\u56DE: ${path}`, 0);
      }
      return { ok: false, value: null, path };
    }
  }
  async writeJson(path, data) {
    const normalized = (0, import_obsidian.normalizePath)(path);
    const payload = JSON.stringify(data, null, 2);
    const file = this.app.vault.getAbstractFileByPath(normalized);
    if (!file) {
      await this.app.vault.adapter.write(normalized, payload);
      return;
    }
    await this.app.vault.modify(file, payload);
  }
  async writeText(path, payload) {
    const normalized = (0, import_obsidian.normalizePath)(path);
    const file = this.app.vault.getAbstractFileByPath(normalized);
    if (!file) {
      await this.app.vault.adapter.write(normalized, payload);
      return;
    }
    await this.app.vault.modify(file, payload);
  }
  async enqueueWrite(job) {
    const run = this.writeQueue.catch(() => void 0).then(job);
    this.writeQueue = run.catch((error) => {
      console.error("Project management data write failed", error);
    });
    return run;
  }
  async persistMonths(months) {
    const uniqueMonths = [...new Set(months)];
    await this.enqueueWrite(async () => {
      for (const month of uniqueMonths) {
        await this.flushMonth(month);
      }
    });
  }
  async flushMonth(month) {
    const path = this.pathFor(`${TASKS_DIR}/${month}.json`);
    const tasks = this.tasks.get(month) ?? [];
    if (tasks.length === 0) {
      const file = this.app.vault.getAbstractFileByPath(path);
      if (file) {
        await this.app.vault.delete(file);
      }
      return;
    }
    await this.writeJson(path, { month, tasks });
  }
  async flushAllTasks() {
    const months = /* @__PURE__ */ new Set([
      ...this.tasks.keys(),
      ...await this.collectMonthFiles(this.pathFor(TASKS_DIR))
    ]);
    for (const month of months) {
      await this.flushMonth(month);
    }
  }
  async flushAll() {
    await this.enqueueWrite(async () => {
      await this.writeJson(this.pathFor(CONFIG_FILE), this.config);
      await this.writeJson(this.pathFor(PROJECTS_FILE), { projects: this.projects });
      await this.writeJson(this.pathFor(PROGRESS_FILE), { pages: this.progressPages });
      await this.writeJson(this.pathFor(NOTE_TASK_INDEX_FILE), { files: this.noteTaskIndex });
      await this.writeJson(this.pathFor(WRITE_HISTORY_FILE), { records: this.writeHistory });
      await this.flushAllTasks();
    });
  }
  assertWritable() {
    if (this.readOnlyReason) {
      throw new Error(this.readOnlyReason);
    }
  }
  captureDataState() {
    return {
      projects: this.projects.map((project) => ({ ...project })),
      progressPages: this.progressPages.map((page) => ({ ...page, columnOrder: [...page.columnOrder] })),
      tasks: new Map([...this.tasks.entries()].map(([month, tasks]) => [month, tasks.map(cloneTask)])),
      noteTaskIndex: this.noteTaskIndex.map((entry) => ({ ...entry, taskIds: [...entry.taskIds] })),
      writeHistory: this.writeHistory.map((record) => ({ ...record, taskIds: [...record.taskIds] }))
    };
  }
  restoreDataState(state) {
    this.projects = state.projects.map((project) => ({ ...project }));
    this.progressPages = state.progressPages.map((page) => ({ ...page, columnOrder: [...page.columnOrder] }));
    this.tasks = new Map([...state.tasks.entries()].map(([month, tasks]) => [month, tasks.map(cloneTask)]));
    this.noteTaskIndex = state.noteTaskIndex.map((entry) => ({ ...entry, taskIds: [...entry.taskIds] }));
    this.writeHistory = state.writeHistory.map((record) => ({ ...record, taskIds: [...record.taskIds] }));
  }
  async inspectDataFolder(folder) {
    const normalized = (0, import_obsidian.normalizePath)(sanitizeFolder(folder));
    const abstract = this.app.vault.getAbstractFileByPath(normalized);
    const stat = abstract ? null : await this.app.vault.adapter.stat(normalized);
    if (abstract && !(abstract instanceof import_obsidian.TFolder) || !abstract && stat && stat.type !== "folder") {
      return { hasData: true, invalidPaths: [normalized] };
    }
    if (!abstract && !stat) {
      return { hasData: false, invalidPaths: [] };
    }
    const invalidPaths = [];
    let hasData = false;
    const check = async (path, validate) => {
      const current = this.app.vault.getAbstractFileByPath(path);
      const currentStat = current ? null : await this.app.vault.adapter.stat(path);
      if (current && current instanceof import_obsidian.TFolder) {
        hasData = true;
        invalidPaths.push(path);
        return;
      }
      if (!current && !currentStat) {
        return;
      }
      hasData = true;
      const result = await this.readJson(path, validate, false);
      if (!result.ok) {
        invalidPaths.push(path);
      }
    };
    await check(this.pathInFolder(folder, CONFIG_FILE), isPartialPluginConfig);
    await check(this.pathInFolder(folder, PROJECTS_FILE), isProjectsFile);
    await check(this.pathInFolder(folder, PROGRESS_FILE), isProgressPagesFile);
    await check(this.pathInFolder(folder, NOTE_TASK_INDEX_FILE), isNoteTaskIndexFile);
    await check(this.pathInFolder(folder, WRITE_HISTORY_FILE), isWriteHistoryFile);
    const tasksPath = this.pathInFolder(folder, TASKS_DIR);
    const tasksFolder = this.app.vault.getAbstractFileByPath(tasksPath);
    const tasksStat = tasksFolder ? null : await this.app.vault.adapter.stat(tasksPath);
    if (tasksFolder && !(tasksFolder instanceof import_obsidian.TFolder) || !tasksFolder && tasksStat && tasksStat.type !== "folder") {
      hasData = true;
      invalidPaths.push(tasksPath);
    } else {
      const monthFiles = await this.collectMonthFilePaths(tasksPath);
      for (const childPath of monthFiles) {
        hasData = true;
        const result = await this.readJson(childPath, isTasksFile, false);
        if (!result.ok) {
          invalidPaths.push(childPath);
        }
      }
    }
    return { hasData, invalidPaths };
  }
  async readTextFromAdapter(path) {
    const normalized = (0, import_obsidian.normalizePath)(path);
    const stat = await this.app.vault.adapter.stat(normalized);
    if (!stat) {
      return null;
    }
    if (stat.type !== "file") {
      throw new Error(`${normalized} \u4E0D\u662F\u6587\u4EF6`);
    }
    return this.app.vault.adapter.read(normalized);
  }
  async listFolderEntries(path) {
    try {
      const listed = await this.app.vault.adapter.list((0, import_obsidian.normalizePath)(path));
      return [
        ...listed.folders.map((folder) => ({ name: folder.split("/").pop() ?? folder, isFolder: true })),
        ...listed.files.map((file) => ({ name: file.split("/").pop() ?? file, isFolder: false }))
      ];
    } catch {
      return [];
    }
  }
  async collectMonthFilePaths(tasksFolder) {
    const folder = this.app.vault.getAbstractFileByPath(tasksFolder);
    if (folder instanceof import_obsidian.TFolder) {
      return folder.children.filter((child) => !(child instanceof import_obsidian.TFolder) && child.name.endsWith(".json")).map((child) => child.path);
    }
    const entries = await this.listFolderEntries(tasksFolder);
    return entries.filter((child) => !child.isFolder && child.name.endsWith(".json")).map((child) => (0, import_obsidian.normalizePath)(`${tasksFolder}/${child.name}`));
  }
  async collectMonthFiles(tasksFolder) {
    const paths = await this.collectMonthFilePaths(tasksFolder);
    return paths.map((path) => path.split("/").pop()?.replace(/\.json$/, "") ?? "").filter(Boolean);
  }
};
function normalizeStoredTask(task) {
  const kind = task.kind ?? "simple";
  const status = kind === "composite" ? "todo" : normalizeTaskStatus2(task.status);
  const recurrence = kind === "composite" ? "daily" : normalizeTaskRecurrence(task.recurrence);
  const startTime = normalizeClockTime(task.startTime, "\u5F00\u59CB\u65F6\u95F4");
  const endTime = normalizeClockTime(task.endTime, "\u7ED3\u675F\u65F6\u95F4");
  if (startTime && !endTime || !startTime && endTime) {
    throw new Error("\u5F00\u59CB\u65F6\u95F4\u548C\u7ED3\u675F\u65F6\u95F4\u5FC5\u987B\u540C\u65F6\u586B\u5199");
  }
  const start = parseTimeToMinutes(startTime);
  const end = parseTimeToMinutes(endTime);
  if (start !== null && end !== null && start >= end) {
    throw new Error("\u7ED3\u675F\u65F6\u95F4\u5FC5\u987B\u665A\u4E8E\u5F00\u59CB\u65F6\u95F4");
  }
  const subtasks = [];
  const occurrenceStates = (task.occurrenceStates ?? []).map(
    (item) => buildNormalizedOccurrenceState(item.date, kind, subtasks, item.completedSubtaskIds ?? subtasks.map((subtask) => subtask.id), item.completedAt ?? null)
  );
  return {
    ...task,
    kind,
    status,
    priority: kind === "composite" ? void 0 : normalizeTaskPriority2(task.priority),
    tags: [],
    recurrence,
    recurrenceCount: kind === "composite" ? SINGLE_TASK_RECURRENCE_COUNT : normalizePositiveInteger(task.recurrenceCount),
    recurrenceUntil: kind === "composite" ? null : normalizeDateOrUndefined(task.recurrenceUntil),
    consumeRequiresCompletion: kind === "composite" ? false : Boolean(task.consumeRequiresCompletion),
    startTime,
    endTime,
    subtasks,
    occurrenceStates,
    occurrenceOverrides: normalizeOccurrenceOverrides(task.occurrenceOverrides),
    viewState: mergeViewState2(void 0, task.viewState, status),
    sourceLinks: normalizeSourceLinks(task.sourceLinks),
    notes: normalizeTaskNotes(task.notes),
    mindmapComments: normalizeMindmapComments(task.mindmapComments, task.id),
    revision: task.revision ?? 1
  };
}
function isPartialPluginConfig(value) {
  return isRecord2(value);
}
function isProjectsFile(value) {
  return isRecord2(value) && Array.isArray(value.projects) && value.projects.every(isRecord2);
}
function isProgressPagesFile(value) {
  return isRecord2(value) && Array.isArray(value.pages) && value.pages.every(isRecord2);
}
function isNoteTaskIndexFile(value) {
  return isRecord2(value) && Array.isArray(value.files) && value.files.every(isRecord2);
}
function isWriteHistoryFile(value) {
  return isRecord2(value) && Array.isArray(value.records) && value.records.every(isRecord2);
}
function isTasksFile(value) {
  return isRecord2(value) && typeof value.month === "string" && Array.isArray(value.tasks) && value.tasks.every(isStoredTaskRecord);
}
function isRecord2(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function isStoredTaskRecord(value) {
  if (!isRecord2(value)) {
    return false;
  }
  const subtasks = value.subtasks;
  const occurrenceStates = value.occurrenceStates;
  return typeof value.id === "string" && typeof value.title === "string" && typeof value.date === "string" && typeof value.recurrence === "string" && Array.isArray(value.occurrenceDates) && value.occurrenceDates.every((date) => typeof date === "string") && (subtasks === void 0 || Array.isArray(subtasks) && subtasks.every(isTaskSubtaskRecord2)) && (occurrenceStates === void 0 || Array.isArray(occurrenceStates) && occurrenceStates.every(isOccurrenceStateRecord2));
}
function isTaskSubtaskRecord2(value) {
  return isRecord2(value) && typeof value.id === "string" && typeof value.title === "string";
}
function isOccurrenceStateRecord2(value) {
  return isRecord2(value) && typeof value.date === "string";
}
function createEmptyTaskImportPreview() {
  return {
    sourceFormat: "markdown-planned",
    tasks: [],
    issues: [],
    summary: {
      total: 0,
      completed: 0,
      composite: 0,
      createCount: 0,
      overwriteCount: 0,
      completeTodayCount: 0,
      completeSeriesCount: 0,
      newProjectNames: []
    }
  };
}
function applyMarkdownReferencePreview(viewState, parentTitle) {
  if (!parentTitle) {
    return viewState;
  }
  return {
    ...viewState ?? {},
    mindmap: {
      ...viewState?.mindmap ?? {},
      parentTaskId: null,
      childOrder: viewState?.mindmap?.childOrder ?? Date.now(),
      expanded: viewState?.mindmap?.expanded ?? true
    }
  };
}
function cloneTask(task) {
  return {
    ...task,
    subtasks: task.subtasks.map((item) => ({ ...item })),
    occurrenceDates: [...task.occurrenceDates],
    occurrenceStates: task.occurrenceStates.map((item) => ({
      ...item,
      completedSubtaskIds: [...item.completedSubtaskIds ?? []]
    })),
    occurrenceOverrides: task.occurrenceOverrides.map((item) => ({ ...item })),
    tags: [...task.tags],
    viewState: cloneViewState2(task.viewState),
    sourceLinks: task.sourceLinks.map((item) => ({ ...item })),
    notes: task.notes.map((item) => ({ ...item })),
    mindmapComments: task.mindmapComments.map((item) => ({ ...item }))
  };
}
function expandTask(task, referenceDate = toDateKey(now())) {
  return getEffectiveOccurrenceDates(task, referenceDate).flatMap((date, index) => {
    const override = getOccurrenceOverride(task, date);
    if (override?.skipped) {
      return [];
    }
    const state = getOccurrenceState(task, date);
    const progress = getOccurrenceProgress(task, date);
    return [{
      id: buildOccurrenceKey(task.id, date),
      taskId: task.id,
      parentTaskId: task.viewState.mindmap.parentTaskId ?? null,
      occurrenceDate: date,
      occurrenceNumber: index + 1,
      kind: task.kind,
      title: override?.title ?? task.title,
      description: resolveOccurrenceDescription(task, override),
      projectId: task.projectId,
      status: task.status,
      priority: task.priority,
      tags: [...task.tags],
      date,
      startTime: resolveOccurrenceTimeField(task.startTime, override, "startTime"),
      endTime: resolveOccurrenceTimeField(task.endTime, override, "endTime"),
      recurrence: task.recurrence,
      recurrenceCount: task.recurrenceCount ?? null,
      recurrenceUntil: task.recurrenceUntil ?? null,
      consumeRequiresCompletion: task.consumeRequiresCompletion,
      subtasks: task.subtasks.map((item) => ({ ...item })),
      sourceLinks: task.sourceLinks.map((item) => ({ ...item })),
      notes: task.notes.map((item) => ({ ...item })),
      completedSubtaskIds: [...progress.completedSubtaskIds],
      progress: progress.progress,
      totalSteps: progress.totalSteps,
      completedSteps: progress.completedSteps,
      completed: progress.completed,
      completedAt: state?.completedAt ?? null,
      createdAt: task.createdAt,
      updatedAt: task.updatedAt,
      revision: task.revision
    }];
  });
}
function buildOccurrenceDates(input) {
  const recurrence = normalizeTaskRecurrence(input.recurrence);
  const countLimit = Math.min(input.recurrenceCount ?? MAX_GENERATED_OCCURRENCES, MAX_GENERATED_OCCURRENCES);
  const until = input.recurrenceUntil ?? null;
  const dates = [];
  let cursor = parseDateKey(input.date);
  const anchorDay = cursor.getDate();
  let createdCount = 0;
  while (true) {
    const dateKey = toDateKey(cursor);
    if (until && compareDateKeys(dateKey, until) > 0) {
      break;
    }
    if (createdCount >= countLimit) {
      break;
    }
    dates.push(dateKey);
    createdCount += 1;
    cursor = advanceRecurrenceDate(cursor, recurrence, anchorDay);
  }
  if (dates.length === 0) {
    throw new Error("\u672A\u751F\u6210\u4EFB\u4F55\u4EFB\u52A1\uFF0C\u8BF7\u68C0\u67E5\u91CD\u590D\u7ED3\u675F\u65E5\u671F");
  }
  return dates;
}
function resolveOccurrenceStates(params) {
  const { input, original, subtasks, occurrenceDates, timestamp, completedPatch } = params;
  if (input.completedOccurrenceDates?.length) {
    const completedDates = [...new Set(input.completedOccurrenceDates)].sort(compareDateKeys);
    const invalidDates = completedDates.filter((date) => !occurrenceDates.includes(date));
    if (invalidDates.length > 0) {
      throw new Error(`\u5B8C\u6210\u65E5\u671F\u4E0D\u5728\u4EFB\u52A1\u53D1\u751F\u65E5\u671F\u5185\uFF1A${invalidDates.join("\u3001")}`);
    }
    return completedDates.map(
      (date) => buildNormalizedOccurrenceState(date, input.kind ?? "simple", subtasks, subtasks.map((item) => item.id), timestamp)
    );
  }
  if (completedPatch === true || original === void 0 && input.completed) {
    return occurrenceDates.map((date) => buildNormalizedOccurrenceState(date, input.kind ?? "simple", subtasks, subtasks.map((item) => item.id), timestamp));
  }
  if (completedPatch === false) {
    return [];
  }
  return (original?.occurrenceStates ?? []).map(
    (existing) => buildNormalizedOccurrenceState(
      existing.date,
      input.kind ?? "simple",
      subtasks,
      existing.completedSubtaskIds ?? (original ? getAllSubtaskIds(original) : []),
      existing.completedAt ?? null
    )
  );
}
function normalizeSubtaskInputs(subtasks, kind) {
  return [];
}
function resolveTaskSubtasks(inputSubtasks, kind, originalSubtasks) {
  return [];
}
function getOccurrenceState(task, date) {
  return task?.occurrenceStates.find((item) => item.date === date);
}
function getOccurrenceOverride(task, date) {
  return task?.occurrenceOverrides.find((item) => item.date === date);
}
function resolveOccurrenceDescription(task, override) {
  if (override && isOverrideFieldSet(override, "description")) {
    return override.description ?? void 0;
  }
  return task.description;
}
function resolveOccurrenceTimeField(baseValue, override, key) {
  if (override && isOverrideFieldSet(override, key)) {
    return override[key] ?? void 0;
  }
  return baseValue;
}
function getAllSubtaskIds(task) {
  if (task.kind === "composite") {
    return task.subtasks.map((item) => item.id);
  }
  return [];
}
function assertCompositeDefinitionValid(task) {
  return;
}
function assertChildTaskWithinComposite(child, parent) {
  if (child.kind === "composite") {
    throw new Error(`\u5B50\u4EFB\u52A1\u300C${child.title}\u300D\u4E0D\u80FD\u662F\u7EC4\u5408\u4EFB\u52A1`);
  }
}
function buildNormalizedOccurrenceState(date, kind, subtasks, completedSubtaskIds, completedAt) {
  if (kind === "simple") {
    return {
      date,
      completedAt: completedAt ?? toIsoLocal(now())
    };
  }
  if (subtasks.length === 0) {
    return {
      date,
      completedSubtaskIds: [],
      completedAt
    };
  }
  const allowedIds = new Set(subtasks.map((item) => item.id));
  const uniqueIds = [...new Set(completedSubtaskIds)].filter((id) => allowedIds.has(id));
  const isComplete = uniqueIds.length === subtasks.length;
  return {
    date,
    completedSubtaskIds: uniqueIds,
    completedAt: isComplete ? completedAt ?? toIsoLocal(now()) : null
  };
}
function upsertOccurrenceState(task, date, patch) {
  const nextState = buildNormalizedOccurrenceState(date, task.kind, task.subtasks, patch.completedSubtaskIds, patch.completedAt);
  const existing = getOccurrenceState(task, date);
  if (existing) {
    return task.occurrenceStates.map(
      (item) => item.date === date ? nextState : {
        ...item,
        completedSubtaskIds: [...item.completedSubtaskIds ?? []]
      }
    );
  }
  return [...task.occurrenceStates.map((item) => ({ ...item, completedSubtaskIds: [...item.completedSubtaskIds ?? []] })), nextState];
}
function getOccurrenceProgress(task, date) {
  if (task.kind === "simple") {
    const completed = Boolean(getOccurrenceState(task, date));
    return {
      completed,
      progress: completed ? 1 : 0,
      totalSteps: 1,
      completedSteps: completed ? 1 : 0,
      completedSubtaskIds: []
    };
  }
  if (task.subtasks.length === 0) {
    const state = getOccurrenceState(task, date);
    return {
      completed: Boolean(state?.completedAt),
      progress: state?.completedAt ? 1 : 0,
      totalSteps: 0,
      completedSteps: 0,
      completedSubtaskIds: []
    };
  }
  const totalSteps = Math.max(task.subtasks.length, 1);
  const allowedIds = new Set(task.subtasks.map((item) => item.id));
  const completedSubtaskIds = [...new Set(getOccurrenceState(task, date)?.completedSubtaskIds ?? [])].filter((id) => allowedIds.has(id));
  const completedSteps = completedSubtaskIds.length;
  return {
    completed: completedSteps === totalSteps,
    progress: completedSteps / totalSteps,
    totalSteps,
    completedSteps,
    completedSubtaskIds
  };
}
function buildOccurrenceKey(taskId, date) {
  return `${taskId}::${date}`;
}
function occurrenceKeysForTask(task) {
  return new Set(getEffectiveOccurrenceDates(task, toDateKey(now())).map((date) => buildOccurrenceKey(task.id, date)));
}
function assertMutableOccurrenceDate(date) {
  if (compareDateKeys(date, toDateKey(now())) < 0) {
    throw new Error("\u4E0D\u80FD\u4FEE\u6539\u8FC7\u53BB\u65E5\u671F\u7684\u4EFB\u52A1\u8BB0\u5F55");
  }
}
function isTaskFullyCompleted2(task) {
  if (isCompletionGatedTask(task)) {
    return getTaskExecutionProgress(task).completedSeries;
  }
  return task.occurrenceDates.length > 0 && task.occurrenceDates.every((date) => getOccurrenceProgress(task, date).completed);
}
function normalizePositiveInteger(value) {
  if (value === null || value === void 0 || value === 0) {
    return null;
  }
  if (!Number.isFinite(value) || value < 0) {
    throw new Error("\u91CD\u590D\u6B21\u6570\u5FC5\u987B\u4E3A\u6B63\u6574\u6570");
  }
  return Math.floor(value);
}
function normalizeDateOrUndefined(value) {
  if (!value) {
    return null;
  }
  const trimmed = value.trim();
  if (!trimmed) {
    return null;
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    throw new Error("\u91CD\u590D\u7ED3\u675F\u65E5\u671F\u683C\u5F0F\u9519\u8BEF");
  }
  return trimmed;
}
function normalizeClockTime(value, label) {
  const trimmed = value?.trim() ?? "";
  if (!trimmed) {
    return void 0;
  }
  if (parseTimeToMinutes(trimmed) === null) {
    throw new Error(`${label}\u5FC5\u987B\u4F7F\u7528 HH:mm \u683C\u5F0F\uFF0C\u8303\u56F4 00:00-23:59`);
  }
  return trimmed;
}
function normalizeTaskStatus2(value) {
  return value === "doing" || value === "blocked" || value === "done" ? value : "todo";
}
function normalizeTaskPriority2(value) {
  if (value === "low" || value === "medium" || value === "high" || value === "urgent") {
    return value;
  }
  return void 0;
}
function normalizeOccurrenceDates(dates) {
  if (!dates) {
    return void 0;
  }
  return [...new Set(dates.map((date) => date.trim()).filter((date) => /^\d{4}-\d{2}-\d{2}$/.test(date)))].sort(compareDateKeys);
}
function isOverrideFieldSet(override, key) {
  return Object.prototype.hasOwnProperty.call(override, key);
}
function normalizeOccurrenceOverrideTimeValue(value) {
  const trimmed = value?.trim() ?? "";
  return trimmed ? trimmed : null;
}
function isMeaningfulOccurrenceOverride(override) {
  return override.title !== void 0 || isOverrideFieldSet(override, "description") || isOverrideFieldSet(override, "startTime") || isOverrideFieldSet(override, "endTime") || override.skipped === true || override.reason !== void 0;
}
function normalizeOccurrenceOverrides(overrides) {
  return (overrides ?? []).filter((override) => /^\d{4}-\d{2}-\d{2}$/.test(override.date)).map((override) => {
    const normalized = {
      date: override.date
    };
    const title = override.title?.trim();
    if (title) {
      normalized.title = title;
    }
    if (isOverrideFieldSet(override, "description")) {
      normalized.description = override.description?.trim() || null;
    }
    if (isOverrideFieldSet(override, "startTime")) {
      normalized.startTime = normalizeOccurrenceOverrideTimeValue(override.startTime);
    }
    if (isOverrideFieldSet(override, "endTime")) {
      normalized.endTime = normalizeOccurrenceOverrideTimeValue(override.endTime);
    }
    if (normalized.startTime !== void 0 || normalized.endTime !== void 0) {
      const start = normalized.startTime ?? null;
      const end = normalized.endTime ?? null;
      if (start === null !== (end === null)) {
        throw new Error("\u5355\u6B21\u5B9E\u4F8B\u7684\u5F00\u59CB\u65F6\u95F4\u548C\u7ED3\u675F\u65F6\u95F4\u5FC5\u987B\u540C\u65F6\u4FEE\u6539");
      }
      if (start !== null && end !== null) {
        const startMinutes = parseTimeToMinutes(start);
        const endMinutes = parseTimeToMinutes(end);
        if (startMinutes === null || endMinutes === null || startMinutes >= endMinutes) {
          throw new Error("\u5355\u6B21\u5B9E\u4F8B\u7ED3\u675F\u65F6\u95F4\u5FC5\u987B\u665A\u4E8E\u5F00\u59CB\u65F6\u95F4");
        }
      }
    }
    if (override.skipped) {
      normalized.skipped = true;
    }
    const reason = override.reason?.trim();
    if (reason) {
      normalized.reason = reason;
    }
    return isMeaningfulOccurrenceOverride(normalized) ? normalized : null;
  }).filter((override) => Boolean(override));
}
function normalizeSourceLinks(sourceLinks) {
  return (sourceLinks ?? []).map((source) => ({
    ...source,
    id: source.id || crypto.randomUUID(),
    syncMode: source.syncMode ?? "import-only"
  }));
}
function normalizeTaskNotes(notes) {
  return (notes ?? []).map((note) => ({
    ...note,
    id: note.id || crypto.randomUUID()
  }));
}
function normalizeMindmapComments(comments, taskId) {
  return (comments ?? []).map((comment, index) => {
    const timestamp = comment.createdAt || toIsoLocal(now());
    return {
      id: comment.id || crypto.randomUUID(),
      taskId: comment.taskId || taskId || "",
      parentCommentId: comment.parentCommentId ?? null,
      content: comment.content.trim(),
      childOrder: comment.childOrder ?? index,
      x: Number.isFinite(comment.x) ? comment.x : void 0,
      y: Number.isFinite(comment.y) ? comment.y : void 0,
      createdAt: timestamp,
      updatedAt: comment.updatedAt || timestamp
    };
  }).filter((comment) => comment.content.length > 0);
}
function assertValidCommentParent(comments, commentId, parentCommentId) {
  if (!parentCommentId) {
    return;
  }
  if (parentCommentId === commentId) {
    throw new Error("\u8BC4\u8BED\u4E0D\u80FD\u6307\u5411\u81EA\u5DF1");
  }
  const descendants = collectCommentDescendants(comments, commentId);
  if (descendants.has(parentCommentId)) {
    throw new Error("\u4E0D\u80FD\u628A\u8BC4\u8BED\u6302\u5230\u81EA\u5DF1\u7684\u5B50\u8BC4\u8BED\u4E0B\u9762");
  }
}
function collectCommentDescendants(comments, rootId) {
  const descendants = /* @__PURE__ */ new Set();
  const queue = [rootId];
  while (queue.length > 0) {
    const current = queue.shift();
    comments.forEach((comment) => {
      if (comment.parentCommentId === current && !descendants.has(comment.id)) {
        descendants.add(comment.id);
        queue.push(comment.id);
      }
    });
  }
  return descendants;
}
function assertValidTaskMindmapParent(task, tasks) {
  const parentTaskId = task.viewState.mindmap.parentTaskId ?? null;
  if (!parentTaskId) {
    return;
  }
  if (parentTaskId === task.id) {
    throw new Error("\u4EFB\u52A1\u4E0D\u80FD\u6307\u5411\u81EA\u5DF1");
  }
  const parent = tasks.find((item) => item.id === parentTaskId);
  if (!parent) {
    throw new Error("\u7236\u7EA7\u4EFB\u52A1\u4E0D\u5B58\u5728");
  }
  if (parent.kind !== "composite") {
    throw new Error("\u5B50\u4EFB\u52A1\u53EA\u80FD\u6302\u5165\u7EC4\u5408\u4EFB\u52A1");
  }
  if (task.kind === "composite") {
    throw new Error("\u5B50\u4EFB\u52A1\u4E0D\u80FD\u662F\u7EC4\u5408\u4EFB\u52A1");
  }
  const descendants = collectTaskDescendants(tasks, task.id);
  if (descendants.has(parentTaskId)) {
    throw new Error("\u4E0D\u80FD\u628A\u4EFB\u52A1\u6302\u5230\u81EA\u5DF1\u7684\u5B50\u4EFB\u52A1\u4E0B\u9762");
  }
}
function collectTaskDescendants(tasks, rootId) {
  const descendants = /* @__PURE__ */ new Set();
  const queue = [rootId];
  while (queue.length > 0) {
    const current = queue.shift();
    tasks.forEach((task) => {
      if ((task.viewState.mindmap.parentTaskId ?? null) === current && !descendants.has(task.id)) {
        descendants.add(task.id);
        queue.push(task.id);
      }
    });
  }
  return descendants;
}
function shareCompositeSchedulingContainer(leftTaskId, rightTaskId, taskById) {
  if (leftTaskId === rightTaskId) {
    return false;
  }
  const leftContainerId = findCompositeSchedulingContainerId(leftTaskId, taskById);
  const rightContainerId = findCompositeSchedulingContainerId(rightTaskId, taskById);
  return Boolean(leftContainerId && rightContainerId && leftContainerId === rightContainerId);
}
function findCompositeSchedulingContainerId(taskId, taskById) {
  let current = taskById.get(taskId);
  const visited = /* @__PURE__ */ new Set();
  while (current) {
    if (current.kind === "composite") {
      return current.id;
    }
    const parentId = current.viewState.mindmap.parentTaskId ?? null;
    if (!parentId) {
      return null;
    }
    if (visited.has(parentId)) {
      return null;
    }
    visited.add(parentId);
    current = taskById.get(parentId);
  }
  return null;
}
function mergeViewState2(current, patch, status) {
  const base = current ?? defaultTaskViewState2(status);
  return {
    board: {
      columnId: patch?.board?.columnId ?? base.board.columnId ?? status,
      order: patch?.board?.order ?? base.board.order ?? 0
    },
    gantt: {
      rowOrder: patch?.gantt?.rowOrder ?? base.gantt.rowOrder ?? 0,
      dependencyIds: [...patch?.gantt?.dependencyIds ?? base.gantt.dependencyIds ?? []],
      locked: patch?.gantt?.locked ?? base.gantt.locked ?? false,
      milestone: patch?.gantt?.milestone ?? base.gantt.milestone ?? false
    },
    mindmap: {
      parentTaskId: patch?.mindmap?.parentTaskId === void 0 ? base.mindmap.parentTaskId ?? null : patch.mindmap.parentTaskId,
      childOrder: patch?.mindmap?.childOrder ?? base.mindmap.childOrder ?? 0,
      expanded: patch?.mindmap?.expanded ?? base.mindmap.expanded ?? true,
      x: patch?.mindmap?.x ?? base.mindmap.x,
      y: patch?.mindmap?.y ?? base.mindmap.y
    }
  };
}
function defaultTaskViewState2(status) {
  return {
    board: {
      columnId: status,
      order: 0
    },
    gantt: {
      rowOrder: 0,
      dependencyIds: [],
      locked: false,
      milestone: false
    },
    mindmap: {
      parentTaskId: null,
      childOrder: 0,
      expanded: true
    }
  };
}
function cloneViewState2(viewState) {
  return {
    board: { ...viewState.board },
    gantt: {
      ...viewState.gantt,
      dependencyIds: [...viewState.gantt.dependencyIds]
    },
    mindmap: { ...viewState.mindmap }
  };
}
function sanitizeFolder(value) {
  return value.trim().replace(/^\/+/, "").replace(/\/+$/, "");
}
function isFolderAlreadyExistsError(error) {
  const message = error instanceof Error ? error.message.toLowerCase() : String(error).toLowerCase();
  return message.includes("folder already exists") || message.includes("already exists");
}
function toMonthKeyFromTask(task) {
  return task.date.slice(0, 7);
}
function monthsForTasks(tasks) {
  return tasks.map((task) => toMonthKeyFromTask(task));
}
function compareSeriesTasks(a, b) {
  if (a.date !== b.date) {
    return a.date.localeCompare(b.date);
  }
  const startA = parseTimeToMinutes(a.startTime);
  const startB = parseTimeToMinutes(b.startTime);
  if (startA === null && startB === null) {
    return a.title.localeCompare(b.title);
  }
  if (startA === null) {
    return 1;
  }
  if (startB === null) {
    return -1;
  }
  return startA - startB || a.title.localeCompare(b.title);
}
function compareOccurrences(a, b) {
  if (a.date !== b.date) {
    return a.date.localeCompare(b.date);
  }
  if (!!a.completed !== !!b.completed) {
    return a.completed ? 1 : -1;
  }
  const startA = parseTimeToMinutes(a.startTime);
  const startB = parseTimeToMinutes(b.startTime);
  if (startA === null && startB === null) {
    return a.occurrenceNumber - b.occurrenceNumber || a.title.localeCompare(b.title);
  }
  if (startA === null) {
    return 1;
  }
  if (startB === null) {
    return -1;
  }
  return startA - startB || a.title.localeCompare(b.title);
}
function replaceOccurrenceOverride(task, date, override) {
  const existing = task.occurrenceOverrides.filter((item) => item.date !== date);
  const normalized = override ? normalizeOccurrenceOverrides([override])[0] : void 0;
  return normalized ? [...existing, normalized].sort((a, b) => a.date.localeCompare(b.date)) : existing;
}
function upsertOccurrenceOverride(task, override) {
  return replaceOccurrenceOverride(task, override.date, override);
}
function buildOccurrenceDetailsOverride(task, date, values) {
  const override = { date };
  if (values.title !== task.title) {
    override.title = values.title;
  }
  const baseDescription = task.description?.trim() || "";
  if (values.description !== baseDescription) {
    override.description = values.description || null;
  }
  const baseStart = task.startTime ?? "";
  const baseEnd = task.endTime ?? "";
  const nextStart = values.startTime ?? "";
  const nextEnd = values.endTime ?? "";
  if (nextStart !== baseStart || nextEnd !== baseEnd) {
    override.startTime = nextStart || null;
    override.endTime = nextEnd || null;
  }
  return isMeaningfulOccurrenceOverride(override) ? override : null;
}
function snapMinutes(value, slot) {
  return Math.ceil(value / slot) * slot;
}
function applyOccurrenceWindow(task, date, startTime, endTime) {
  if (task.occurrenceDates.length === 1 && task.date === date) {
    task.startTime = startTime;
    task.endTime = endTime;
    return;
  }
  task.occurrenceOverrides = upsertOccurrenceOverride(task, {
    ...getOccurrenceOverride(task, date) ?? { date },
    date,
    startTime,
    endTime
  });
}
function buildOccupiedOccurrenceMap(occurrences) {
  const occupied = /* @__PURE__ */ new Map();
  occurrences.forEach((occurrence) => {
    const start = parseTimeToMinutes(occurrence.startTime);
    const end = parseTimeToMinutes(occurrence.endTime);
    if (start === null || end === null) {
      return;
    }
    const dateOccupied = occupied.get(occurrence.date) ?? [];
    dateOccupied.push({ taskId: occurrence.taskId, start, end });
    occupied.set(occurrence.date, sortOccupiedMinutes(dateOccupied));
  });
  return occupied;
}
function sortOccupiedMinutes(intervals) {
  return intervals.slice().sort((left, right) => left.start - right.start || left.end - right.end);
}
function hasTimeOverlap(intervals, start, end) {
  return intervals.some((interval) => start < interval.end && end > interval.start);
}
function syncSeriesCompletionWithStatusTransition(task, previousStatus) {
  if (task.kind !== "simple") {
    return;
  }
  const stamp = toIsoLocal(now());
  const today = toDateKey(now());
  if (previousStatus !== "done" && task.status === "done") {
    if (isPermanentCount(task.recurrenceCount)) {
      const completedDates = task.occurrenceStates.filter((item) => Boolean(item.completedAt)).map((item) => item.date);
      const datesToEnsure = completedDates.length > 0 ? completedDates : [today];
      datesToEnsure.forEach((date) => {
        appendOccurrenceDate(task, date);
        task.occurrenceStates = upsertOccurrenceState(task, date, {
          completedSubtaskIds: [],
          completedAt: getOccurrenceState(task, date)?.completedAt ?? stamp
        });
      });
      task.recurrenceCount = Math.max(1, task.occurrenceStates.length);
      task.recurrenceUntil = null;
      return;
    }
    const targetCount = Math.max(1, task.recurrenceCount ?? task.occurrenceDates.length);
    const datesToComplete = task.occurrenceDates.slice(0, targetCount);
    if (datesToComplete.length === 0) {
      datesToComplete.push(task.date || today);
    }
    datesToComplete.forEach((date) => {
      appendOccurrenceDate(task, date);
      task.occurrenceStates = upsertOccurrenceState(task, date, {
        completedSubtaskIds: [],
        completedAt: getOccurrenceState(task, date)?.completedAt ?? stamp
      });
    });
    return;
  }
  if (previousStatus === "done" && task.status !== "done") {
    if (isSingleOccurrenceSeries(task)) {
      task.occurrenceStates = [];
      return;
    }
    const targetCount = Math.max(1, task.recurrenceCount ?? task.occurrenceDates.length);
    if (!isPermanentCount(task.recurrenceCount) && task.occurrenceStates.length >= targetCount && task.occurrenceStates.length > 0) {
      const sorted = [...task.occurrenceStates].sort((a, b) => compareDateKeys(a.date, b.date));
      const todayIdx = sorted.findIndex((item) => item.date === today);
      if (todayIdx >= 0) {
        sorted.splice(todayIdx, 1);
      } else {
        sorted.pop();
      }
      task.occurrenceStates = sorted;
    }
  }
}
function findAvailableTaskWindow(intervals, preferredStart, duration, timeSlotMinutes = 15) {
  const sorted = sortOccupiedMinutes(intervals);
  const safeDuration = Math.max(1, Math.min(duration, 12 * 60));
  const slot = Math.max(1, Math.min(60, timeSlotMinutes || 15));
  const maxStart = 24 * 60 - safeDuration;
  const clampedStart = Math.min(Math.max(preferredStart, 0), Math.max(0, maxStart));
  const tryWindowSearch = (step, dur) => {
    const limit = 24 * 60 - dur;
    const alignedPreferred = step > 1 ? Math.ceil(clampedStart / step) * step : clampedStart;
    for (let minute = alignedPreferred; minute <= limit; minute += step) {
      if (!hasTimeOverlap(sorted, minute, minute + dur)) {
        return minute;
      }
    }
    const alignedZero = 0;
    for (let minute = alignedZero; minute < Math.min(alignedPreferred, limit + 1); minute += step) {
      if (!hasTimeOverlap(sorted, minute, minute + dur)) {
        return minute;
      }
    }
    return null;
  };
  const fullSlotAttempt = (slot > 1 ? tryWindowSearch(slot, safeDuration) : null) ?? tryWindowSearch(1, safeDuration);
  if (fullSlotAttempt !== null) {
    return {
      start: fullSlotAttempt,
      end: fullSlotAttempt + safeDuration,
      startTime: formatMinutesToTime(fullSlotAttempt),
      endTime: formatMinutesToTime(fullSlotAttempt + safeDuration)
    };
  }
  return findAvailableOneMinuteWindow(sorted, preferredStart);
}
function findAvailableOneMinuteWindow(intervals, preferredStart) {
  const sorted = sortOccupiedMinutes(intervals);
  const normalizedPreferred = Math.min(Math.max(preferredStart, 0), 24 * 60 - 2);
  const attempt = findFreeMinuteFrom(sorted, normalizedPreferred) ?? findFreeMinuteFrom(sorted, 0, normalizedPreferred);
  if (attempt === null) {
    throw new Error("\u5F53\u5929\u5DF2\u65E0\u53EF\u7528\u65F6\u95F4\u53EF\u81EA\u52A8\u8C03\u6574");
  }
  return {
    start: attempt,
    end: attempt + 1,
    startTime: formatMinutesToTime(attempt),
    endTime: formatMinutesToTime(attempt + 1)
  };
}
function findFreeMinuteFrom(intervals, startAt, endExclusive = 24 * 60 - 1) {
  for (let minute = startAt; minute < endExclusive; minute += 1) {
    if (!hasTimeOverlap(intervals, minute, minute + 1)) {
      return minute;
    }
  }
  return null;
}
function resolveTaskImportAction(matched, completionMode, completed) {
  if (!matched) {
    return "create";
  }
  if (completed && completionMode === "series") {
    return "complete-series";
  }
  if (completed && completionMode === "today") {
    return "complete-today";
  }
  return "overwrite";
}
function normalizeImportIdentity2(value) {
  return value.trim().replace(/\s+/g, " ").toLocaleLowerCase("zh-Hans-CN");
}
function hashText(text) {
  let hash = 5381;
  for (let index = 0; index < text.length; index += 1) {
    hash = hash * 33 ^ text.charCodeAt(index);
  }
  return (hash >>> 0).toString(36);
}
function randomColor() {
  const palette = ["#3d8bfd", "#0f9d58", "#ff8c42", "#d64550", "#8a5cf6", "#188fa7"];
  return palette[Math.floor(Math.random() * palette.length)];
}

// src/settings.ts
var import_obsidian2 = require("obsidian");

// src/utils/clipboard.ts
async function copyTextToClipboard(text) {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text);
    return;
  }
  const textarea = document.createElement("textarea");
  textarea.value = text;
  textarea.setAttribute("readonly", "true");
  textarea.style.position = "fixed";
  textarea.style.opacity = "0";
  document.body.appendChild(textarea);
  textarea.select();
  const copied = document.execCommand("copy");
  document.body.removeChild(textarea);
  if (!copied) {
    throw new Error("\u590D\u5236\u5931\u8D25\uFF0C\u8BF7\u68C0\u67E5\u7CFB\u7EDF\u526A\u8D34\u677F\u6743\u9650");
  }
}

// src/settings.ts
var ProjectManagementSettingTab = class extends import_obsidian2.PluginSettingTab {
  constructor(app, plugin) {
    super(app, plugin);
    this.plugin = plugin;
  }
  display() {
    const { containerEl } = this;
    containerEl.empty();
    containerEl.addClass("pm-settings-container");
    this.plugin.settings = this.plugin.store.getConfig();
    applyPmThemeMode(containerEl, this.plugin.settings);
    const hero = containerEl.createDiv({ cls: "pm-settings-hero" });
    hero.createEl("h2", { text: "\u9879\u76EE\u4E0E\u4EFB\u52A1\u7BA1\u7406 \xB7 \u504F\u597D\u8BBE\u7F6E" });
    hero.createDiv({
      cls: "pm-muted",
      text: "\u4FEE\u6539\u540E\u5B9E\u65F6\u540C\u6B65\u81F3\u56DB\u6CF3\u9053\u603B\u89C8\u3001\u9879\u76EE\u770B\u677F\u3001\u53CC\u4FA7\u8FB9\u680F\u4E0E\u684C\u9762\u65F6\u95F4\u7EBF\u5C0F\u7EC4\u4EF6\u3002"
    });
    const viewGroup = this.createSection(containerEl, "\u89C6\u56FE\u4E0E\u663E\u793A", "\u81EA\u5B9A\u4E49\u89C6\u89C9\u4E3B\u9898\u3001\u5355\u5B50\u4EFB\u52A1\u5BB9\u5668\u62CD\u5E73\u663E\u793A\u3001\u5404\u9762\u677F\u6807\u9898\u53CA\u5DF2\u5B8C\u6210\u4EFB\u52A1\u53EF\u89C1\u6027\u3002");
    new import_obsidian2.Setting(viewGroup).setName("\u754C\u9762\u89C6\u89C9\u4E3B\u9898").setDesc("\u9ED8\u8BA4\u5B8C\u5168\u8DDF\u968F Obsidian \u5168\u5C40\u4EAE/\u6697\u5916\u89C2\u3001\u7B2C\u4E09\u65B9\u793E\u533A\u4E3B\u9898\u5E95\u8272\u53CA\u201C\u5916\u89C2 \u2192 \u4E3B\u9898\u8272\u201D\u5F3A\u8C03\u8272\u5B9E\u65F6\u8054\u52A8\uFF1B\u4E5F\u53EF\u5355\u72EC\u6307\u5B9A\u6D45\u8272\u6216\u6DF1\u8272\u9762\u677F\u3002").addDropdown(
      (dropdown) => dropdown.addOption("obsidian", "\u8DDF\u968F Obsidian \u5168\u5C40\u4E3B\u9898\u4E0E\u4E3B\u9898\u8272\uFF08\u63A8\u8350\uFF09").addOption("light", "\u6D45\u8272\u9762\u677F\uFF08\u5F3A\u8C03\u8272\u8DDF\u968F\u5168\u5C40\u4E3B\u9898\u8272\uFF09").addOption("dark", "\u6DF1\u8272\u9762\u677F\uFF08\u5F3A\u8C03\u8272\u8DDF\u968F\u5168\u5C40\u4E3B\u9898\u8272\uFF09").setValue(this.plugin.settings.uiThemeMode ?? "obsidian").onChange(async (value) => {
        await this.plugin.updateSettings({ uiThemeMode: value });
        this.display();
      })
    );
    new import_obsidian2.Setting(viewGroup).setName("\u9636\u6BB5\u5BB9\u5668\u5728\u6CF3\u9053\u4E0E\u4FA7\u680F\u81EA\u52A8\u62CD\u5E73\u663E\u793A").setDesc("\u5F00\u542F\u540E\uFF0C\u5728\u4EFB\u52A1\u603B\u89C8\u56DB\u6CF3\u9053\u4E0E\u4ECA\u65E5\u4EFB\u52A1\u4FA7\u680F\u4E2D\u76F4\u63A5\u6309\u65F6\u6BB5\u5C55\u793A\u5B50\u4EFB\u52A1\uFF0C\u5E76\u5C06\u6240\u5C5E\u9636\u6BB5\u5BB9\u5668\u8F6C\u4E3A\u7CBE\u81F4\u5F69\u8272\u5206\u7C7B\u80F6\u56CA\uFF0C\u5927\u5E45\u51CF\u5C11\u7EB5\u5411\u9AD8\u5EA6\u3002").addToggle(
      (toggle) => toggle.setValue(this.plugin.settings.flattenSingleChildContainers ?? true).onChange(async (value) => {
        await this.plugin.updateSettings({ flattenSingleChildContainers: value });
      })
    );
    new import_obsidian2.Setting(viewGroup).setName("\u663E\u793A\u5DF2\u5B8C\u6210\u4EFB\u52A1").setDesc("\u63A7\u5236\u9879\u76EE\u8FDB\u5EA6\u8868\u683C\u3001\u5468\u4EFB\u52A1\u56FE\u4E0E\u4ECA\u65E5\u4EFB\u52A1\u9762\u677F\u662F\u5426\u663E\u793A\u5DF2\u5B8C\u6210\u9879\uFF08\u4E0E\u89C6\u56FE\u5185\u5FEB\u6377\u5F00\u5173\u53CC\u5411\u540C\u6B65\uFF09\u3002").addToggle(
      (toggle) => toggle.setValue(this.plugin.settings.showCompletedTasks).onChange(async (value) => {
        await this.plugin.updateSettings({ showCompletedTasks: value });
      })
    );
    new import_obsidian2.Setting(viewGroup).setName("\u4EFB\u52A1\u603B\u89C8 Tab \u540D\u79F0").addText(
      (text) => text.setValue(this.plugin.settings.overviewTab1Name).onChange(async (value) => {
        await this.plugin.updateSettings({ overviewTab1Name: value.trim() || "\u4EFB\u52A1\u603B\u89C8" });
      })
    );
    new import_obsidian2.Setting(viewGroup).setName("\u9879\u76EE\u8FDB\u5EA6 Tab \u540D\u79F0").addText(
      (text) => text.setValue(this.plugin.settings.overviewTab2Name).onChange(async (value) => {
        await this.plugin.updateSettings({ overviewTab2Name: value.trim() || "\u9879\u76EE\u8FDB\u5EA6" });
      })
    );
    new import_obsidian2.Setting(viewGroup).setName("\u5FEB\u901F\u8BB0\u5F55\u9762\u677F\u540D\u79F0").addText(
      (text) => text.setValue(this.plugin.settings.dialogTabName).onChange(async (value) => {
        await this.plugin.updateSettings({ dialogTabName: value.trim() || "\u5FEB\u901F\u8BB0\u5F55" });
      })
    );
    new import_obsidian2.Setting(viewGroup).setName("\u5FEB\u901F\u8BB0\u5F55\u9ED8\u8BA4\u76EE\u6807").setDesc("\u6253\u5F00\u5FEB\u901F\u8BB0\u5F55\u4FA7\u8FB9\u680F\u6216\u8349\u7A3F\u4E3A\u7A7A\u65F6\u9ED8\u8BA4\u9009\u4E2D\u7684\u8BB0\u5F55\u6A21\u5F0F\u3002").addDropdown((dropdown) => {
      dropdown.addOption("daily-note", "\u5199\u65E5\u8BB0").addOption("task-note", "\u8FFD\u52A0\u7B14\u8BB0").addOption("quick-task", "\u521B\u5EFA\u4EFB\u52A1").addOption("mindmap", "\u8865\u5145\u5BFC\u56FE").setValue(this.plugin.settings.defaultDialogTarget).onChange(async (value) => {
        await this.plugin.updateSettings({ defaultDialogTarget: value });
      });
    });
    const desktopGroup = this.createSection(
      containerEl,
      "\u684C\u9762\u4ECA\u65E5\u65F6\u95F4\u7EBF\u60AC\u6D6E\u7A97\uFF08\u684C\u9762\u7AEF\uFF09",
      "\u72EC\u7ACB\u4E8E\u4E3B\u7A97\u53E3\u7684\u684C\u9762\u5C0F\u7A97\uFF0C\u4FDD\u7559\u4E3B\u7A97\u53E3\u65F6\u95F4\u7EBF\u7684\u540C\u65F6\u652F\u6301\u7F6E\u9876\u3001\u534A\u900F\u660E\u4E0E\u9F20\u6807\u70B9\u51FB\u7A7F\u900F\u3002"
    );
    new import_obsidian2.Setting(desktopGroup).setName("\u60AC\u6D6E\u7A97\u5FEB\u6377\u63A7\u5236").setDesc("\u4E00\u952E\u6253\u5F00/\u5173\u95ED\u72EC\u7ACB\u684C\u9762\u65F6\u95F4\u7EBF\uFF0C\u6216\u5728\u5F00\u542F\u9F20\u6807\u70B9\u51FB\u7A7F\u900F\u540E\u5FEB\u901F\u6062\u590D\u4EA4\u4E92\u3002").addButton(
      (button) => button.setButtonText(this.plugin.isDesktopTimelineOpen() ? "\u805A\u7126\u60AC\u6D6E\u7A97" : "\u6253\u5F00\u684C\u9762\u60AC\u6D6E\u7A97").setCta().onClick(async () => {
        await this.plugin.openDesktopTimeline();
        this.display();
      })
    ).addButton(
      (button) => button.setButtonText("\u89E3\u9664\u9F20\u6807\u7A7F\u900F").onClick(() => {
        this.plugin.toggleDesktopTimelineClickThrough(false);
      })
    ).addButton(
      (button) => button.setButtonText("\u5173\u95ED\u60AC\u6D6E\u7A97").onClick(async () => {
        await this.plugin.closeDesktopTimeline();
        this.display();
      })
    );
    new import_obsidian2.Setting(desktopGroup).setName("\u9489\u5728\u684C\u9762\u6700\u524D\uFF08\u7F6E\u9876\uFF09").setDesc("\u5F00\u542F\u540E\u60AC\u6D6E\u65F6\u95F4\u7EBF\u59CB\u7EC8\u4FDD\u6301\u5728\u5176\u4ED6\u8F6F\u4EF6\u7A97\u53E3\u4E0A\u65B9\u3002").addToggle(
      (toggle) => toggle.setValue(this.plugin.settings.desktopTimelineAlwaysOnTop ?? true).onChange(async (value) => {
        await this.plugin.updateSettings({ desktopTimelineAlwaysOnTop: value });
      })
    );
    new import_obsidian2.Setting(desktopGroup).setName("\u60AC\u6D6E\u7A97\u4E0D\u900F\u660E\u5EA6").setDesc(`\u5F53\u524D\uFF1A${Math.round((this.plugin.settings.desktopTimelineOpacity ?? 0.88) * 100)}%\uFF08\u8303\u56F4 30% ~ 100%\uFF09\u3002`).addSlider(
      (slider) => slider.setLimits(30, 100, 2).setValue(Math.round((this.plugin.settings.desktopTimelineOpacity ?? 0.88) * 100)).setDynamicTooltip().onChange(async (value) => {
        await this.plugin.updateSettings({ desktopTimelineOpacity: Math.round(value) / 100 });
      })
    );
    new import_obsidian2.Setting(desktopGroup).setName("\u60AC\u6D6E\u7A97\u5185\u663E\u793A\u4ECA\u65E5\u5DF2\u5B8C\u6210\u9879").addToggle(
      (toggle) => toggle.setValue(Boolean(this.plugin.settings.desktopTimelineShowCompleted)).onChange(async (value) => {
        await this.plugin.updateSettings({ desktopTimelineShowCompleted: value });
      })
    );
    const scheduleGroup = this.createSection(containerEl, "\u6392\u7A0B\u4E0E\u65F6\u95F4\u9ED8\u8BA4\u503C", "\u65B0\u5EFA\u4EFB\u52A1\u65F6\u7684\u9ED8\u8BA4\u65F6\u95F4\u7A97\u53E3\u4EE5\u53CA\u51B2\u7A81\u81EA\u52A8\u6392\u7A0B\u7C92\u5EA6\u3002");
    new import_obsidian2.Setting(scheduleGroup).setName("\u9ED8\u8BA4\u5F00\u59CB\u65F6\u95F4").setDesc("\u5F53\u5929\u5C1A\u65E0\u6392\u671F\u4EFB\u52A1\u65F6\uFF0C\u65B0\u589E\u4EFB\u52A1\u9ED8\u8BA4\u4ECE\u8BE5\u65F6\u95F4\u5F00\u59CB\uFF08HH:mm\uFF09\u3002").addText((text) => {
      text.inputEl.type = "time";
      return text.setValue(this.plugin.settings.defaultTaskStartTime).onChange(async (value) => {
        if (/^\d{2}:\d{2}$/.test(value.trim())) {
          await this.plugin.updateSettings({ defaultTaskStartTime: value.trim() });
        }
      });
    });
    new import_obsidian2.Setting(scheduleGroup).setName("\u9ED8\u8BA4\u4EFB\u52A1\u65F6\u957F\uFF08\u5206\u949F\uFF09").addText(
      (text) => text.setValue(String(this.plugin.settings.defaultTaskDurationMinutes)).onChange(async (value) => {
        const parsed = Number(value);
        if (Number.isFinite(parsed) && parsed > 0) {
          await this.plugin.updateSettings({ defaultTaskDurationMinutes: Math.min(480, Math.floor(parsed)) });
        }
      })
    );
    new import_obsidian2.Setting(scheduleGroup).setName("\u65F6\u95F4\u5BF9\u9F50\u7C92\u5EA6\uFF08\u5206\u949F\uFF09").setDesc("\u63A8\u8350\u6392\u671F\u7A97\u53E3\u4E0E\u51B2\u7A81\u987A\u5EF6\u5BF9\u9F50\u6B65\u957F\uFF0C\u9ED8\u8BA4 15 \u5206\u949F\u3002").addText(
      (text) => text.setValue(String(this.plugin.settings.timeSlotMinutes)).onChange(async (value) => {
        const parsed = Number(value);
        if (Number.isFinite(parsed) && parsed > 0) {
          await this.plugin.updateSettings({ timeSlotMinutes: Math.min(60, Math.floor(parsed)) });
        }
      })
    );
    const dailyGroup = this.createSection(containerEl, "\u65E5\u8BB0\u4E0E\u7B14\u8BB0\u8FFD\u52A0", "\u5FEB\u901F\u8BB0\u5F55\u5199\u5165\u65E5\u8BB0\u6216\u8FFD\u52A0 Markdown \u7B14\u8BB0\u65F6\u7684\u8DEF\u5F84\u4E0E\u6700\u8FD1\u6587\u4EF6\u5C55\u793A\u6570\u91CF\u3002");
    new import_obsidian2.Setting(dailyGroup).setName("\u65E5\u8BB0\u4FDD\u5B58\u65B9\u5F0F").setDesc("\u53EF\u6309\u65E5\u671F\u6BCF\u5929\u751F\u6210\u4E00\u4E2A\u72EC\u7ACB\u6587\u4EF6\uFF0C\u4E5F\u53EF\u7EDF\u4E00\u8FFD\u52A0\u5230\u5355\u4E2A\u6C47\u603B\u6587\u4EF6\u3002").addDropdown((dropdown) => {
      dropdown.addOption("per-day", "\u6BCF\u5929\u4E00\u4E2A\u6587\u4EF6").addOption("single-file", "\u6C47\u603B\u5230\u5355\u6587\u4EF6").setValue(this.plugin.settings.dailyNoteMode).onChange(async (value) => {
        await this.plugin.updateSettings({ dailyNoteMode: value });
        this.display();
      });
    });
    if (this.plugin.settings.dailyNoteMode === "per-day") {
      new import_obsidian2.Setting(dailyGroup).setName("\u65E5\u8BB0\u6587\u4EF6\u5939").setDesc("\u6309\u5929\u751F\u6210\u65E5\u8BB0\u65F6\u4F7F\u7528\u7684 Vault \u5185\u76F8\u5BF9\u76EE\u5F55\u3002").addText(
        (text) => text.setValue(this.plugin.settings.dailyNoteFolder).onChange(async (value) => {
          await this.plugin.updateSettings({ dailyNoteFolder: value.trim() || "\u65E5\u8BB0" });
        })
      );
      new import_obsidian2.Setting(dailyGroup).setName("\u65E5\u8BB0\u6587\u4EF6\u540D\u65E5\u671F\u683C\u5F0F").setDesc("\u652F\u6301 YYYY\u3001MM\u3001DD\u3001HH\u3001mm\u3001ss\uFF0C\u4F8B\u5982 YYYY-MM-DD\u3002").addText(
        (text) => text.setValue(this.plugin.settings.dailyNoteDateFormat).onChange(async (value) => {
          await this.plugin.updateSettings({ dailyNoteDateFormat: value.trim() || "YYYY-MM-DD" });
        })
      );
    } else {
      new import_obsidian2.Setting(dailyGroup).setName("\u65E5\u8BB0\u6C47\u603B\u6587\u4EF6\u8DEF\u5F84").setDesc("\u6240\u6709\u65E5\u8BB0\u5185\u5BB9\u5C06\u7EDF\u4E00\u8FFD\u52A0\u5230\u6B64\u6587\u4EF6\uFF0C\u4F8B\u5982\uFF1A\u65E5\u8BB0/\u5FEB\u901F\u8BB0\u5F55.md\u3002").addText(
        (text) => text.setValue(this.plugin.settings.dailyNoteSingleFilePath).onChange(async (value) => {
          await this.plugin.updateSettings({ dailyNoteSingleFilePath: value.trim() || "\u65E5\u8BB0/\u5FEB\u901F\u8BB0\u5F55.md" });
        })
      );
    }
    new import_obsidian2.Setting(dailyGroup).setName("\u6700\u8FD1\u7B14\u8BB0\u5FEB\u6377\u6570\u91CF").setDesc("\u5FEB\u901F\u8BB0\u5F55\u201C\u8FFD\u52A0\u7B14\u8BB0\u201D\u6A21\u5F0F\u4E0B\u5C55\u793A\u7684\u6700\u8FD1\u64CD\u4F5C/\u4FEE\u6539\u7B14\u8BB0\u6570\u91CF\uFF081 ~ 30\uFF09\u3002").addText(
      (text) => text.setValue(String(this.plugin.settings.taskNoteRecentLimit)).onChange(async (value) => {
        const parsed = Number(value);
        if (Number.isFinite(parsed) && parsed > 0) {
          await this.plugin.updateSettings({ taskNoteRecentLimit: Math.min(30, Math.max(1, Math.floor(parsed))) });
        }
      })
    );
    this.renderAppendHeaderSettings(containerEl, "\u65E5\u8BB0\u63D2\u5165\u5934", "\u5FEB\u901F\u8BB0\u5F55\u201C\u5199\u65E5\u8BB0\u201D\u65F6\u81EA\u52A8\u63D2\u5165\u7684\u65E5\u671F\u65F6\u95F4\u6807\u9898\u884C\u3002", "dailyNoteHeader");
    this.renderAppendHeaderSettings(containerEl, "\u7B14\u8BB0\u8FFD\u52A0\u5934", "\u5FEB\u901F\u8BB0\u5F55\u201C\u8FFD\u52A0\u7B14\u8BB0\u201D\u5199\u5165\u4EFB\u610F Markdown \u6587\u4EF6\u65F6\u81EA\u52A8\u63D2\u5165\u7684\u6807\u9898\u884C\u3002", "noteAppendHeader");
    const dataGroup = this.createSection(containerEl, "\u6570\u636E\u5B58\u50A8\u4E0E\u683C\u5F0F\u8BF4\u660E", "\u7BA1\u7406\u63D2\u4EF6 JSON \u6570\u636E\u76EE\u5F55\uFF0C\u67E5\u770B\u6216\u5BFC\u51FA\u5FEB\u901F\u8BB0\u5F55\u4EFB\u52A1\u683C\u5F0F\u6587\u6863\u3002");
    new import_obsidian2.Setting(dataGroup).setName("\u6570\u636E\u76EE\u5F55\u8DEF\u5F84").setDesc("\u5F53\u524D Vault \u5185\u76F8\u5BF9\u8DEF\u5F84\u3002\u76EE\u6807\u76EE\u5F55\u5DF2\u6709\u6709\u6548\u63D2\u4EF6\u6570\u636E\u65F6\u4F1A\u76F4\u63A5\u52A0\u8F7D\uFF1B\u4E3A\u7A7A\u65F6\u7528\u5F53\u524D\u6570\u636E\u521D\u59CB\u5316\u3002").addText(
      (text) => text.setValue(this.plugin.settings.dataFolder).onChange((value) => {
        this.plugin.pendingSettings.dataFolder = value.trim();
      })
    ).addButton(
      (button) => button.setButtonText("\u5E94\u7528").setCta().onClick(async () => {
        const path = this.plugin.pendingSettings.dataFolder ?? this.plugin.settings.dataFolder;
        const validation = await this.plugin.store.validateDataFolder(path);
        if (!validation.ok) {
          new import_obsidian2.Notice(validation.message ?? "\u6570\u636E\u76EE\u5F55\u4E0D\u53EF\u7528");
          return;
        }
        await this.plugin.updateSettings({ dataFolder: path });
        this.display();
        new import_obsidian2.Notice("\u6570\u636E\u76EE\u5F55\u5DF2\u66F4\u65B0");
      })
    );
    new import_obsidian2.Setting(dataGroup).setName("\u5BFC\u51FA Markdown \u8BED\u6CD5\u8BF4\u660E").setDesc("\u5728\u6570\u636E\u76EE\u5F55\u5185\u751F\u6210\u4E00\u4EFD\u5305\u542B\u6570\u636E\u8FC1\u79FB JSON \u4E0E\u4EFB\u52A1 Markdown \u8BED\u6CD5\u7684\u8BF4\u660E\u6587\u6863\u3002").addButton(
      (button) => button.setButtonText("\u5BFC\u51FA\u8BF4\u660E\u6587\u4EF6").onClick(async () => {
        const path = await this.plugin.store.exportMarkdownGuide();
        new import_obsidian2.Notice(`\u5DF2\u5BFC\u51FA\u5230 ${path}`);
      })
    );
    this.renderMarkdownFormatGuide(dataGroup);
  }
  createSection(containerEl, title, description) {
    const wrapper = containerEl.createDiv({ cls: "pm-settings-group" });
    const head = wrapper.createDiv({ cls: "pm-settings-group-head" });
    head.createEl("h3", { text: title });
    head.createDiv({ cls: "pm-muted", text: description });
    return wrapper;
  }
  renderMarkdownFormatGuide(containerEl) {
    const details = containerEl.createEl("details", { cls: "pm-settings-details" });
    const summary = details.createEl("summary", { cls: "pm-settings-details-summary" });
    summary.createSpan({ text: "\u67E5\u770B\u5FEB\u901F\u8BB0\u5F55\u5B8C\u6574\u683C\u5F0F\u89C4\u8303\uFF08JSON / \u6781\u7B80\u5B8C\u6210 / \u4EFB\u52A1\u8BA1\u5212\uFF09" });
    const body = details.createDiv({ cls: "pm-settings-format-section" });
    const header = body.createDiv({ cls: "pm-settings-format-header" });
    header.createDiv({ cls: "pm-muted", text: "\u4E0E docs/markdown\u2014\u2014type.md \u53CA\u5BFC\u51FA\u8BF4\u660E\u6587\u4EF6\u4FDD\u6301\u540C\u6B65\u3002" });
    const button = header.createEl("button", { text: "\u590D\u5236\u5B8C\u6574\u8BF4\u660E", cls: "pm-button pm-button-secondary pm-compact-button" });
    const textarea = body.createEl("textarea", {
      cls: "pm-settings-format-textarea pm-settings-format-guide-textarea",
      attr: { "aria-label": "\u5FEB\u901F\u8BB0\u5F55\u683C\u5F0F\u5B8C\u6574\u8BF4\u660E", readonly: "true" }
    });
    textarea.value = MARKDOWN_FORMAT_GUIDE;
    button.addEventListener("click", async () => {
      await copyTextToClipboard(textarea.value);
      new import_obsidian2.Notice("\u5DF2\u590D\u5236\u5B8C\u6574\u683C\u5F0F\u8BF4\u660E");
    });
  }
  renderAppendHeaderSettings(containerEl, title, description, key) {
    const wrapper = this.createSection(containerEl, title, description);
    const current = this.plugin.settings[key];
    const previewEl = wrapper.createDiv({ cls: "pm-settings-header-preview" });
    const refreshPreview = () => {
      const cfg = this.plugin.settings[key];
      const text = formatHeaderPreview(cfg);
      previewEl.setText(text ? `\u5F53\u524D\u8F93\u51FA\u9884\u89C8\uFF1A${text}` : "\u5F53\u524D\u8F93\u51FA\u9884\u89C8\uFF1A\uFF08\u4E0D\u63D2\u5165\u6807\u9898\u884C\uFF09");
    };
    refreshPreview();
    const update = async (patch, rerender = false) => {
      const next = { ...this.plugin.settings[key], ...patch };
      await this.plugin.updateSettings({ [key]: next });
      refreshPreview();
      if (rerender) {
        this.display();
      }
    };
    new import_obsidian2.Setting(wrapper).setName("\u542F\u7528\u63D2\u5165\u5934").addToggle(
      (toggle) => toggle.setValue(current.enabled).onChange(async (value) => update({ enabled: value }, true))
    );
    if (!current.enabled) {
      return;
    }
    new import_obsidian2.Setting(wrapper).setName("\u5305\u542B\u65F6\u95F4").addToggle(
      (toggle) => toggle.setValue(current.includeTime).onChange(async (value) => update({ includeTime: value }, true))
    );
    new import_obsidian2.Setting(wrapper).setName("\u6807\u9898\u7EA7\u522B\uFF081~6\uFF09").addText(
      (text) => text.setValue(String(current.headingLevel)).onChange(async (value) => {
        const parsed = Number(value);
        if (Number.isFinite(parsed)) {
          await update({ headingLevel: Math.min(6, Math.max(1, Math.floor(parsed))) });
        }
      })
    );
    new import_obsidian2.Setting(wrapper).setName("\u65E5\u671F\u683C\u5F0F").setDesc("\u652F\u6301 YYYY\u3001MM\u3001DD\u3002").addText(
      (text) => text.setValue(current.dateFormat).onChange(async (value) => update({ dateFormat: value.trim() || "YYYY-MM-DD" }))
    );
    if (current.includeTime) {
      new import_obsidian2.Setting(wrapper).setName("\u65F6\u95F4\u683C\u5F0F").setDesc("\u652F\u6301 HH\u3001mm\u3001ss\u3002").addText(
        (text) => text.setValue(current.timeFormat).onChange(async (value) => update({ timeFormat: value.trim() || "HH:mm:ss" }))
      );
      new import_obsidian2.Setting(wrapper).setName("\u65E5\u671F\u65F6\u95F4\u5206\u9694\u7B26").addText((text) => text.setValue(current.separator).onChange(async (value) => update({ separator: value })));
    }
    new import_obsidian2.Setting(wrapper).setName("\u524D\u7F00\u6587\u5B57").addText((text) => text.setValue(current.prefix).onChange(async (value) => update({ prefix: value })));
    new import_obsidian2.Setting(wrapper).setName("\u540E\u7F00\u6587\u5B57").addText((text) => text.setValue(current.suffix).onChange(async (value) => update({ suffix: value })));
  }
};
function formatHeaderPreview(config) {
  if (!config.enabled) {
    return "";
  }
  const date = now();
  const level = Math.min(6, Math.max(1, Math.floor(config.headingLevel || 2)));
  const dateText = formatDateTimePattern(date, config.dateFormat || "YYYY-MM-DD");
  const timeText = config.includeTime ? formatDateTimePattern(date, config.timeFormat || "HH:mm:ss") : "";
  const stamp = [dateText, timeText].filter(Boolean).join(config.separator ?? " ");
  const text = `${config.prefix ?? ""}${stamp}${config.suffix ?? ""}`.trim();
  return text ? `${"#".repeat(level)} ${text}` : "";
}

// src/views/desktopTimelineView.ts
var import_obsidian4 = require("obsidian");

// src/views/base.ts
var import_obsidian3 = require("obsidian");
var BaseProjectView = class extends import_obsidian3.ItemView {
  constructor(leaf, plugin) {
    super(leaf);
    this.plugin = plugin;
  }
  get config() {
    return this.plugin.store ? this.plugin.store.getConfig() : this.plugin.settings;
  }
  async onOpen() {
    this.registerEvent(
      this.plugin.store.on("changed", () => {
        this.plugin.settings = this.plugin.store.getConfig();
        this.leaf.updateHeader?.();
        void this.render();
      })
    );
    this.registerEvent(
      this.app.workspace.on("css-change", () => {
        this.onThemeCssChange();
      })
    );
    await this.render();
  }
  onThemeCssChange() {
  }
};

// src/views/compositeDisplay.ts
function buildCompositeDisplayOccurrences(occurrences, seriesTasks) {
  const taskById = new Map(seriesTasks.map((task) => [task.id, task]));
  const childrenByParent = /* @__PURE__ */ new Map();
  const hiddenOccurrenceIds = /* @__PURE__ */ new Set();
  occurrences.forEach((occurrence) => {
    const parentId = getCompositeParentId(occurrence.taskId, taskById);
    if (!parentId) {
      return;
    }
    hiddenOccurrenceIds.add(occurrence.id);
    childrenByParent.set(parentId, [...childrenByParent.get(parentId) ?? [], occurrence]);
  });
  childrenByParent.forEach((children, parentId) => childrenByParent.set(parentId, children.slice().sort(compareDisplayOccurrences)));
  const display = occurrences.filter((occurrence) => !hiddenOccurrenceIds.has(occurrence.id)).map((occurrence) => ({
    occurrence,
    childOccurrences: childrenByParent.get(occurrence.taskId) ?? []
  }));
  const displayedTaskIds = new Set(display.map((item) => item.occurrence.taskId));
  childrenByParent.forEach((children, parentId) => {
    if (displayedTaskIds.has(parentId)) {
      return;
    }
    const parent = taskById.get(parentId);
    if (!parent) {
      return;
    }
    display.push({
      occurrence: buildCompositeContainerOccurrence(parent, children[0].date, children),
      childOccurrences: children
    });
  });
  return display.sort((left, right) => compareDisplayOccurrences(left.occurrence, right.occurrence));
}
function summarizeOccurrenceDisplay(occurrence, childOccurrences) {
  const childProgress = summarizeChildOccurrences(childOccurrences);
  const totalSteps = occurrence.totalSteps + childProgress.totalSteps;
  const completedSteps = occurrence.completedSteps + childProgress.completedSteps;
  return {
    totalSteps,
    completedSteps,
    completed: totalSteps > 0 ? completedSteps === totalSteps : occurrence.completed
  };
}
function isSyntheticCompositeOccurrence(occurrence) {
  return occurrence.id.endsWith("::children");
}
function getCompositeParentId(taskId, taskById) {
  const parentId = taskById.get(taskId)?.viewState.mindmap.parentTaskId ?? null;
  if (!parentId) {
    return null;
  }
  const parent = taskById.get(parentId);
  return parent?.kind === "composite" ? parent.id : null;
}
function buildCompositeContainerOccurrence(parent, date, childOccurrences) {
  const childProgress = summarizeChildOccurrences(childOccurrences);
  const window2 = summarizeChildWindow(childOccurrences);
  return {
    id: `${parent.id}::${date}::children`,
    taskId: parent.id,
    parentTaskId: parent.viewState.mindmap.parentTaskId ?? null,
    occurrenceDate: date,
    occurrenceNumber: parent.occurrenceDates.findIndex((entry) => entry === date) + 1 || 1,
    kind: parent.kind,
    title: parent.title,
    description: parent.description,
    projectId: parent.projectId,
    status: parent.status,
    priority: parent.priority,
    tags: [...parent.tags],
    date,
    startTime: window2.startTime ?? parent.startTime,
    endTime: window2.endTime ?? parent.endTime,
    recurrence: parent.recurrence,
    recurrenceCount: parent.recurrenceCount ?? null,
    recurrenceUntil: parent.recurrenceUntil ?? null,
    consumeRequiresCompletion: parent.consumeRequiresCompletion,
    subtasks: [],
    sourceLinks: parent.sourceLinks.map((source) => ({ ...source })),
    notes: parent.notes.map((note) => ({ ...note })),
    completedSubtaskIds: [],
    progress: 0,
    totalSteps: 0,
    completedSteps: 0,
    completed: childProgress.completed,
    completedAt: childProgress.completed ? childOccurrences.map((child) => child.completedAt).filter(Boolean).sort().reverse()[0] ?? null : null,
    createdAt: parent.createdAt,
    updatedAt: parent.updatedAt,
    revision: parent.revision
  };
}
function summarizeChildOccurrences(childOccurrences) {
  const totalSteps = childOccurrences.reduce((sum, child) => sum + child.totalSteps, 0);
  const completedSteps = childOccurrences.reduce((sum, child) => sum + child.completedSteps, 0);
  return {
    totalSteps,
    completedSteps,
    completed: childOccurrences.length > 0 && totalSteps > 0 && completedSteps === totalSteps
  };
}
function summarizeChildWindow(childOccurrences) {
  const timed = childOccurrences.map((child) => ({
    start: parseTimeToMinutes(child.startTime),
    end: parseTimeToMinutes(child.endTime),
    startTime: child.startTime,
    endTime: child.endTime
  })).filter((item) => item.start !== null && item.end !== null && Boolean(item.startTime && item.endTime));
  if (timed.length === 0) {
    return {};
  }
  const first = timed.reduce((best, item) => item.start < best.start ? item : best, timed[0]);
  const last = timed.reduce((best, item) => item.end > best.end ? item : best, timed[0]);
  return { startTime: first.startTime, endTime: last.endTime };
}
function compareDisplayOccurrences(a, b) {
  if (a.date !== b.date) {
    return a.date.localeCompare(b.date);
  }
  const startA = parseTimeToMinutes(a.startTime);
  const startB = parseTimeToMinutes(b.startTime);
  if (startA === null && startB === null) {
    return a.occurrenceNumber - b.occurrenceNumber || a.title.localeCompare(b.title);
  }
  if (startA === null) {
    return 1;
  }
  if (startB === null) {
    return -1;
  }
  return startA - startB || a.title.localeCompare(b.title);
}

// src/views/overview/overviewHelpers.ts
function buildProjectTaskHierarchy(tasks) {
  const taskById = new Map(tasks.map((task) => [task.id, task]));
  const hiddenTaskIds = /* @__PURE__ */ new Set();
  const childrenByParent = /* @__PURE__ */ new Map();
  tasks.forEach((task) => {
    const parentId = getCompositeParentTaskId(task, taskById);
    if (!parentId) {
      return;
    }
    hiddenTaskIds.add(task.id);
    childrenByParent.set(parentId, [...childrenByParent.get(parentId) ?? [], task]);
  });
  childrenByParent.forEach(
    (children, parentId) => childrenByParent.set(parentId, children.slice().sort(compareSeriesTasks2))
  );
  return {
    topLevelTasks: tasks.filter((task) => !hiddenTaskIds.has(task.id)).sort(compareSeriesTasks2),
    childrenByParent
  };
}
function getCompositeParentTaskId(task, taskById) {
  const parentId = task.viewState.mindmap.parentTaskId ?? null;
  if (!parentId) {
    return null;
  }
  const parent = taskById.get(parentId);
  return parent?.kind === "composite" ? parent.id : null;
}
function appendBadge(container, label, tone) {
  return container.createSpan({ text: label, cls: `pm-badge pm-badge-${tone}` });
}
function statusLabel2(status) {
  return statusLabel(status);
}
function priorityLabel2(priority) {
  return priorityLabel(priority);
}
function priorityTone2(priority) {
  return priorityTone(priority);
}
function recurrenceSummary(recurrence, count, until, compact = false) {
  return formatTaskRecurrenceSummary(recurrence, count, until, compact);
}
function resolveTaskEffectiveStatus(task, childTasks) {
  if (task.kind === "composite") {
    return deriveCompositeStatus(childTasks, seriesProgressWithChildren(task, childTasks));
  }
  return task.status;
}
function resolveTaskEffectivePriority(task, childTasks) {
  if (task.kind === "composite") {
    return deriveCompositePriority(childTasks);
  }
  return task.priority;
}
function getCurrentTimeMinutes() {
  const stamp = now();
  return stamp.getHours() * 60 + stamp.getMinutes();
}
function isOccurrenceInCurrentWindow(task, currentMinute) {
  const start = parseTimeToMinutes(task.startTime);
  const end = parseTimeToMinutes(task.endTime);
  return start !== null && end !== null && start <= currentMinute && currentMinute < end;
}
function isOccurrenceOverdue(task, today, currentMinute) {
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
function compareWeekTasks(a, b) {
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
function compareSeriesTasks2(a, b) {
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
function defaultCompletionDate(task) {
  const today = toDateKey(now());
  const effectiveDates = getEffectiveOccurrenceDates(task, today);
  return task.recurrenceUntil ?? effectiveDates[effectiveDates.length - 1] ?? task.occurrenceDates[task.occurrenceDates.length - 1] ?? task.date;
}
function taskEffectiveDateRange(task, childTasks) {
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
    endDate: task.recurrenceUntil && compareDateKeys(task.recurrenceUntil, dates[dates.length - 1]) > 0 ? dates[dates.length - 1] : dates[dates.length - 1]
  };
}
function containerDateRange(task, childTasks) {
  if (childTasks.length === 0) {
    return { startDate: task.date, endDate: task.date };
  }
  const today = toDateKey(now());
  const dates = childTasks.flatMap((child) => {
    const effective = getEffectiveOccurrenceDates(child, today);
    return effective.length > 0 ? effective : child.occurrenceDates.length > 0 ? child.occurrenceDates : [child.date];
  });
  const startDate = dates.reduce((earliest, date) => compareDateKeys(date, earliest) < 0 ? date : earliest, dates[0]);
  const endDate = childTasks.map(defaultCompletionDate).reduce((latest, date) => compareDateKeys(date, latest) > 0 ? date : latest, startDate);
  return { startDate, endDate };
}
function completionSummaryWithChildren(task, childTasks) {
  if (task.kind === "simple") {
    const exec = getTaskExecutionProgress(task);
    if (exec.isPermanent) {
      return exec.completedSeries ? `\u5B8C\u6210 ${exec.completed} \u6B21 \xB7 \u5DF2\u7ED3\u675F` : `\u7D2F\u8BA1 ${exec.completed} \u6B21 \xB7 \u6C38\u4E45`;
    }
  }
  if (task.kind === "composite" && childTasks.length === 0) {
    return "\u6682\u65E0\u5B50\u4EFB\u52A1";
  }
  const progress = aggregateTaskProgress(task, childTasks);
  const ratio = progress.total === 0 ? 0 : Math.round(progress.completed / progress.total * 100);
  return `${progress.completed}/${progress.total} \u6B65 \xB7 ${ratio}%`;
}
function seriesProgressWithChildren(task, childTasks) {
  const progress = aggregateTaskProgress(task, childTasks);
  return progress.total === 0 ? 0 : Math.min(1, progress.completed / progress.total);
}
function isTaskSeriesCompletedWithChildren(task, childTasks) {
  if (task.kind === "composite") {
    return childTasks.length > 0 && childTasks.every((child) => isTaskSeriesCompleted(child));
  }
  return isTaskSeriesCompleted(task);
}
function aggregateTaskProgress(task, childTasks) {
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
function aggregateTasksProgress(tasks) {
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
function taskProgressSteps(task) {
  if (task.kind === "composite") {
    return { total: 0, completed: 0 };
  }
  const progress = getTaskExecutionProgress(task);
  return { total: progress.total, completed: progress.completed };
}
function isTaskSeriesCompleted(task) {
  if (task.kind === "simple") {
    return getTaskExecutionProgress(task).completedSeries;
  }
  return false;
}
function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}
function truncateText(value, limit) {
  if (value.length <= limit) {
    return value;
  }
  return `${value.slice(0, limit)}\u2026`;
}

// src/views/desktopTimelineView.ts
var DESKTOP_TIMELINE_VIEW_TYPE = "project-management-desktop-timeline-view";
var DesktopTimelineView = class extends BaseProjectView {
  constructor(leaf, plugin) {
    super(leaf, plugin);
    this.clickThrough = false;
    this.showOpacityControls = false;
    this.includeAttentionTasks = false;
    this.liveOpacity = 0.92;
    this.clockTimer = null;
    this.effectRetryTimers = [];
    this.boundPopoutDoc = null;
    this.liveOpacity = clamp(plugin.settings.desktopTimelineOpacity ?? 0.92, 0.3, 1);
  }
  getViewType() {
    return DESKTOP_TIMELINE_VIEW_TYPE;
  }
  getDisplayText() {
    return "\u684C\u9762\u4ECA\u65E5\u65F6\u95F4\u7EBF";
  }
  getIcon() {
    return "pin";
  }
  isClickThroughEnabled() {
    return this.clickThrough;
  }
  setClickThrough(enabled, showNotice = true) {
    this.clickThrough = enabled;
    if (enabled) {
      this.showOpacityControls = false;
    }
    this.purgePopoutTransientOverlays();
    this.applyElectronWindowEffects();
    void this.render();
    this.plugin.notifyDesktopTimelineStateChanged();
    if (showNotice) {
      showMainWindowNotice(
        enabled ? "\u684C\u9762\u65F6\u95F4\u7EBF\u5DF2\u5F00\u542F\u9F20\u6807\u7A7F\u900F\uFF08\u53EF\u5728 Obsidian \u4E3B\u7A97\u53E3\u53D6\u6D88\u7A7F\u900F\uFF09" : "\u684C\u9762\u65F6\u95F4\u7EBF\u5DF2\u6062\u590D\u9F20\u6807\u4EA4\u4E92",
        2400
      );
    }
  }
  focusHostWindow() {
    const electronWin = this.resolveElectronWindow();
    if (electronWin && !electronWin.isDestroyed?.()) {
      electronWin.focus?.();
    }
  }
  async onOpen() {
    this.liveOpacity = clamp(this.config.desktopTimelineOpacity ?? 0.92, 0.3, 1);
    this.setupPopoutDocumentListeners();
    this.scheduleElectronWindowEffects();
    this.startClockTicker();
    await super.onOpen();
    this.plugin.notifyDesktopTimelineStateChanged();
  }
  async onClose() {
    this.stopClockTicker();
    this.clearEffectRetryTimers();
    this.restoreElectronWindowDefaults();
    this.teardownPopoutDocumentListeners();
    this.clickThrough = false;
    window.setTimeout(() => this.plugin.notifyDesktopTimelineStateChanged(), 0);
  }
  onThemeCssChange() {
    this.setupPopoutDocumentListeners();
    this.applyElectronWindowEffects();
  }
  isInDedicatedPopout() {
    const hostWin = this.containerEl.win;
    return Boolean(hostWin && hostWin !== window);
  }
  setupPopoutDocumentListeners() {
    const doc = this.containerEl.doc;
    if (!this.isInDedicatedPopout() || !doc) {
      return;
    }
    if (this.boundPopoutDoc && this.boundPopoutDoc !== doc) {
      this.teardownPopoutDocumentListeners();
    }
    doc.body.classList.add("pm-desktop-widget-window");
    applyPmThemeMode(doc.body, this.config);
    this.boundPopoutDoc = doc;
    this.purgePopoutTransientOverlays();
  }
  purgePopoutTransientOverlays() {
    const doc = this.boundPopoutDoc ?? this.containerEl.doc;
    if (!this.isInDedicatedPopout() || !doc) {
      return;
    }
    doc.querySelectorAll(".notice-container").forEach((el) => el.empty());
    if (this.clickThrough) {
      doc.querySelectorAll(".tooltip").forEach((el) => el.remove());
    }
  }
  teardownPopoutDocumentListeners() {
    if (!this.boundPopoutDoc) {
      return;
    }
    try {
      this.boundPopoutDoc.body.classList.remove(
        "pm-desktop-widget-window",
        "pm-theme-obsidian",
        "pm-theme-light",
        "pm-theme-dark",
        "pm-theme-daylight",
        "is-click-through"
      );
    } catch {
    }
    this.boundPopoutDoc = null;
  }
  resolveElectronWindow() {
    if (!this.isInDedicatedPopout()) {
      return null;
    }
    const hostWin = this.containerEl.win;
    if (hostWin?.electronWindow) {
      return hostWin.electronWindow;
    }
    const leafContainer = this.leaf.getContainer();
    if (leafContainer?.electronWindow) {
      return leafContainer.electronWindow;
    }
    if (leafContainer?.win?.electronWindow) {
      return leafContainer.win.electronWindow;
    }
    if (hostWin?.electron?.remote?.getCurrentWindow) {
      return hostWin.electron.remote.getCurrentWindow();
    }
    if (typeof hostWin?.require === "function") {
      try {
        const remoteMod = hostWin.require("@electron/remote");
        if (remoteMod?.getCurrentWindow) {
          return remoteMod.getCurrentWindow();
        }
      } catch {
      }
      try {
        const electronMod = hostWin.require("electron");
        if (electronMod?.remote?.getCurrentWindow) {
          return electronMod.remote.getCurrentWindow();
        }
      } catch {
      }
    }
    return null;
  }
  scheduleElectronWindowEffects() {
    this.clearEffectRetryTimers();
    this.applyElectronWindowEffects();
    [40, 140, 320].forEach((delay) => {
      const id = window.setTimeout(() => {
        this.setupPopoutDocumentListeners();
        this.applyElectronWindowEffects();
      }, delay);
      this.effectRetryTimers.push(id);
    });
  }
  clearEffectRetryTimers() {
    this.effectRetryTimers.forEach((id) => window.clearTimeout(id));
    this.effectRetryTimers = [];
  }
  applyElectronWindowEffects() {
    const electronWin = this.resolveElectronWindow();
    if (!electronWin || electronWin.isDestroyed?.()) {
      return;
    }
    const alwaysOnTop = this.config.desktopTimelineAlwaysOnTop ?? true;
    const opacity = clamp(this.liveOpacity, 0.3, 1);
    try {
      electronWin.setMinimumSize?.(260, 220);
      electronWin.setWindowButtonVisibility?.(false);
      electronWin.setAlwaysOnTop?.(alwaysOnTop, alwaysOnTop ? "floating" : "normal");
      electronWin.setVisibleOnAllWorkspaces?.(alwaysOnTop, { visibleOnFullScreen: true });
      electronWin.setOpacity?.(opacity);
      electronWin.setIgnoreMouseEvents?.(this.clickThrough);
    } catch (error) {
      console.warn("Failed to apply Electron window attributes", error);
    }
    if (this.boundPopoutDoc) {
      this.boundPopoutDoc.body.classList.toggle("is-click-through", this.clickThrough);
      applyPmThemeMode(this.boundPopoutDoc.body, this.config);
    }
  }
  restoreElectronWindowDefaults() {
    const electronWin = this.resolveElectronWindow();
    if (!electronWin || electronWin.isDestroyed?.()) {
      return;
    }
    try {
      electronWin.setIgnoreMouseEvents?.(false);
      electronWin.setAlwaysOnTop?.(false);
      electronWin.setOpacity?.(1);
    } catch {
    }
  }
  startClockTicker() {
    this.stopClockTicker();
    this.clockTimer = window.setInterval(() => {
      if (!this.showOpacityControls) {
        void this.render();
      }
    }, 2e4);
  }
  stopClockTicker() {
    if (this.clockTimer !== null) {
      window.clearInterval(this.clockTimer);
      this.clockTimer = null;
    }
  }
  async render() {
    this.setupPopoutDocumentListeners();
    const cfg = this.config;
    if (!this.showOpacityControls) {
      this.liveOpacity = clamp(cfg.desktopTimelineOpacity ?? 0.92, 0.3, 1);
    }
    this.applyElectronWindowEffects();
    const container = this.containerEl.children[1];
    const prevScrollTop = container.querySelector(".pm-hud-timeline")?.scrollTop ?? null;
    container.empty();
    container.addClass("pm-view", "pm-hud-view");
    container.classList.toggle("is-click-through", this.clickThrough);
    applyPmThemeMode(container, cfg);
    const stamp = now();
    const today = toDateKey(stamp);
    const currentMinute = getCurrentTimeMinutes();
    const clockText = `${String(stamp.getHours()).padStart(2, "0")}:${String(stamp.getMinutes()).padStart(2, "0")}`;
    const rawTodayTasks = this.plugin.store.getTasksForDate(today);
    const allSeriesTasks = this.plugin.store.getAllTasks();
    const displayItems = buildCompositeDisplayOccurrences(rawTodayTasks, allSeriesTasks);
    const showCompleted = Boolean(cfg.desktopTimelineShowCompleted);
    const flatItems = [];
    const seenIds = /* @__PURE__ */ new Set();
    const considerOcc = (occ, catLabel) => {
      if (seenIds.has(occ.id) || isSyntheticCompositeOccurrence(occ)) {
        return;
      }
      const isDone = occ.completed || occ.status === "done";
      if (isDone) {
        if (!showCompleted) return;
      } else if (!isActionableOccurrence(occ)) {
        if (!(this.includeAttentionTasks && isAttentionOccurrence(occ))) {
          return;
        }
      }
      seenIds.add(occ.id);
      flatItems.push({
        occurrence: occ,
        categoryLabel: catLabel,
        startMinutes: parseTimeToMinutes(occ.startTime)
      });
    };
    displayItems.forEach((item) => {
      const proj = this.plugin.store.getProject(item.occurrence.projectId);
      if (item.occurrence.kind === "simple") {
        considerOcc(item.occurrence, proj?.name || item.occurrence.tags[0] || "");
      } else {
        item.childOccurrences.forEach((child) => {
          considerOcc(child, item.occurrence.title || proj?.name || "");
        });
      }
    });
    flatItems.sort((a, b) => (a.startMinutes ?? 9999) - (b.startMinutes ?? 9999));
    const overdueItems = flatItems.filter(
      (entry) => !(entry.occurrence.completed || entry.occurrence.status === "done") && isOccurrenceOverdue(entry.occurrence, today, currentMinute)
    );
    const activeNow = flatItems.find(
      (entry) => !(entry.occurrence.completed || entry.occurrence.status === "done") && isOccurrenceInCurrentWindow(entry.occurrence, currentMinute)
    );
    const upcomingNext = flatItems.find(
      (entry) => !(entry.occurrence.completed || entry.occurrence.status === "done") && entry.startMinutes !== null && entry.startMinutes > currentMinute
    );
    const topbar = container.createDiv({ cls: "pm-hud-topbar" });
    const brand = topbar.createDiv({ cls: "pm-hud-brand" });
    brand.createSpan({
      cls: `pm-hud-pulse ${overdueItems.length > 0 && !activeNow ? "is-overdue" : ""}`
    });
    brand.createSpan({ cls: "pm-hud-title", text: "\u4ECA\u65E5\u65F6\u95F4\u7EBF" });
    brand.createSpan({ cls: "pm-hud-clock pm-tabular", text: clockText });
    if (!this.clickThrough) {
      const controls = topbar.createDiv({ cls: "pm-hud-controls" });
      const isPinned = cfg.desktopTimelineAlwaysOnTop ?? true;
      const pinBtn = controls.createEl("button", {
        cls: `pm-hud-icon-btn ${isPinned ? "is-active" : ""}`,
        attr: {
          type: "button",
          title: isPinned ? "\u5DF2\u9489\u5728\u6700\u524D\uFF08\u70B9\u51FB\u53D6\u6D88\u7F6E\u9876\uFF09" : "\u70B9\u51FB\u9489\u5728\u684C\u9762\u6700\u524D",
          "aria-label": "\u5207\u6362\u7F6E\u9876"
        }
      });
      (0, import_obsidian4.setIcon)(pinBtn, isPinned ? "pin" : "pin-off");
      pinBtn.addEventListener("click", async () => {
        await this.plugin.updateSettings({ desktopTimelineAlwaysOnTop: !isPinned });
      });
      const opacityBtn = controls.createEl("button", {
        cls: `pm-hud-icon-btn ${this.showOpacityControls ? "is-active" : ""}`,
        attr: {
          type: "button",
          title: `\u8C03\u8282\u4E0D\u900F\u660E\u5EA6\uFF08\u5F53\u524D ${Math.round(this.liveOpacity * 100)}%\uFF09`,
          "aria-label": "\u8C03\u8282\u4E0D\u900F\u660E\u5EA6"
        }
      });
      (0, import_obsidian4.setIcon)(opacityBtn, "droplets");
      opacityBtn.addEventListener("click", () => {
        this.showOpacityControls = !this.showOpacityControls;
        void this.render();
      });
      const doneToggleBtn = controls.createEl("button", {
        cls: `pm-hud-icon-btn ${showCompleted ? "is-active" : ""}`,
        attr: {
          type: "button",
          title: showCompleted ? "\u9690\u85CF\u5DF2\u5B8C\u6210\u9879" : "\u663E\u793A\u4ECA\u65E5\u5DF2\u5B8C\u6210\u9879",
          "aria-label": "\u5207\u6362\u5DF2\u5B8C\u6210\u663E\u793A"
        }
      });
      (0, import_obsidian4.setIcon)(doneToggleBtn, showCompleted ? "check-check" : "list-filter");
      doneToggleBtn.addEventListener("click", async () => {
        await this.plugin.updateSettings({ desktopTimelineShowCompleted: !showCompleted });
      });
      const ghostBtn = controls.createEl("button", {
        cls: "pm-hud-icon-btn",
        attr: {
          type: "button",
          title: "\u5F00\u542F\u9F20\u6807\u70B9\u51FB\u7A7F\u900F\uFF08\u5728 Obsidian \u4E3B\u7A97\u53E3\u53D6\u6D88\u7A7F\u900F\uFF09",
          "aria-label": "\u5F00\u542F\u9F20\u6807\u70B9\u51FB\u7A7F\u900F"
        }
      });
      (0, import_obsidian4.setIcon)(ghostBtn, "mouse-pointer-click");
      ghostBtn.addEventListener("click", () => {
        this.setClickThrough(true);
      });
      const closeBtn = controls.createEl("button", {
        cls: "pm-hud-icon-btn",
        attr: { type: "button", title: "\u5173\u95ED\u684C\u9762\u60AC\u6D6E\u7A97", "aria-label": "\u5173\u95ED\u60AC\u6D6E\u7A97" }
      });
      (0, import_obsidian4.setIcon)(closeBtn, "x");
      closeBtn.addEventListener("click", () => {
        void this.plugin.closeDesktopTimeline();
      });
    } else {
      topbar.createSpan({
        cls: "pm-hud-ghost-pill",
        text: "\u7A7F\u900F\u4E2D \xB7 \u4E3B\u7A97\u6062\u590D"
      });
    }
    if (!this.isInDedicatedPopout()) {
      const warn = container.createDiv({ cls: "pm-hud-notice" });
      warn.createSpan({ text: "\u5F53\u524D\u4F4D\u4E8E\u4E3B\u7A97\u53E3\u6807\u7B7E\u9875" });
      const popBtn = warn.createEl("button", {
        text: "\u5F39\u51FA\u4E3A\u72EC\u7ACB\u684C\u9762\u5C0F\u7EC4\u4EF6",
        cls: "pm-button pm-button-primary pm-xs-button"
      });
      popBtn.addEventListener("click", () => {
        void this.plugin.openDesktopTimeline(true);
      });
    }
    if (this.showOpacityControls && !this.clickThrough) {
      const opacityBar = container.createDiv({ cls: "pm-hud-opacity-bar" });
      const valText = opacityBar.createSpan({
        cls: "pm-tabular",
        text: `\u4E0D\u900F\u660E\u5EA6 ${Math.round(this.liveOpacity * 100)}%`
      });
      const slider = opacityBar.createEl("input", {
        cls: "pm-hud-opacity-slider",
        attr: {
          type: "range",
          min: "30",
          max: "100",
          step: "2",
          value: String(Math.round(this.liveOpacity * 100))
        }
      });
      slider.addEventListener("input", () => {
        const pct = clamp(Number(slider.value) || 92, 30, 100);
        this.liveOpacity = Math.round(pct) / 100;
        valText.setText(`\u4E0D\u900F\u660E\u5EA6 ${Math.round(pct)}%`);
        this.applyElectronWindowEffects();
      });
      slider.addEventListener("change", async () => {
        await this.plugin.updateSettings({ desktopTimelineOpacity: this.liveOpacity });
      });
    }
    const focusEntry = activeNow ?? upcomingNext;
    if (focusEntry || overdueItems.length > 0) {
      const banner = container.createDiv({ cls: "pm-hud-now-banner" });
      if (focusEntry) {
        const occ = focusEntry.occurrence;
        if (activeNow) {
          const endMin = parseTimeToMinutes(occ.endTime);
          const remain = endMin !== null ? Math.max(0, endMin - currentMinute) : null;
          banner.createDiv({
            cls: "pm-hud-now-top pm-tabular",
            text: remain !== null ? `\u2600\uFE0F \u5F53\u524D\u4E13\u6CE8 \xB7 \u5269\u4F59 ${remain} \u5206\u949F` : "\u2600\uFE0F \u5F53\u524D\u4E13\u6CE8"
          });
        } else if (upcomingNext && upcomingNext.startMinutes !== null) {
          const waitMin = Math.max(1, upcomingNext.startMinutes - currentMinute);
          banner.createDiv({
            cls: "pm-hud-now-top pm-tabular",
            text: `\u2600\uFE0F \u4E0B\u4E00\u4E13\u6CE8\u65F6\u6BB5 \xB7 ${waitMin} \u5206\u949F\u540E\u5F00\u59CB`
          });
        }
        const timePrefix = occ.startTime && occ.endTime ? `${occ.startTime} - ${occ.endTime} ` : occ.startTime ? `${occ.startTime} ` : "";
        banner.createDiv({ cls: "pm-hud-now-title pm-tabular", text: `${timePrefix}${occ.title}` });
      }
      if (overdueItems.length > 0) {
        const overdueStrip = banner.createDiv({ cls: "pm-hud-overdue-strip" });
        overdueStrip.createSpan({ cls: "pm-tabular", text: `\u26A1 ${overdueItems.length} \u9879\u5DF2\u8FC7\u65F6\u6BB5\u5F85\u8865\u52FE` });
        if (!this.clickThrough) {
          const postponeBtn = overdueStrip.createEl("button", {
            text: "\u987A\u5EF6",
            cls: "pm-button pm-xs-button",
            attr: { type: "button", title: "\u987A\u5EF6\u81F3\u4ECA\u65E5\u540E\u7EED\u7A7A\u95F2\u65F6\u6BB5" }
          });
          postponeBtn.addEventListener("click", () => void this.postponeOverdue(overdueItems));
        }
      }
    }
    if (flatItems.length === 0) {
      const empty = container.createDiv({ cls: "pm-hud-empty" });
      const icon = empty.createDiv();
      (0, import_obsidian4.setIcon)(icon, "sparkles");
      empty.createDiv({ text: "\u4ECA\u65E5\u6392\u671F\u4EFB\u52A1\u5DF2\u5168\u90E8\u5B8C\u6210" });
      return;
    }
    const timeline = container.createDiv({ cls: "pm-hud-timeline" });
    let focusRow = null;
    flatItems.forEach((entry) => {
      const occ = entry.occurrence;
      const isComplete = occ.completed || occ.status === "done";
      const isCurrent = !isComplete && isOccurrenceInCurrentWindow(occ, currentMinute);
      const row = timeline.createDiv({
        cls: `pm-hud-row ${isCurrent ? "is-current" : ""} ${isComplete ? "is-complete" : ""}`.trim()
      });
      if (isCurrent && !focusRow) {
        focusRow = row;
      }
      row.createDiv({
        cls: "pm-hud-time pm-tabular",
        text: occ.startTime ?? "\u5F85\u5B9A"
      });
      if (!this.clickThrough) {
        const check = row.createEl("input", { type: "checkbox", cls: "pm-square-check" });
        check.checked = isComplete;
        check.addEventListener("change", async () => {
          try {
            await this.plugin.store.updateTaskOccurrenceCompletion(occ.taskId, occ.date, check.checked);
          } catch {
            check.checked = !check.checked;
          }
        });
      } else {
        row.createSpan({ cls: `pm-square-mark ${isComplete ? "is-done" : ""}` });
      }
      row.createDiv({
        cls: `pm-hud-card-title ${isComplete ? "is-complete" : ""}`,
        text: occ.title
      });
      const cat = shortCategoryLabel(entry.categoryLabel);
      if (cat) {
        const tone = resolvePastelTone(entry.categoryLabel);
        row.createSpan({ cls: `pm-pastel-pill is-${tone}`, text: cat });
      }
    });
    if (prevScrollTop !== null) {
      timeline.scrollTop = prevScrollTop;
    } else if (focusRow) {
      const target = focusRow;
      window.setTimeout(() => {
        if (timeline.isConnected && target.isConnected) {
          target.scrollIntoView({ block: "center", behavior: "auto" });
        }
      }, 0);
    }
  }
  async postponeOverdue(overdueItems) {
    const slot = Math.max(5, this.config.timeSlotMinutes || 15);
    let cursor = Math.ceil((getCurrentTimeMinutes() + 5) / slot) * slot;
    let moved = 0;
    for (const item of overdueItems) {
      const occ = item.occurrence;
      const s = parseTimeToMinutes(occ.startTime);
      const e = parseTimeToMinutes(occ.endTime);
      const duration = s !== null && e !== null && e > s ? e - s : this.config.defaultTaskDurationMinutes || 30;
      if (cursor + duration > 23 * 60 + 55) {
        break;
      }
      await this.plugin.store.updateTaskOccurrenceDetails(occ.taskId, occ.date, {
        title: occ.title,
        description: occ.description,
        startTime: formatMinutesToTime(cursor),
        endTime: formatMinutesToTime(cursor + duration)
      });
      cursor = Math.ceil((cursor + duration + 5) / slot) * slot;
      moved += 1;
    }
    showMainWindowNotice(moved > 0 ? `\u5DF2\u987A\u5EF6 ${moved} \u9879\u4EFB\u52A1\u81F3\u540E\u7EED\u65F6\u6BB5` : "\u4ECA\u65E5\u5269\u4F59\u65F6\u6BB5\u4E0D\u8DB3", 2400);
  }
};
function showMainWindowNotice(message, durationMs = 2400) {
  const globalWin = window;
  const prevDoc = globalWin.activeDocument;
  const prevWin = globalWin.activeWindow;
  try {
    globalWin.activeDocument = window.document;
    globalWin.activeWindow = window;
    const notice = new import_obsidian4.Notice(message, durationMs);
    window.setTimeout(() => {
      try {
        notice.hide();
      } catch {
      }
    }, durationMs + 120);
  } finally {
    if (prevDoc) {
      globalWin.activeDocument = prevDoc;
    }
    if (prevWin) {
      globalWin.activeWindow = prevWin;
    }
  }
}

// src/views/dialogView.ts
var import_obsidian6 = require("obsidian");

// src/components/entitySuggestModal.ts
var import_obsidian5 = require("obsidian");
var EntitySuggestModal = class extends import_obsidian5.FuzzySuggestModal {
  constructor(app, options) {
    super(app);
    this.options = options;
    this.emptyStateText = options.emptyStateText ?? "\u6CA1\u6709\u53EF\u9009\u9879";
  }
  onOpen() {
    super.onOpen();
    this.setPlaceholder(this.options.placeholder);
  }
  getItems() {
    return this.options.items;
  }
  getItemText(item) {
    return this.options.getItemText(item);
  }
  renderSuggestion(item, el) {
    const group = this.options.getItemGroup?.(item.item);
    if (group) {
      el.createDiv({ cls: "pm-suggest-group", text: group });
    }
    el.createDiv({ cls: "pm-suggest-title", text: this.options.getItemText(item.item) });
    const note = this.options.getItemNote?.(item.item);
    if (note) {
      el.createDiv({ cls: "pm-suggest-note", text: note });
    }
  }
  onChooseItem(item) {
    this.options.onChoose(item);
  }
};

// src/views/dialogView.ts
var DIALOG_VIEW_TYPE = "project-management-dialog-view";
var TARGET_OPTIONS = [
  { value: "daily-note", label: "\u5199\u65E5\u8BB0", submitLabel: "\u5199\u5165\u65E5\u8BB0", icon: "book-open-check" },
  { value: "task-note", label: "\u8FFD\u52A0\u7B14\u8BB0", submitLabel: "\u8FFD\u52A0\u5185\u5BB9", icon: "file-pen-line" },
  { value: "quick-task", label: "\u521B\u5EFA\u4EFB\u52A1", submitLabel: "\u6267\u884C\u5BFC\u5165", icon: "list-plus" },
  { value: "mindmap", label: "\u8865\u5145\u5BFC\u56FE", submitLabel: "\u4FDD\u5B58\u5BFC\u56FE", icon: "git-branch-plus" }
];
var _QuickDialogView = class _QuickDialogView extends BaseProjectView {
  constructor(leaf, plugin) {
    super(leaf, plugin);
    this.selectedMindmapProjectId = "";
    this.selectedTaskId = "";
    this.selectedCommentId = "";
    this.selectedNotePath = "";
    this.draftContent = "";
    this.mindmapInsertMode = "child";
    const initialDefault = plugin.settings.defaultDialogTarget || "daily-note";
    this.target = initialDefault;
    this.lastSyncedDefaultTarget = initialDefault;
  }
  getViewType() {
    return DIALOG_VIEW_TYPE;
  }
  getDisplayText() {
    return this.config.dialogTabName || "\u5FEB\u901F\u8BB0\u5F55";
  }
  getIcon() {
    return "message-square-plus";
  }
  async render() {
    const container = this.containerEl.children[1];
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
    const projectTasks = this.selectedMindmapProjectId ? tasks.filter((task) => mindmapProjectKey(task) === this.selectedMindmapProjectId) : [];
    const projectNodeOptions = buildMindmapAnchorOptions(projectTasks);
    const selectedNode = this.ensureMindmapNodeSelection(projectNodeOptions);
    const recentNodeOptions = this.resolveRecentMindmapTargets(buildMindmapAnchorOptions(tasks));
    const header = container.createDiv({ cls: "pm-sidebar-header" });
    const titleGroup = header.createDiv({ cls: "pm-sidebar-title-group" });
    titleGroup.createEl("h2", { text: cfg.dialogTabName || "\u5FEB\u901F\u8BB0\u5F55" });
    header.createSpan({ cls: "pm-kbd-hint", text: "Ctrl + Enter" });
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
    const composer = container.createDiv({ cls: "pm-composer" });
    const sheetHead = composer.createDiv({ cls: "pm-composer-sheet-head" });
    let textarea;
    let refreshLivePreview = () => void 0;
    const updateCount = () => {
      this.draftContent = textarea.value;
      const countEl = composer.querySelector(".pm-composer-count");
      if (countEl instanceof HTMLElement) {
        countEl.setText(`${this.draftContent.length} \u5B57`);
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
      const toolActions = [
        { label: "B", title: "\u52A0\u7C97", icon: "bold", action: "bold" },
        { label: "I", title: "\u659C\u4F53", icon: "italic", action: "italic" },
        { label: "H", title: "\u4E8C\u7EA7\u6807\u9898", icon: "heading-2", action: "heading" },
        { label: "\u5217\u8868", title: "\u65E0\u5E8F\u5217\u8868", icon: "list", action: "list" },
        { label: "\u5F85\u529E", title: "\u5F85\u529E\u590D\u9009\u6846", icon: "square-check", action: "todo" },
        { label: "\u5F15\u7528", title: "\u5F15\u7528\u5757", icon: "quote", action: "quote" },
        { label: "\u4EE3\u7801", title: "\u884C\u5185/\u4EE3\u7801\u5757", icon: "code", action: "code" }
      ];
      toolActions.forEach((item) => {
        const btn = toolbar.createEl("button", {
          cls: "pm-composer-tool-btn",
          attr: { type: "button", title: item.title, "aria-label": item.title }
        });
        const iconEl = btn.createSpan({ cls: "pm-composer-tool-icon" });
        (0, import_obsidian6.setIcon)(iconEl, item.icon);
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
    statusLeft.createSpan({ cls: "pm-composer-count pm-tabular", text: `${this.draftContent.length} \u5B57` });
    statusLeft.createSpan({ cls: "pm-composer-hint", text: this.footerHintForTarget() });
    const submitButton = footer.createEl("button", {
      cls: "pm-button pm-button-primary pm-composer-submit",
      attr: { type: "button", "aria-keyshortcuts": "Ctrl+Enter Meta+Enter" }
    });
    const submitIcon = submitButton.createSpan({ cls: "pm-btn-icon" });
    (0, import_obsidian6.setIcon)(submitIcon, "send");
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
        new import_obsidian6.Notice("\u5DF2\u4FDD\u5B58");
      } catch (error) {
        new import_obsidian6.Notice(error instanceof Error ? error.message : "\u4FDD\u5B58\u5931\u8D25");
      }
    });
    refreshLivePreview();
  }
  renderDailyNoteTarget(container) {
    const dailyPath = this.resolveDailyNotePath();
    const row = container.createDiv({ cls: "pm-target-pill-row" });
    const pill = row.createDiv({ cls: "pm-target-pill is-static" });
    const icon = pill.createSpan({ cls: "pm-target-pill-icon" });
    (0, import_obsidian6.setIcon)(icon, "calendar-days");
    pill.createSpan({ cls: "pm-target-pill-text", text: dailyPath, attr: { title: dailyPath } });
    row.createSpan({
      cls: "pm-badge pm-badge-muted",
      text: this.config.dailyNoteMode === "single-file" ? "\u5355\u6587\u4EF6\u6C47\u603B" : "\u6309\u65E5\u751F\u6210"
    });
    const existing = this.app.vault.getAbstractFileByPath(dailyPath);
    if (existing instanceof import_obsidian6.TFile) {
      const openBtn = row.createEl("button", {
        cls: "pm-icon-button",
        attr: { type: "button", title: "\u5728\u4E3B\u7F16\u8F91\u533A\u6253\u5F00\u8BE5\u65E5\u8BB0", "aria-label": "\u6253\u5F00\u7B14\u8BB0" }
      });
      (0, import_obsidian6.setIcon)(openBtn, "external-link");
      openBtn.addEventListener("click", () => {
        void this.app.workspace.getLeaf(false).openFile(existing);
      });
    }
  }
  renderTaskNoteControls(container, allFiles, recentFiles, recentLimit) {
    const row = container.createDiv({ cls: "pm-target-pill-row" });
    const openPicker = () => {
      new EntitySuggestModal(this.app, {
        items: allFiles,
        placeholder: "\u641C\u7D22 Vault \u5185 Markdown \u7B14\u8BB0\u2026",
        emptyStateText: "\u6CA1\u6709\u53EF\u9009\u7684 Markdown \u6587\u4EF6",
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
      attr: { type: "button", title: this.selectedNotePath || "\u9009\u62E9 Markdown \u6587\u4EF6" }
    });
    const icon = pickerPill.createSpan({ cls: "pm-target-pill-icon" });
    (0, import_obsidian6.setIcon)(icon, "file-text");
    pickerPill.createSpan({
      cls: "pm-target-pill-text",
      text: this.selectedNotePath ? `\u7B14\u8BB0\uFF1A${this.selectedNotePath}` : "\u9009\u62E9\u76EE\u6807 Markdown \u6587\u4EF6\u2026"
    });
    const chevron = pickerPill.createSpan({ cls: "pm-target-pill-icon" });
    (0, import_obsidian6.setIcon)(chevron, "chevron-down");
    pickerPill.addEventListener("click", openPicker);
    const currentFile = this.selectedNotePath ? this.app.vault.getAbstractFileByPath(this.selectedNotePath) : null;
    if (currentFile instanceof import_obsidian6.TFile) {
      const openBtn = row.createEl("button", {
        cls: "pm-icon-button",
        attr: { type: "button", title: "\u6253\u5F00\u5F53\u524D\u76EE\u6807\u6587\u4EF6", "aria-label": "\u6253\u5F00\u76EE\u6807\u6587\u4EF6" }
      });
      (0, import_obsidian6.setIcon)(openBtn, "external-link");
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
  renderMindmapControls(container, projects, nodeOptions, recentNodeOptions, selectedNode) {
    const project = projects.find((item) => item.id === this.selectedMindmapProjectId);
    const pillRow = container.createDiv({ cls: "pm-target-pill-row" });
    const projectPill = pillRow.createEl("button", {
      cls: "pm-target-pill",
      attr: { type: "button", title: "\u9009\u62E9\u6240\u5C5E\u9879\u76EE" }
    });
    const projIcon = projectPill.createSpan({ cls: "pm-target-pill-icon" });
    (0, import_obsidian6.setIcon)(projIcon, "folder");
    projectPill.createSpan({ cls: "pm-target-pill-text", text: project?.label ?? "\u9009\u62E9\u9879\u76EE\u2026" });
    projectPill.addEventListener("click", () => {
      new EntitySuggestModal(this.app, {
        items: projects,
        placeholder: "\u9009\u62E9\u76EE\u6807\u9879\u76EE\u2026",
        emptyStateText: "\u6682\u65E0\u542B\u4EFB\u52A1\u7684\u9879\u76EE",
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
      attr: { type: "button", title: "\u9009\u62E9\u4EFB\u52A1\u6216\u8BC4\u8BED\u8282\u70B9" }
    });
    nodePill.disabled = nodeOptions.length === 0;
    const nodeIcon = nodePill.createSpan({ cls: "pm-target-pill-icon" });
    (0, import_obsidian6.setIcon)(nodeIcon, "git-commit-horizontal");
    nodePill.createSpan({
      cls: "pm-target-pill-text",
      text: selectedNode ? `${selectedNode.taskTitle}${selectedNode.kind === "comment" ? ` / ${selectedNode.pathLabel}` : ""}` : "\u6682\u65E0\u53EF\u7528\u8282\u70B9"
    });
    if (nodeOptions.length > 0) {
      nodePill.addEventListener("click", () => {
        new EntitySuggestModal(this.app, {
          items: nodeOptions,
          placeholder: "\u9009\u62E9\u4EFB\u52A1\u6216\u8BC4\u8BED\u8282\u70B9\u2026",
          emptyStateText: "\u5F53\u524D\u9879\u76EE\u4E0B\u6682\u65E0\u8282\u70B9",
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
    [
      ["child", "\u6BCF\u884C\u65B0\u5EFA\u5B50\u8BC4\u8BED"],
      ["inside", "\u8FFD\u52A0\u81F3\u8282\u70B9\u6B63\u6587"]
    ].forEach(([value, label]) => {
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
          text: option.kind === "task" ? option.taskTitle : `${option.taskTitle} \xB7 ${truncateText2(option.note, 10)}`,
          cls: `pm-chip ${isCurrent ? "is-active" : ""}`,
          attr: { type: "button", title: `${option.taskTitle} \xB7 ${option.note}` }
        });
        chip.addEventListener("click", () => {
          this.selectedMindmapProjectId = option.projectId;
          this.selectMindmapNode(option);
          void this.render();
        });
      });
    }
  }
  renderQuickTaskSyntaxDrawer(container) {
    const drawer = container.createEl("details", { cls: "pm-syntax-drawer" });
    const summary = drawer.createEl("summary", { cls: "pm-syntax-drawer-summary" });
    summary.createSpan({ text: "\u8BED\u6CD5\u901F\u67E5 \u25BE\uFF08\u652F\u6301\u8FC1\u79FB JSON / - [x] \u5B8C\u6210 / + \u4EFB\u52A1\uFF1A\u8BA1\u5212\uFF09" });
    const list = drawer.createEl("ul", { cls: "pm-syntax-drawer-list" });
    [
      "\u6570\u636E\u8FC1\u79FB\uFF1A\u76F4\u63A5\u7C98\u8D34\u201C\u5BFC\u51FA\u5168\u90E8\u6570\u636E\u201D\u590D\u5236\u7684 JSON \u5373\u53EF\u5B8C\u6574\u6062\u590D\u9879\u76EE\u4E0E\u4EFB\u52A1\u3002",
      "\u8BA1\u5212\u521B\u5EFA\uFF1A+ \u4EFB\u52A1\uFF1A\u6807\u9898 @YYYY-MM-DD 09:00-10:00 !high status:doing repeat:daily count:5",
      "\u7EC4\u5408\u5BB9\u5668\uFF1A+ \u7EC4\u5408\uFF1A\u9636\u6BB5\u540D @YYYY-MM-DD 09:00-11:00\uFF0C\u4E0B\u63A5\u4E24\u7A7A\u683C\u7F29\u8FDB + \u5B50\u4EFB\u52A1\uFF1A\u2026",
      "\u4ECA\u65E5\u52FE\u9009\uFF1A\u4EC5\u7C98\u8D34 - [x] \u4ECA\u65E5\u5DF2\u6709\u4EFB\u52A1\u6807\u9898\uFF0C\u81EA\u52A8\u5B8C\u6210\u5F53\u5929\u5B9E\u4F8B\u3002"
    ].forEach((text) => list.createEl("li", { text }));
  }
  updateQuickTaskPreview(container, rawText) {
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
      summaryBar.createSpan({ text: `\u2713 \u5DF2\u8BC6\u522B\u6570\u636E\u8FC1\u79FB JSON \xB7 \u9879\u76EE ${preview.dataMigration.projects} \xB7 \u4EFB\u52A1 ${preview.dataMigration.tasks}` });
    } else {
      const formatText = preview.sourceFormat === "markdown-minimal" ? "\u4ECA\u65E5\u5B8C\u6210\u6E05\u5355" : "\u8BA1\u5212\u4EFB\u52A1";
      summaryBar.createSpan({
        text: `\u2713 \u5DF2\u8BC6\u522B ${preview.summary.total} \u9879${formatText}${preview.summary.createCount > 0 ? `\uFF08\u65B0\u589E ${preview.summary.createCount}\uFF09` : ""}${preview.summary.overwriteCount > 0 ? `\uFF08\u8986\u76D6 ${preview.summary.overwriteCount}\uFF09` : ""}`
      });
    }
    if (preview.tasks.length > 0) {
      const rows = container.createDiv({ cls: "pm-preview-compact-list" });
      preview.tasks.slice(0, 5).forEach((task) => {
        const row = rows.createDiv({ cls: "pm-preview-compact-row" });
        row.createSpan({ cls: "pm-preview-compact-title", text: task.input.title });
        row.createSpan({
          cls: "pm-preview-compact-meta pm-tabular",
          text: `${task.input.date} \xB7 ${importActionText(task.action)}`
        });
      });
      if (preview.tasks.length > 5) {
        rows.createDiv({ cls: "pm-muted", text: `\u2026\u53E6\u6709 ${preview.tasks.length - 5} \u9879` });
      }
    }
    if (preview.issues.length > 0) {
      const issueList = container.createEl("ul", { cls: "pm-import-issues" });
      preview.issues.slice(0, 4).forEach((issue) => {
        issueList.createEl("li", { text: `\u7B2C ${issue.line} \u884C\uFF1A${issue.message}${issue.blocking ? "\uFF08\u963B\u6B62\u63D0\u4EA4\uFF09" : ""}` });
      });
    }
  }
  footerHintForTarget() {
    if (this.target === "daily-note") {
      return this.config.dailyNoteHeader.enabled ? "\u81EA\u52A8\u9644\u5E26\u65F6\u95F4\u6807\u9898" : "\u76F4\u63A5\u8FFD\u52A0\u6B63\u6587";
    }
    if (this.target === "task-note") {
      return this.config.noteAppendHeader.enabled ? "\u81EA\u52A8\u9644\u5E26\u8FFD\u52A0\u6807\u9898" : "\u76F4\u63A5\u8FFD\u52A0\u6B63\u6587";
    }
    if (this.target === "quick-task") {
      return "\u81EA\u52A8\u8BC6\u522B JSON \u4E0E Markdown";
    }
    return this.mindmapInsertMode === "inside" ? "\u5E76\u5165\u8282\u70B9\u63CF\u8FF0" : "\u6309\u884C\u751F\u6210\u8BC4\u8BED\u8282\u70B9";
  }
  ensureDialogSelections(tasks, allFiles, recentFiles, projects) {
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
  projectNameForTask(task) {
    return task.projectId ? this.plugin.store.getProject(task.projectId)?.name ?? "\u672A\u5F52\u5C5E\u9879\u76EE" : "\u672A\u5F52\u5C5E\u9879\u76EE";
  }
  placeholderForTarget() {
    const today = toDateKey(now());
    if (this.target === "quick-task") {
      return [
        "#\u9879\u76EE\uFF1A\u672C\u5468\u8BA1\u5212",
        `+ \u4EFB\u52A1\uFF1A\u91CD\u70B9\u63A8\u8FDB\u4EFB\u52A1 @${today} 09:00-10:00 !high status:doing`,
        `+ \u7EC4\u5408\uFF1A\u9636\u6BB5\u6A21\u5757 @${today} 14:00-15:00`,
        `  + \u5B50\u4EFB\u52A1\uFF1A\u62C6\u5206\u6B65\u9AA4\u4E00 @${today} 14:00-14:30 status:todo`,
        "",
        "\u4E5F\u53EF\u76F4\u63A5\u7C98\u8D34\u6570\u636E\u8FC1\u79FB JSON \u6216 - [x] \u4ECA\u65E5\u5DF2\u5B8C\u6210\u4EFB\u52A1\u6807\u9898"
      ].join("\n");
    }
    if (this.target === "mindmap") {
      return this.mindmapInsertMode === "inside" ? "\u8F93\u5165\u8865\u5145\u8BF4\u660E\uFF0C\u63D0\u4EA4\u540E\u5C06\u8FFD\u52A0\u5230\u6240\u9009\u8282\u70B9\u6B63\u6587\u2026" : "\u6BCF\u884C\u4F1A\u521B\u5EFA\u4E00\u4E2A\u8BC4\u8BED\u5B50\u8282\u70B9\uFF0C\u4F8B\u5982\uFF1A\n\u6838\u5FC3\u903B\u8F91\u5DF2\u68B3\u7406\u5B8C\u6210\n\u8FB9\u754C\u6761\u4EF6\u9700\u8865\u5145\u5355\u6D4B";
    }
    if (this.target === "task-note") {
      return "\u8F93\u5165\u8981\u8FFD\u52A0\u5230\u76EE\u6807\u7B14\u8BB0\u7684 Markdown \u5185\u5BB9\u2026";
    }
    return "\u968F\u624B\u8BB0\u5F55\u60F3\u6CD5\u3001\u8FDB\u5C55\u6216\u4ECA\u65E5\u65E5\u8BB0\u2026";
  }
  async submit(content, tasks) {
    const trimmed = content.trim();
    if (!trimmed) {
      throw new Error("\u5185\u5BB9\u4E0D\u80FD\u4E3A\u7A7A");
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
          lastSyncedAt: (/* @__PURE__ */ new Date()).toISOString()
        },
        historySummary: "\u4ECE\u5FEB\u901F\u8BB0\u5F55\u5BFC\u5165\u4EFB\u52A1"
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
      throw new Error("\u8BF7\u5148\u9009\u62E9\u5BFC\u56FE\u8282\u70B9");
    }
    if (this.mindmapInsertMode === "inside") {
      await this.appendToMindmapNode(selected, trimmed);
      this.recordRecentMindmapTarget(selected.id, this.selectedCommentId || null);
      return;
    }
    const lines = trimmed.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
    for (const line of lines) {
      await this.plugin.store.addTaskMindmapComment(selected.id, line.replace(/^-\s*/, ""), this.selectedCommentId || null);
    }
    this.recordRecentMindmapTarget(selected.id, this.selectedCommentId || null);
  }
  ensureMindmapNodeSelection(options) {
    const selected = options.find((option) => option.taskId === this.selectedTaskId && option.commentId === (this.selectedCommentId || null)) ?? options[0];
    if (!selected) {
      this.selectedTaskId = "";
      this.selectedCommentId = "";
      return void 0;
    }
    this.selectMindmapNode(selected);
    return selected;
  }
  selectMindmapNode(option) {
    this.selectedTaskId = option.taskId;
    this.selectedCommentId = option.commentId ?? "";
  }
  resolveRecentMindmapTargets(allNodeOptions) {
    const lookup = new Map(allNodeOptions.map((option) => [`${option.taskId}::${option.commentId ?? ""}`, option]));
    _QuickDialogView.recentMindmapTargets = _QuickDialogView.recentMindmapTargets.filter(
      (item) => lookup.has(`${item.taskId}::${item.commentId ?? ""}`)
    );
    return _QuickDialogView.recentMindmapTargets.map((item) => lookup.get(`${item.taskId}::${item.commentId ?? ""}`)).filter((item) => Boolean(item)).slice(0, 6);
  }
  recordRecentMindmapTarget(taskId, commentId) {
    const key = `${taskId}::${commentId ?? ""}`;
    _QuickDialogView.recentMindmapTargets = [
      { taskId, commentId },
      ..._QuickDialogView.recentMindmapTargets.filter((item) => `${item.taskId}::${item.commentId ?? ""}` !== key)
    ].slice(0, 6);
  }
  async appendToMindmapNode(task, content) {
    const latestTask = this.plugin.store.getTask(task.id);
    if (!latestTask) {
      throw new Error("\u76EE\u6807\u4EFB\u52A1\u4E0D\u5B58\u5728");
    }
    if (this.selectedCommentId) {
      const comment = latestTask.mindmapComments.find((item) => item.id === this.selectedCommentId);
      if (!comment) {
        throw new Error("\u8BC4\u8BED\u8282\u70B9\u4E0D\u5B58\u5728");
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
  resolveDailyNotePath() {
    const cfg = this.config;
    const fileName = formatDateTimePattern(now(), cfg.dailyNoteDateFormat || "YYYY-MM-DD");
    return cfg.dailyNoteMode === "single-file" ? (0, import_obsidian6.normalizePath)(cfg.dailyNoteSingleFilePath || "\u65E5\u8BB0/\u5FEB\u901F\u8BB0\u5F55.md") : (0, import_obsidian6.normalizePath)(`${cfg.dailyNoteFolder || "\u65E5\u8BB0"}/${fileName}.md`);
  }
  async appendDailyNote(content) {
    await this.appendMarkdownNote(this.resolveDailyNotePath(), content, this.config.dailyNoteHeader);
  }
  async appendMarkdownNote(path, content, headerConfig) {
    const filePath = (0, import_obsidian6.normalizePath)(path.trim());
    if (!filePath || filePath.endsWith("/")) {
      throw new Error("\u8BF7\u9009\u62E9\u6709\u6548\u7684 Markdown \u6587\u4EF6");
    }
    await this.ensureParentFolder(filePath);
    const existing = await this.app.vault.adapter.read(filePath).catch(() => "");
    const header = buildAppendHeader(headerConfig, now());
    const blocks = [existing.trimEnd(), header, content].filter((part) => part.trim().length > 0);
    const next = `${blocks.join("\n\n")}
`;
    const file = this.app.vault.getAbstractFileByPath(filePath);
    if (file instanceof import_obsidian6.TFile) {
      await this.app.vault.modify(file, next);
    } else {
      await this.app.vault.adapter.write(filePath, next);
    }
    await this.plugin.store.recordDialogWrite(filePath, `\u5FEB\u901F\u8BB0\u5F55\u5199\u5165 ${filePath}`);
  }
  async ensureParentFolder(filePath) {
    const parts = filePath.split("/");
    parts.pop();
    const folder = (0, import_obsidian6.normalizePath)(parts.join("/"));
    if (folder) {
      await this.ensureFolder(folder);
    }
  }
  getAllMarkdownFiles() {
    return this.app.vault.getMarkdownFiles().sort((left, right) => {
      const basenameCompare = left.basename.localeCompare(right.basename, "zh-Hans-CN");
      if (basenameCompare !== 0) {
        return basenameCompare;
      }
      return left.path.localeCompare(right.path, "zh-Hans-CN");
    });
  }
  getRecentNoteFiles(allFiles, limit) {
    const byPath = new Map(allFiles.map((file) => [file.path, file]));
    const operated = this.plugin.store.getRecentDialogFilePaths(limit).map((path) => byPath.get(path)).filter((file) => Boolean(file));
    if (operated.length >= limit) {
      return operated.slice(0, limit);
    }
    const used = new Set(operated.map((file) => file.path));
    const fallback = [...allFiles].sort((left, right) => right.stat.mtime - left.stat.mtime).filter((file) => !used.has(file.path)).slice(0, Math.max(0, limit - operated.length));
    return [...operated, ...fallback];
  }
  async ensureFolder(path) {
    const normalized = (0, import_obsidian6.normalizePath)(path);
    const parts = normalized.split("/").filter(Boolean);
    let cursor = "";
    for (const part of parts) {
      cursor = cursor ? `${cursor}/${part}` : part;
      const folder = this.app.vault.getAbstractFileByPath(cursor);
      if (folder instanceof import_obsidian6.TFolder) {
        continue;
      }
      const stat = await this.app.vault.adapter.stat(cursor);
      if (stat?.type === "folder") {
        continue;
      }
      await this.app.vault.createFolder(cursor);
    }
  }
};
_QuickDialogView.recentMindmapTargets = [];
var QuickDialogView = _QuickDialogView;
function buildAppendHeader(config, date) {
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
function sortTasksForMindmapSelection(tasks, getProjectName) {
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
function buildMindmapProjectOptions(tasks, getProjectName) {
  const projects = /* @__PURE__ */ new Map();
  tasks.forEach((task) => {
    const key = mindmapProjectKey(task);
    if (projects.has(key)) {
      return;
    }
    projects.set(key, {
      id: key,
      label: getProjectName(task),
      note: key === UNASSIGNED_PROJECT_KEY ? "\u672A\u5F52\u5C5E\u9879\u76EE\u7684\u72EC\u7ACB\u4EFB\u52A1" : "\u5C55\u793A\u8BE5\u9879\u76EE\u4E0B\u7684\u4EFB\u52A1\u4E0E\u8BC4\u8BED\u8282\u70B9"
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
function buildMindmapAnchorOptions(tasks) {
  if (tasks.length === 0) {
    return [];
  }
  const taskById = new Map(tasks.map((task) => [task.id, task]));
  const taskChildrenByParent = /* @__PURE__ */ new Map();
  tasks.forEach((task) => {
    const parentId = task.viewState.mindmap.parentTaskId ?? null;
    const key = parentId && taskById.has(parentId) ? parentId : null;
    taskChildrenByParent.set(key, [...taskChildrenByParent.get(key) ?? [], task]);
  });
  taskChildrenByParent.forEach(
    (items) => items.sort((a, b) => a.viewState.mindmap.childOrder - b.viewState.mindmap.childOrder || compareTaskTitles(a, b))
  );
  const options = [];
  const visitComments = (task, parentCommentId, depth) => {
    const comments = task.mindmapComments.filter((comment) => (comment.parentCommentId ?? null) === parentCommentId).sort((left, right) => left.childOrder - right.childOrder);
    comments.forEach((comment) => {
      const prefix = depth > 0 ? "\xB7 ".repeat(depth) : "";
      options.push({
        taskId: task.id,
        commentId: comment.id,
        projectId: mindmapProjectKey(task),
        label: `${prefix}\u8BC4\u8BED \xB7 ${truncateText2(comment.content, 20)}`,
        note: comment.content,
        taskTitle: task.title,
        pathLabel: `\u8BC4\u8BED \xB7 ${truncateText2(comment.content, 20)}`,
        kind: "comment"
      });
      visitComments(task, comment.id, depth + 1);
    });
  };
  const visitTasks = (parentTaskId, depth) => {
    (taskChildrenByParent.get(parentTaskId) ?? []).forEach((task) => {
      const prefix = depth > 0 ? "\xB7 ".repeat(depth) : "";
      options.push({
        taskId: task.id,
        commentId: null,
        projectId: mindmapProjectKey(task),
        label: `${prefix}${task.title}`,
        note: `${task.date} \xB7 ${task.kind === "composite" ? "\u7EC4\u5408\u5BB9\u5668" : statusLabel(task.status)} \xB7 ${formatTaskRecurrenceSummary(task.recurrence, task.recurrenceCount, task.recurrenceUntil, true)}`,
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
function buildQuickTaskShortcuts() {
  const today = toDateKey(now());
  return [
    {
      label: "+ \u5355\u6B21\u4EFB\u52A1",
      hint: "\u63D2\u5165\u666E\u901A\u5355\u6B21\u4EFB\u52A1\u6A21\u677F",
      snippet: `+ \u4EFB\u52A1\uFF1A\u4EFB\u52A1\u540D\u79F0 @${today} 09:00-09:30 status:doing`
    },
    {
      label: "+ \u6BCF\u65E5\u51B2\u523A",
      hint: "\u63D2\u5165\u6BCF\u65E5\u91CD\u590D\u51B2\u523A\u4EFB\u52A1\u6A21\u677F",
      snippet: `+ \u4EFB\u52A1\uFF1A\u6BCF\u65E5\u51B2\u523A\u5B66\u4E60 @${today} 19:00-19:35 repeat:daily count:30 status:doing`
    },
    {
      label: "+ \u9636\u6BB5\u5BB9\u5668",
      hint: "\u63D2\u5165\u9636\u6BB5\u5BB9\u5668\u4E0E\u4E24\u4E2A\u5B50\u4EFB\u52A1",
      snippet: `+ \u7EC4\u5408\uFF1A\u9636\u6BB5\u6A21\u5757 @${today} 10:00-11:00
  + \u5B50\u4EFB\u52A1\uFF1A\u6B65\u9AA4\u4E00 @${today} 10:00-10:30 status:todo
  + \u5B50\u4EFB\u52A1\uFF1A\u6B65\u9AA4\u4E8C @${today} 10:30-11:00 status:todo`
    },
    {
      label: "#\u9879\u76EE",
      hint: "\u63D2\u5165\u9879\u76EE\u58F0\u660E\u5934",
      snippet: "#\u9879\u76EE\uFF1A\u9879\u76EE\u540D\u79F0"
    }
  ];
}
function insertQuickTaskSnippet(textarea, snippet) {
  const value = textarea.value.trimEnd();
  const next = value ? `${value}
${snippet}` : snippet;
  textarea.value = next;
  textarea.dispatchEvent(new Event("input"));
  textarea.focus();
  textarea.selectionStart = textarea.selectionEnd = textarea.value.length;
}
function applyEditorFormat(textarea, action) {
  const start = textarea.selectionStart;
  const end = textarea.selectionEnd;
  const selected = textarea.value.slice(start, end);
  let next = selected;
  if (action === "bold") {
    next = `**${selected || "\u52A0\u7C97\u6587\u672C"}**`;
  } else if (action === "italic") {
    next = `*${selected || "\u659C\u4F53\u6587\u672C"}*`;
  } else if (action === "heading") {
    next = `## ${selected || "\u6807\u9898"}`;
  } else if (action === "list") {
    next = prefixEachLine(selected || "\u5217\u8868\u9879", "- ");
  } else if (action === "todo") {
    next = prefixEachLine(selected || "\u5F85\u529E\u4E8B\u9879", "- [ ] ");
  } else if (action === "quote") {
    next = prefixEachLine(selected || "\u5F15\u7528\u5185\u5BB9", "> ");
  } else if (action === "code") {
    next = selected.includes("\n") ? `\`\`\`
${selected || "\u4EE3\u7801"}
\`\`\`` : `\`${selected || "\u4EE3\u7801"}\``;
  }
  textarea.setRangeText(next, start, end, "end");
  textarea.dispatchEvent(new Event("input"));
  textarea.focus();
}
function prefixEachLine(value, prefix) {
  return value.split(/\r?\n/).map((line) => `${prefix}${line}`).join("\n");
}
function joinParagraphs(current, addition) {
  const trimmedCurrent = current.trim();
  const trimmedAddition = addition.trim();
  if (!trimmedCurrent) {
    return trimmedAddition;
  }
  return `${trimmedCurrent}
${trimmedAddition}`;
}
var UNASSIGNED_PROJECT_KEY = "__pm-unassigned-project__";
function mindmapProjectKey(task) {
  return task.projectId ?? UNASSIGNED_PROJECT_KEY;
}
function compareTaskTitles(left, right) {
  const titleCompare = left.title.localeCompare(right.title, "zh-Hans-CN");
  if (titleCompare !== 0) {
    return titleCompare;
  }
  return left.date.localeCompare(right.date);
}
function importActionText(action) {
  if (action === "complete-series") {
    return "\u7ED3\u675F\u7CFB\u5217";
  }
  if (action === "complete-today") {
    return "\u5B8C\u6210\u4ECA\u65E5";
  }
  if (action === "overwrite") {
    return "\u8986\u76D6";
  }
  return "\u65B0\u589E";
}
function truncateText2(value, maxLength) {
  return value.length > maxLength ? `${value.slice(0, Math.max(1, maxLength - 1))}\u2026` : value;
}

// src/views/overviewView.ts
var import_obsidian17 = require("obsidian");

// src/components/bulkImportModal.ts
var import_obsidian7 = require("obsidian");
var BulkImportModal = class extends import_obsidian7.Modal {
  constructor(app, options) {
    super(app);
    this.options = options;
  }
  onOpen() {
    const { contentEl } = this;
    contentEl.empty();
    contentEl.addClass("pm-modal", "pm-bulk-import-modal");
    applyPmThemeMode(contentEl, this.options.store.getConfig());
    contentEl.createEl("h2", { text: this.options.title });
    const projectName = this.options.projectId ? this.options.store.getProject(this.options.projectId)?.name ?? "\u5F53\u524D\u9879\u76EE" : "";
    const guideText = this.options.allowedFormats?.length === 1 && this.options.allowedFormats[0] === "markdown-planned" ? `\u5F53\u524D\u5904\u4E8E\u9879\u76EE\u5BFC\u5165\u6A21\u5F0F\uFF1A\u4EC5\u652F\u6301\u300C\u65B0\u4EFB\u52A1\u8BA1\u5212\u590D\u6742 Markdown\u300D\u683C\u5F0F\u3002\u8BF7\u4F7F\u7528\u300C+ \u4EFB\u52A1\uFF1A\u300D\u6216\u300C+ \u7EC4\u5408\uFF1A\u300D\u8BED\u6CD5\u3002` : this.options.projectId ? `\u5F53\u524D\u5904\u4E8E\u9879\u76EE\u5BFC\u5165\u6A21\u5F0F\uFF1A\u672A\u663E\u5F0F\u5207\u6362\u9879\u76EE\u65F6\uFF0C\u4EFB\u52A1\u4F1A\u6309\u300C${projectName}\u300D\u5904\u7406\u3002\u4E5F\u53EF\u7C98\u8D34\u300C\u5BFC\u51FA\u5168\u90E8\u8BB0\u5F55\u300D\u7684\u6570\u636E\u8FC1\u79FB JSON\u3002` : `\u652F\u6301 #\u9879\u76EE\uFF1A\u65B0\u9879\u76EE\u540D \u81EA\u52A8\u5EFA\u9879\u76EE\uFF0C\u4E5F\u652F\u6301\u672A\u5F52\u5C5E\u4EFB\u52A1\uFF1B\u4E5F\u53EF\u7C98\u8D34\u300C\u5BFC\u51FA\u5168\u90E8\u8BB0\u5F55\u300D\u7684\u6570\u636E\u8FC1\u79FB JSON\u3002`;
    contentEl.createDiv({
      cls: "pm-import-guide",
      text: guideText
    });
    const state = {
      text: "",
      defaultDate: this.options.defaultDate
    };
    new import_obsidian7.Setting(contentEl).setName("\u9ED8\u8BA4\u65E5\u671F").addText(
      (text) => text.setValue(state.defaultDate).onChange((value) => {
        state.defaultDate = value.trim();
        renderPreview();
      })
    );
    const input = contentEl.createEl("textarea", {
      cls: "pm-bulk-import-input",
      placeholder: "#\u9879\u76EE\uFF1A\u63D2\u4EF6\u4F53\u9A8C\u793A\u4F8B\n+ \u7EC4\u5408\uFF1A\u5F00\u53D1\u4EFB\u52A1\u89E3\u6790\u5668 @2026-05-18 09:00-10:30\n  + \u5B50\u4EFB\u52A1\uFF1A\u89E3\u6790\u6807\u9898 @2026-05-18 09:05-09:30 status:todo\n  + \u5B50\u4EFB\u52A1\uFF1A\u89E3\u6790\u65E5\u671F @2026-05-18 09:30-10:00 status:todo\n+ \u4EFB\u52A1\uFF1A\u6BCF\u65E5\u56DE\u987E\u8F93\u5165\u6D41\u7A0B @2026-05-18 20:00-20:20 status:todo repeat:daily count:5\n+ \u4EFB\u52A1\uFF1A\u6708\u5EA6\u590D\u76D8\u5BFC\u5165\u6D41\u7A0B @2026-05-18 20:30-21:00 status:todo repeat:monthly count:4"
    });
    input.addEventListener("input", () => {
      state.text = input.value;
      renderPreview();
    });
    let currentFormatBlocked = false;
    const previewEl = contentEl.createDiv({ cls: "pm-import-preview" });
    const renderPreview = () => {
      previewEl.empty();
      const preview = this.options.store.previewFormattedTasks(state.text, {
        projectId: this.options.projectId,
        strictProjectId: this.isProjectMarkdownOnlyMode() ? this.options.projectId : void 0,
        defaultDate: state.defaultDate
      });
      currentFormatBlocked = this.isFormatBlocked(preview.sourceFormat);
      if (currentFormatBlocked) {
        previewEl.createDiv({
          cls: "pm-import-format-warning",
          text: this.getFormatBlockedMessage()
        });
      }
      previewEl.createDiv({
        cls: "pm-muted",
        text: `\u89E3\u6790 ${preview.summary.total} \u6761\uFF0C\u95EE\u9898 ${preview.issues.length} \u6761`
      });
      const summaryGrid = previewEl.createDiv({ cls: "pm-import-summary-grid" });
      const summaryItems = preview.sourceFormat === "data-migration" && preview.dataMigration ? [
        ["\u8BB0\u5F55\u7C7B\u578B", "\u6570\u636E\u8FC1\u79FB JSON"],
        ["\u9879\u76EE", String(preview.dataMigration.projects)],
        ["\u9879\u76EE\u9875", String(preview.dataMigration.progressPages)],
        ["\u4EFB\u52A1 / \u5B9E\u4F8B", `${preview.dataMigration.tasks} / ${preview.dataMigration.occurrences}`],
        ["\u5BFC\u56FE\u5173\u7CFB", String(preview.dataMigration.mindmapLinks)],
        ["\u65B0\u589E / \u8986\u76D6", `${preview.summary.createCount} / ${preview.summary.overwriteCount}`]
      ] : [
        ["\u65B0\u589E\u4EFB\u52A1", String(preview.summary.createCount)],
        ["\u8986\u76D6\u4EFB\u52A1", String(preview.summary.overwriteCount)],
        ["\u5B8C\u6210\u4ECA\u65E5", String(preview.summary.completeTodayCount)],
        ["\u63D0\u524D\u7ED3\u675F", String(preview.summary.completeSeriesCount)],
        ["\u7EC4\u5408\u4EFB\u52A1", String(preview.summary.composite)],
        ["\u5DF2\u52FE\u9009\u5B8C\u6210", String(preview.summary.completed)]
      ];
      summaryItems.forEach(([label, value]) => {
        const card = summaryGrid.createDiv({ cls: "pm-import-summary-card" });
        card.createDiv({ cls: "pm-muted", text: label });
        card.createEl("strong", { text: value });
      });
      if (preview.summary.newProjectNames.length > 0) {
        previewEl.createDiv({
          cls: "pm-import-project-hint",
          text: `\u5C06\u81EA\u52A8\u65B0\u5EFA\u9879\u76EE\uFF1A${preview.summary.newProjectNames.join("\u3001")}`
        });
      }
      if (preview.tasks.length > 0) {
        const list = previewEl.createEl("ul", { cls: "pm-import-preview-list" });
        preview.tasks.slice(0, 12).forEach((task) => {
          const line = [
            importActionText2(task.action),
            task.input.kind === "composite" ? "\u7EC4\u5408\u4EFB\u52A1" : "\u666E\u901A\u4EFB\u52A1",
            recurrenceLabel(task.input.recurrence),
            task.projectName ?? "\u672A\u5F52\u5C5E\u9879\u76EE",
            task.input.completed ? "\u5DF2\u52FE\u9009\u5B8C\u6210" : task.input.status === "doing" ? "\u8FDB\u884C\u4E2D" : task.input.status === "blocked" ? "\u963B\u585E" : "\u5F85\u529E",
            task.input.date,
            task.input.startTime && task.input.endTime ? `${task.input.startTime}-${task.input.endTime}` : "\u672A\u6392\u671F"
          ].join(" \xB7 ");
          list.createEl("li", { text: `${task.input.title} \xB7 ${line}` });
        });
      }
      if (preview.issues.length > 0) {
        const issueList = previewEl.createEl("ul", { cls: "pm-import-issues" });
        preview.issues.slice(0, 8).forEach((issue) => {
          issueList.createEl("li", { text: `\u7B2C ${issue.line} \u884C\uFF1A${issue.message}${issue.blocking ? "\uFF08\u963B\u6B62\u5BFC\u5165\uFF09" : ""}` });
        });
      }
      importButton.setDisabled(currentFormatBlocked);
    };
    const footer = contentEl.createDiv({ cls: "pm-modal-actions" });
    const importButton = new import_obsidian7.ButtonComponent(footer).setButtonText("\u5BFC\u5165").setCta().onClick(async () => {
      try {
        if (currentFormatBlocked) {
          new import_obsidian7.Notice(this.getFormatBlockedMessage());
          return;
        }
        const created = await this.options.store.importFormattedTasks(state.text, {
          projectId: this.options.projectId,
          strictProjectId: this.isProjectMarkdownOnlyMode() ? this.options.projectId : void 0,
          defaultDate: state.defaultDate
        });
        new import_obsidian7.Notice(`\u5DF2\u5904\u7406 ${created.length} \u6761\u4EFB\u52A1`);
        this.close();
      } catch (error) {
        new import_obsidian7.Notice(error instanceof Error ? error.message : "\u5BFC\u5165\u5931\u8D25");
      }
    });
    new import_obsidian7.ButtonComponent(footer).setButtonText("\u53D6\u6D88").onClick(() => this.close());
    renderPreview();
  }
  isFormatBlocked(sourceFormat) {
    if (!this.options.allowedFormats) {
      return false;
    }
    return !this.options.allowedFormats.includes(sourceFormat);
  }
  isProjectMarkdownOnlyMode() {
    return this.options.allowedFormats?.length === 1 && this.options.allowedFormats[0] === "markdown-planned" && Boolean(this.options.projectId);
  }
  getFormatBlockedMessage() {
    if (this.options.allowedFormats?.length === 1 && this.options.allowedFormats[0] === "markdown-planned") {
      return "\u5F53\u524D\u4EC5\u652F\u6301\u300C\u65B0\u4EFB\u52A1\u8BA1\u5212\u590D\u6742 Markdown\u300D\u683C\u5F0F\uFF0C\u8BF7\u4F7F\u7528 + \u4EFB\u52A1\uFF1A\u6216 + \u7EC4\u5408\uFF1A\u8BED\u6CD5";
    }
    return "\u5F53\u524D\u4E0D\u652F\u6301\u6B64\u5BFC\u5165\u683C\u5F0F";
  }
};
function importActionText2(action) {
  if (action === "complete-series") {
    return "\u5B8C\u6210\u5E76\u7ED3\u675F\u7CFB\u5217";
  }
  if (action === "complete-today") {
    return "\u5B8C\u6210\u4ECA\u65E5";
  }
  if (action === "overwrite") {
    return "\u8986\u76D6";
  }
  return "\u65B0\u589E";
}

// src/components/projectModal.ts
var import_obsidian8 = require("obsidian");
var PROJECT_STATUS_LABELS = {
  active: "\u8FDB\u884C\u4E2D",
  paused: "\u5DF2\u6682\u505C",
  completed: "\u5DF2\u5B8C\u6210",
  archived: "\u5DF2\u5F52\u6863"
};
var COLOR_PRESETS = ["#3b82f6", "#10b981", "#8b5cf6", "#f59e0b", "#f43f5e", "#06b6d4", "#6366f1", "#64748b"];
var ProjectModal = class extends import_obsidian8.Modal {
  constructor(app, options) {
    super(app);
    this.options = options;
  }
  onOpen() {
    const { contentEl } = this;
    contentEl.empty();
    contentEl.addClass("pm-modal", "pm-project-modal");
    applyPmThemeMode(contentEl, { uiThemeMode: this.options.uiThemeMode ?? "obsidian" });
    contentEl.createEl("h2", { text: this.options.title });
    const state = { ...this.options.initial };
    new import_obsidian8.Setting(contentEl).setName("\u9879\u76EE\u540D\u79F0").addText(
      (text) => text.setPlaceholder("\u8F93\u5165\u9879\u76EE\u540D\u79F0").setValue(state.name ?? "").onChange((value) => {
        state.name = value;
      })
    );
    new import_obsidian8.Setting(contentEl).setName("\u9879\u76EE\u63CF\u8FF0").addTextArea(
      (text) => text.setPlaceholder("\u7B80\u8981\u8BF4\u660E\u8BE5\u9879\u76EE\u7684\u76EE\u6807\u6216\u9636\u6BB5\u91CD\u70B9\uFF08\u53EF\u9009\uFF09").setValue(state.description ?? "").onChange((value) => {
        state.description = value;
      })
    );
    let updateColorInput = (_val) => void 0;
    const colorSetting = new import_obsidian8.Setting(contentEl).setName("\u9879\u76EE\u6807\u8BC6\u8272").addColorPicker((picker) => {
      const accentFallback = resolveObsidianAccentHex("#3b82f6");
      const initialHex = /^#[0-9a-fA-F]{6}$/.test(state.color ?? "") ? state.color : accentFallback;
      state.color = initialHex;
      picker.setValue(initialHex).onChange((value) => {
        state.color = value;
        updateColorInput(value);
      });
      updateColorInput = (val) => {
        if (/^#[0-9a-fA-F]{6}$/.test(val)) {
          picker.setValue(val);
        }
      };
    });
    const swatchWrap = colorSetting.controlEl.createDiv({ cls: "pm-color-swatches" });
    COLOR_PRESETS.forEach((hex) => {
      const swatch = swatchWrap.createEl("button", {
        cls: `pm-color-swatch ${state.color === hex ? "is-active" : ""}`,
        attr: { type: "button", "aria-label": hex }
      });
      swatch.style.setProperty("--pm-swatch", hex);
      swatch.addEventListener("click", () => {
        state.color = hex;
        updateColorInput(hex);
        swatchWrap.querySelectorAll(".pm-color-swatch").forEach((el) => el.removeClass("is-active"));
        swatch.addClass("is-active");
      });
    });
    new import_obsidian8.Setting(contentEl).setName("\u9879\u76EE\u72B6\u6001").addDropdown((dropdown) => {
      Object.keys(PROJECT_STATUS_LABELS).forEach(
        (status) => dropdown.addOption(status, PROJECT_STATUS_LABELS[status])
      );
      dropdown.setValue(state.status ?? "active");
      dropdown.onChange((value) => {
        state.status = value;
      });
    });
    const footer = contentEl.createDiv({ cls: "pm-modal-actions" });
    const leftActions = footer.createDiv({ cls: "pm-modal-actions-secondary" });
    const rightActions = footer.createDiv({ cls: "pm-modal-actions-primary" });
    if (this.options.onDelete) {
      new import_obsidian8.ButtonComponent(leftActions).setButtonText("\u5220\u9664\u9879\u76EE").setWarning().onClick(async () => {
        if (!window.confirm(`\u786E\u5B9A\u5220\u9664\u9879\u76EE\u300C${state.name || "\u5F53\u524D\u9879\u76EE"}\u300D\u53CA\u5176\u5168\u90E8\u4EFB\u52A1\u5417\uFF1F`)) {
          return;
        }
        await this.options.onDelete?.();
        this.close();
      });
    }
    new import_obsidian8.ButtonComponent(rightActions).setButtonText("\u53D6\u6D88").onClick(() => this.close());
    new import_obsidian8.ButtonComponent(rightActions).setButtonText("\u4FDD\u5B58").setCta().onClick(async () => {
      try {
        await this.options.onSubmit(state);
        this.close();
      } catch (error) {
        new import_obsidian8.Notice(error instanceof Error ? error.message : "\u4FDD\u5B58\u5931\u8D25");
      }
    });
  }
};

// src/components/taskModal.ts
var import_obsidian10 = require("obsidian");

// src/components/compositeTaskCards.ts
var import_obsidian9 = require("obsidian");
function renderAttachedCompositeTaskCards(container, options) {
  options.tasks.forEach((task) => {
    const card = container.createDiv({ cls: `pm-subtask-card is-${task.status}` });
    const recSummary = formatTaskRecurrenceSummary(task.recurrence, task.recurrenceCount, task.recurrenceUntil, true);
    renderSubtaskCardBody(card, task.title, [recSummary, formatTaskStatusLabel(task.status), formatOptionalTimeRange(task)]);
    if (!options.onEditTask) {
      return;
    }
    const actions = card.createDiv({ cls: "pm-subtask-actions" });
    appendIconAction(actions, "square-pen", "\u7F16\u8F91", "", () => options.onEditTask?.(task));
  });
}
function formatOptionalTimeRange(item) {
  return item.startTime && item.endTime ? `${item.startTime}-${item.endTime}` : "";
}
function formatTaskStatusLabel(status) {
  return statusLabel(status);
}
function renderSubtaskCardBody(container, title, metaParts) {
  container.createDiv({ cls: "pm-subtask-title", text: title });
  const meta = metaParts.map((part) => part.trim()).filter(Boolean).join(" \xB7 ");
  if (meta) {
    container.createDiv({ cls: "pm-subtask-meta", text: meta });
  }
}
function appendIconAction(container, icon, label, extraClass, handler) {
  const button = container.createEl("button", {
    cls: `pm-subtask-action pm-subtask-icon-action ${extraClass}`.trim(),
    attr: {
      type: "button",
      "aria-label": label,
      title: label
    }
  });
  (0, import_obsidian9.setIcon)(button, icon);
  button.addEventListener("click", (event) => {
    event.preventDefault();
    event.stopPropagation();
    void handler();
  });
}

// src/components/taskModal.ts
var TaskModal = class extends import_obsidian10.Modal {
  constructor(app, options) {
    super(app);
    this.options = options;
  }
  onOpen() {
    const { contentEl } = this;
    contentEl.empty();
    contentEl.addClass("pm-modal", "pm-task-modal");
    applyPmThemeMode(contentEl, { uiThemeMode: this.options.uiThemeMode ?? "obsidian" });
    const isOccurrenceEditor = Boolean(this.options.occurrenceContext);
    const state = { ...this.options.initial };
    state.kind = state.kind ?? "simple";
    state.recurrence = state.recurrence ?? "daily";
    if (state.recurrenceCount === void 0) {
      state.recurrenceCount = state.recurrenceUntil ? null : SINGLE_TASK_RECURRENCE_COUNT;
    }
    state.consumeRequiresCompletion = Boolean(state.consumeRequiresCompletion);
    state.subtasks = [];
    state.viewState = cloneTaskInputViewState(state.viewState);
    if (!isOccurrenceEditor && this.options.existingTask) {
      delete state.completed;
    }
    let recurrenceMode = resolveRecurrenceMode(state);
    const topBar = contentEl.createDiv({ cls: "pm-modal-top-bar" });
    const kindButtons = /* @__PURE__ */ new Map();
    if (!isOccurrenceEditor) {
      const kindSwitch = topBar.createDiv({ cls: "pm-segmented-control" });
      [
        ["simple", "\u666E\u901A\u4EFB\u52A1"],
        ["composite", "\u7EC4\u5408\u4EFB\u52A1\uFF08\u9636\u6BB5\u5BB9\u5668\uFF09"]
      ].forEach(([kindKey, label]) => {
        const btn = kindSwitch.createEl("button", {
          text: label,
          cls: `pm-segmented-item ${(state.kind ?? "simple") === kindKey ? "is-active" : ""}`,
          attr: { type: "button" }
        });
        kindButtons.set(kindKey, btn);
        btn.addEventListener("click", () => {
          if (state.kind === kindKey) {
            return;
          }
          state.kind = kindKey;
          state.subtasks = [];
          kindButtons.forEach((el, k) => el.toggleClass("is-active", k === kindKey));
          if (state.kind === "composite") {
            state.viewState = withMindmapParent(state.viewState, null);
            state.recurrence = "daily";
            state.recurrenceCount = SINGLE_TASK_RECURRENCE_COUNT;
            state.recurrenceUntil = null;
            state.consumeRequiresCompletion = false;
            recurrenceMode = "single";
          }
          renderPillBar();
          renderRecurrenceRows();
          renderSubtaskSection();
        });
      });
    } else {
      topBar.createEl("h2", { text: this.options.title });
    }
    const isMultiSeries = Boolean(
      this.options.existingTask && ((this.options.existingTask.recurrenceCount ?? 1) > 1 || this.options.existingTask.occurrenceDates.length > 1 || Boolean(this.options.existingTask.recurrenceUntil))
    );
    if (this.options.occurrenceContext) {
      const banner = contentEl.createDiv({ cls: "pm-modal-banner" });
      const infoIcon = banner.createSpan({ cls: "pm-btn-icon" });
      (0, import_obsidian10.setIcon)(infoIcon, "info");
      banner.createSpan({
        text: `\u6B63\u5728\u7F16\u8F91 ${this.options.occurrenceContext.occurrenceDate} \u5355\u6B21\u5B9E\u4F8B \xB7 \u4FDD\u5B58\u4EC5\u4FEE\u6539\u5F53\u5929\uFF0C\u4E0D\u5F71\u54CD\u6574\u4E2A\u7CFB\u5217`
      });
    } else if (isMultiSeries) {
      const banner = contentEl.createDiv({ cls: "pm-modal-banner" });
      const infoIcon = banner.createSpan({ cls: "pm-btn-icon" });
      (0, import_obsidian10.setIcon)(infoIcon, "info");
      banner.createSpan({
        text: "\u6B63\u5728\u7F16\u8F91\u91CD\u590D\u4EFB\u52A1\u7CFB\u5217 \xB7 \u5DF2\u6709\u5386\u53F2\u5B8C\u6210\u8BB0\u5F55\u5C06\u81EA\u52A8\u4FDD\u7559"
      });
    }
    const paperHead = contentEl.createDiv({ cls: "pm-modal-paper-head" });
    const titleLine = paperHead.createDiv({ cls: "pm-modal-title-line" });
    const isVisuallyDone = Boolean(state.completed || state.status === "done");
    titleLine.createSpan({ cls: `pm-square-mark ${isVisuallyDone ? "is-done" : ""}` });
    const titleInput = titleLine.createEl("input", {
      cls: "pm-modal-title-input",
      attr: {
        type: "text",
        placeholder: state.kind === "composite" ? "\u8F93\u5165\u9636\u6BB5\u5BB9\u5668\u6807\u9898\u2026" : "\u8F93\u5165\u4EFB\u52A1\u6807\u9898\u2026"
      }
    });
    titleInput.value = state.title ?? "";
    titleInput.addEventListener("input", () => {
      state.title = titleInput.value;
    });
    const descInput = paperHead.createEl("textarea", {
      cls: "pm-modal-desc-input",
      attr: { placeholder: "\u6DFB\u52A0\u5907\u6CE8\u6216\u6267\u884C\u8981\u70B9\uFF08\u53EF\u9009\uFF09\u2026" }
    });
    descInput.value = state.description ?? "";
    descInput.addEventListener("input", () => {
      state.description = descInput.value;
    });
    if (!state.title) {
      window.setTimeout(() => titleInput.focus(), 20);
    }
    const pillBar = contentEl.createDiv({ cls: "pm-modal-pill-bar" });
    let dateInputEl;
    let startTimeInputEl;
    let endTimeInputEl;
    const compositeParents = this.options.compositeParents ?? [];
    const getSelectableParents = () => compositeParents.filter((task) => task.id !== this.options.existingTask?.id).filter((task) => !state.projectId || task.projectId === state.projectId);
    const applyParentSchedule = (parent) => {
      const nextDate = parent.occurrenceDates.includes(state.date) ? state.date : parent.date;
      state.date = nextDate;
      if (dateInputEl) {
        dateInputEl.value = nextDate;
      }
      if (!parent.startTime || !parent.endTime) {
        return;
      }
      const parentStart = parseTimeToMinutes(parent.startTime);
      const parentEnd = parseTimeToMinutes(parent.endTime);
      if (parentStart === null || parentEnd === null || parentStart >= parentEnd) {
        return;
      }
      state.startTime = parent.startTime;
      state.endTime = parent.endTime;
      if (startTimeInputEl) startTimeInputEl.value = parent.startTime;
      if (endTimeInputEl) endTimeInputEl.value = parent.endTime;
    };
    const renderPillBar = () => {
      pillBar.empty();
      if (isOccurrenceEditor) {
        pillBar.addClass("is-hidden");
        return;
      }
      pillBar.removeClass("is-hidden");
      const projPill = pillBar.createDiv({ cls: "pm-pill-field is-blue" });
      const projDot = projPill.createSpan({ cls: "pm-pill-field-dot" });
      const activeProj = this.options.projects.find((p) => p.id === state.projectId);
      if (activeProj?.color) {
        projDot.style.backgroundColor = activeProj.color;
      }
      const projSelect = projPill.createEl("select", { attr: { "aria-label": "\u6240\u5C5E\u9879\u76EE" } });
      projSelect.createEl("option", { value: "", text: "\u672A\u5F52\u5C5E\u9879\u76EE" });
      this.options.projects.forEach((proj) => {
        projSelect.createEl("option", { value: proj.id, text: proj.name });
      });
      projSelect.value = state.projectId ?? "";
      projSelect.addEventListener("change", () => {
        state.projectId = projSelect.value || void 0;
        const currentParentId = state.viewState?.mindmap?.parentTaskId ?? "";
        if (currentParentId && !getSelectableParents().some((t) => t.id === currentParentId)) {
          state.viewState = withMindmapParent(state.viewState, null);
        }
        renderPillBar();
      });
      if (state.kind === "composite") {
        return;
      }
      const parentOptions = getSelectableParents();
      if (parentOptions.length > 0) {
        const parentPill = pillBar.createDiv({ cls: "pm-pill-field is-violet" });
        const folderIcon = parentPill.createSpan({ cls: "pm-btn-icon" });
        (0, import_obsidian10.setIcon)(folderIcon, "folder");
        const parentSelect = parentPill.createEl("select", { attr: { "aria-label": "\u6302\u5165\u9636\u6BB5\u5BB9\u5668" } });
        parentSelect.createEl("option", { value: "", text: "\u72EC\u7ACB\u4EFB\u52A1\uFF08\u4E0D\u6302\u5165\u9636\u6BB5\uFF09" });
        parentOptions.forEach((parent) => {
          const pName = this.options.projects.find((p) => p.id === parent.projectId)?.name ?? "\u672A\u5F52\u5C5E";
          parentSelect.createEl("option", {
            value: parent.id,
            text: state.projectId ? parent.title : `${pName} / ${parent.title}`
          });
        });
        parentSelect.value = state.viewState?.mindmap?.parentTaskId ?? "";
        parentSelect.addEventListener("change", () => {
          const parentTaskId = parentSelect.value || null;
          state.viewState = withMindmapParent(state.viewState, parentTaskId);
          const parent = parentTaskId ? parentOptions.find((t) => t.id === parentTaskId) : void 0;
          if (parent) {
            state.projectId = parent.projectId;
            applyParentSchedule(parent);
            renderPillBar();
          }
        });
      }
      const statusPill = pillBar.createDiv({ cls: "pm-pill-field is-emerald" });
      statusPill.createSpan({ cls: `pm-status-dot is-${state.status ?? "todo"}` });
      const statusSelect = statusPill.createEl("select", { attr: { "aria-label": "\u4EFB\u52A1\u72B6\u6001" } });
      ["todo", "doing", "blocked", "done"].forEach((st) => {
        statusSelect.createEl("option", { value: st, text: statusLabel(st) });
      });
      statusSelect.value = state.status ?? "todo";
      statusSelect.addEventListener("change", () => {
        const nextStatus = statusSelect.value;
        state.status = nextStatus;
        state.viewState = withBoardColumn(state.viewState, nextStatus);
        renderPillBar();
      });
      const prioPill = pillBar.createDiv({ cls: "pm-pill-field is-rose" });
      const flagIcon = prioPill.createSpan({ cls: "pm-btn-icon" });
      (0, import_obsidian10.setIcon)(flagIcon, "flag");
      const prioSelect = prioPill.createEl("select", { attr: { "aria-label": "\u4F18\u5148\u7EA7" } });
      prioSelect.createEl("option", { value: "", text: "\u65E0\u4F18\u5148\u7EA7" });
      [
        ["low", "\u4F4E\u4F18\u5148\u7EA7"],
        ["medium", "\u4E2D\u4F18\u5148\u7EA7"],
        ["high", "\u9AD8\u4F18\u5148\u7EA7"],
        ["urgent", "\u7D27\u6025"]
      ].forEach(([key, label]) => {
        prioSelect.createEl("option", { value: key, text: label });
      });
      prioSelect.value = state.priority ?? "";
      prioSelect.addEventListener("change", () => {
        state.priority = prioSelect.value || void 0;
      });
    };
    const scheduleCard = contentEl.createDiv({ cls: "pm-modal-schedule-card" });
    const dateTimeRow = scheduleCard.createDiv({ cls: "pm-schedule-card-row" });
    dateTimeRow.createSpan({ cls: "pm-schedule-row-label", text: "\u6392\u671F\u4E0E\u65F6\u95F4\u7A97" });
    const dtInputs = dateTimeRow.createDiv({ cls: "pm-schedule-inputs" });
    const datePill = dtInputs.createDiv({ cls: "pm-input-pill" });
    const calIcon = datePill.createSpan({ cls: "pm-btn-icon" });
    (0, import_obsidian10.setIcon)(calIcon, "calendar");
    dateInputEl = datePill.createEl("input", { attr: { type: "date" } });
    dateInputEl.value = state.date;
    if (isOccurrenceEditor) {
      dateInputEl.disabled = true;
    } else {
      dateInputEl.addEventListener("change", () => {
        state.date = dateInputEl.value;
      });
    }
    const timePill = dtInputs.createDiv({ cls: "pm-input-pill" });
    const clockIcon = timePill.createSpan({ cls: "pm-btn-icon" });
    (0, import_obsidian10.setIcon)(clockIcon, "clock");
    startTimeInputEl = timePill.createEl("input", { attr: { type: "time", placeholder: "09:00" } });
    startTimeInputEl.value = state.startTime ?? "";
    startTimeInputEl.addEventListener("change", () => {
      state.startTime = startTimeInputEl.value || void 0;
    });
    timePill.createSpan({ cls: "pm-muted", text: "\u2192" });
    endTimeInputEl = timePill.createEl("input", { attr: { type: "time", placeholder: "10:00" } });
    endTimeInputEl.value = state.endTime ?? "";
    endTimeInputEl.addEventListener("change", () => {
      state.endTime = endTimeInputEl.value || void 0;
    });
    const recurrenceHost = scheduleCard.createDiv({ cls: "pm-recurrence-host" });
    const renderRecurrenceRows = () => {
      recurrenceHost.empty();
      if (isOccurrenceEditor || state.kind === "composite") {
        recurrenceHost.addClass("is-hidden");
        return;
      }
      recurrenceHost.removeClass("is-hidden");
      const modeRow = recurrenceHost.createDiv({ cls: "pm-schedule-card-row" });
      modeRow.createSpan({ cls: "pm-schedule-row-label", text: "\u91CD\u590D\u6A21\u5F0F" });
      const modeSwitch = modeRow.createDiv({ cls: "pm-segmented-control is-compact is-royal" });
      [
        ["single", "\u5355\u6B21\u4EFB\u52A1"],
        ["periodic", "\u6309\u5468\u671F\u91CD\u590D"],
        ["permanent", "\u6C38\u4E45\u91CD\u590D"]
      ].forEach(([modeKey, label]) => {
        const btn = modeSwitch.createEl("button", {
          text: label,
          cls: `pm-segmented-item ${recurrenceMode === modeKey ? "is-active" : ""}`,
          attr: { type: "button" }
        });
        btn.addEventListener("click", () => {
          if (recurrenceMode === modeKey) {
            return;
          }
          recurrenceMode = modeKey;
          if (modeKey === "single") {
            state.recurrence = "daily";
            state.recurrenceCount = SINGLE_TASK_RECURRENCE_COUNT;
            state.recurrenceUntil = null;
            state.consumeRequiresCompletion = false;
          } else if (modeKey === "permanent") {
            state.recurrence = state.recurrence ?? "daily";
            state.recurrenceCount = PERMANENT_RECURRENCE_COUNT;
            state.recurrenceUntil = null;
          } else {
            state.recurrence = state.recurrence ?? "daily";
            if (isPermanentCount(state.recurrenceCount) || (state.recurrenceCount ?? 0) <= SINGLE_TASK_RECURRENCE_COUNT && !state.recurrenceUntil) {
              state.recurrenceCount = defaultCountForRecurrence(state.recurrence);
            }
          }
          renderRecurrenceRows();
        });
      });
      if (recurrenceMode === "single") {
        return;
      }
      const detailRow = recurrenceHost.createDiv({ cls: "pm-schedule-card-row" });
      const detailLeft = detailRow.createDiv({ cls: "pm-schedule-inputs" });
      const freqPill = detailLeft.createDiv({ cls: "pm-input-pill" });
      const freqSelect = freqPill.createEl("select", { attr: { "aria-label": "\u91CD\u590D\u9891\u7387" } });
      ["daily", "weekly", "monthly"].forEach((cycle) => {
        freqSelect.createEl("option", { value: cycle, text: recurrenceLabel(cycle) });
      });
      freqSelect.value = state.recurrence ?? "daily";
      freqSelect.addEventListener("change", () => {
        state.recurrence = freqSelect.value;
      });
      if (recurrenceMode === "periodic") {
        const countPill = detailLeft.createDiv({ cls: "pm-input-pill" });
        countPill.createSpan({ cls: "pm-muted", text: "\u5171" });
        const countInput = countPill.createEl("input", {
          attr: { type: "number", min: "1", placeholder: "\u4E0D\u9650" }
        });
        countInput.value = state.recurrenceCount && !isPermanentCount(state.recurrenceCount) ? String(state.recurrenceCount) : "";
        countInput.addEventListener("input", () => {
          const trimmed = countInput.value.trim();
          if (!trimmed) {
            state.recurrenceCount = null;
            return;
          }
          const parsed = Number(trimmed);
          if (Number.isFinite(parsed) && parsed >= 1) {
            state.recurrenceCount = Math.floor(parsed);
          }
        });
        countPill.createSpan({ cls: "pm-muted", text: "\u6B21" });
        const untilPill = detailLeft.createDiv({ cls: "pm-input-pill" });
        untilPill.createSpan({ cls: "pm-muted", text: "\u622A\u6B62" });
        const untilInput = untilPill.createEl("input", { attr: { type: "date" } });
        untilInput.value = state.recurrenceUntil ?? "";
        untilInput.addEventListener("change", () => {
          state.recurrenceUntil = untilInput.value.trim() || null;
        });
        if (state.recurrenceUntil) {
          const clearUntil = untilPill.createEl("button", {
            cls: "pm-icon-button",
            text: "\xD7",
            attr: { type: "button", title: "\u6E05\u9664\u622A\u6B62\u65E5" }
          });
          clearUntil.addEventListener("click", () => {
            state.recurrenceUntil = null;
            if (!state.recurrenceCount) {
              state.recurrenceCount = defaultCountForRecurrence(state.recurrence);
            }
            renderRecurrenceRows();
          });
        }
      }
      const toggleRow = recurrenceHost.createDiv({ cls: "pm-schedule-card-row" });
      const toggleWrap = toggleRow.createDiv({ cls: "pm-consume-toggle-row" });
      const copy = toggleWrap.createDiv({ cls: "pm-consume-copy" });
      copy.createSpan({
        text: recurrenceMode === "permanent" ? "\u672A\u5B8C\u6210\u81EA\u52A8\u987A\u5EF6\uFF08\u5F80\u671F\u672A\u5B8C\u6210\u5B9E\u4F8B\u81EA\u52A8\u987A\u5EF6\u81F3\u4ECA\u5929\u4E14\u4E0D\u6F0F\u8BB0\uFF09" : "\u6267\u884C\u8DB3\u989D\u6B21\u6570\uFF08\u4EC5\u52FE\u9009\u5B8C\u6210\u624D\u6D88\u8017\u5269\u4F59\u6B21\u6570\uFF0C\u672A\u5B8C\u6210\u81EA\u52A8\u987A\u5EF6\uFF09"
      });
      if (recurrenceMode === "periodic" && this.options.existingTask) {
        const doneOccurrences = this.options.existingTask.occurrenceStates.filter((s) => Boolean(s.completedAt)).length;
        const cap = state.recurrenceCount && !isPermanentCount(state.recurrenceCount) ? state.recurrenceCount : null;
        const remainNote = cap !== null ? ` / ${cap} \u6B21 (\u5269${Math.max(0, cap - doneOccurrences)}\u6B21)` : " \u6B21";
        copy.createSpan({
          cls: "pm-pastel-pill is-emerald pm-tabular",
          text: `\u5DF2\u5B8C\u6210 ${doneOccurrences}${remainNote}`
        });
      }
      const switchLabel = toggleWrap.createEl("label", { cls: "pm-sage-switch" });
      const switchInput = switchLabel.createEl("input", { attr: { type: "checkbox" } });
      switchInput.checked = Boolean(state.consumeRequiresCompletion);
      switchLabel.createSpan({ cls: "pm-sage-switch-track" });
      switchInput.addEventListener("change", () => {
        state.consumeRequiresCompletion = switchInput.checked;
      });
    };
    const subtaskHost = contentEl.createDiv();
    const renderSubtaskSection = () => {
      subtaskHost.empty();
      if (isOccurrenceEditor || state.kind !== "composite") {
        return;
      }
      const editor = subtaskHost.createDiv({ cls: "pm-subtask-editor" });
      const topRow = editor.createDiv({ cls: "pm-subtask-editor-header" });
      topRow.createDiv({
        cls: "pm-muted",
        text: this.options.existingTask ? "\u9636\u6BB5\u5BB9\u5668\u7684\u65F6\u95F4\u8303\u56F4\u3001\u72B6\u6001\u4E0E\u5B8C\u6210\u8FDB\u5EA6\u7531\u6302\u5165\u7684\u5B50\u4EFB\u52A1\u81EA\u52A8\u6C47\u603B\u63A8\u5BFC\u3002" : "\u5148\u4FDD\u5B58\u9636\u6BB5\u5BB9\u5668\uFF0C\u968F\u540E\u5373\u53EF\u5728\u5BB9\u5668\u4E0B\u8FDE\u7EED\u6DFB\u52A0\u5B50\u4EFB\u52A1\u3002"
      });
      if (this.options.existingTask && this.options.onCreateChildTask) {
        const childBtn = topRow.createEl("button", {
          text: "+ \u6DFB\u52A0\u5B50\u4EFB\u52A1",
          cls: "pm-button pm-button-secondary pm-compact-button",
          attr: { type: "button" }
        });
        childBtn.addEventListener("click", () => {
          if (!this.options.existingTask || !this.options.onCreateChildTask) {
            return;
          }
          this.close();
          this.options.onCreateChildTask(this.options.existingTask);
        });
      }
      const childTasks = this.options.childTasks ?? [];
      if (childTasks.length > 0) {
        const attached = editor.createDiv({ cls: "pm-attached-task-list" });
        attached.createDiv({ cls: "pm-muted", text: `\u5DF2\u6302\u5165\u5B50\u4EFB\u52A1\uFF08${childTasks.length}\uFF09` });
        renderAttachedCompositeTaskCards(attached, {
          tasks: childTasks,
          onEditTask: this.options.onOpenChildTask ? (task) => {
            this.close();
            this.options.onOpenChildTask?.(task);
          } : void 0
        });
      }
    };
    renderPillBar();
    renderRecurrenceRows();
    renderSubtaskSection();
    const footer = contentEl.createDiv({ cls: "pm-modal-actions" });
    const leftActions = footer.createDiv({ cls: "pm-modal-actions-secondary" });
    const rightActions = footer.createDiv({ cls: "pm-modal-actions-primary" });
    if (this.options.onDelete && this.options.existingTask) {
      if (this.options.allowSingleDelete) {
        const delSingle = leftActions.createEl("button", {
          text: "\u5220\u9664\u672C\u6B21\u5B9E\u4F8B",
          cls: "pm-button pm-button-danger pm-compact-button",
          attr: { type: "button" }
        });
        delSingle.addEventListener("click", async () => {
          await this.options.onDelete?.("single");
          this.close();
        });
        if (isMultiSeries) {
          const delSeries = leftActions.createEl("button", {
            text: "\u5220\u9664\u4EFB\u52A1\u7CFB\u5217",
            cls: "pm-button pm-button-danger pm-compact-button",
            attr: { type: "button" }
          });
          delSeries.addEventListener("click", async () => {
            await this.options.onDelete?.("series");
            this.close();
          });
        }
      } else {
        const delBtn = leftActions.createEl("button", {
          text: isMultiSeries ? "\u5220\u9664\u4EFB\u52A1\u7CFB\u5217" : state.kind === "composite" ? "\u5220\u9664\u9636\u6BB5\u5BB9\u5668" : "\u5220\u9664\u4EFB\u52A1",
          cls: "pm-button pm-button-danger pm-compact-button",
          attr: { type: "button" }
        });
        delBtn.addEventListener("click", async () => {
          await this.options.onDelete?.("series");
          this.close();
        });
      }
    }
    if (this.options.onCompleteSeries && isMultiSeries) {
      const endSeriesBtn = leftActions.createEl("button", {
        text: isOccurrenceEditor ? "\u5230\u672C\u6B21\u4E3A\u6B62\u7ED3\u675F\u7CFB\u5217" : "\u63D0\u524D\u7ED3\u675F\u7CFB\u5217",
        cls: "pm-button pm-button-ghost pm-compact-button",
        attr: { type: "button" }
      });
      endSeriesBtn.addEventListener("click", async () => {
        await this.options.onCompleteSeries?.();
        this.close();
      });
    }
    if (isOccurrenceEditor && this.options.onOpenSeriesEditor) {
      const openSeriesBtn = rightActions.createEl("button", {
        text: "\u7F16\u8F91\u6574\u6761\u7CFB\u5217",
        cls: "pm-button pm-button-secondary",
        attr: { type: "button" }
      });
      openSeriesBtn.addEventListener("click", () => {
        this.close();
        this.options.onOpenSeriesEditor?.();
      });
    }
    const cancelBtn = rightActions.createEl("button", {
      text: "\u53D6\u6D88",
      cls: "pm-button pm-button-secondary",
      attr: { type: "button" }
    });
    cancelBtn.addEventListener("click", () => this.close());
    const saveBtn = rightActions.createEl("button", {
      text: isOccurrenceEditor ? "\u4FDD\u5B58\u672C\u6B21" : this.options.existingTask ? "\u4FDD\u5B58\u4FEE\u6539" : "\u4FDD\u5B58\u4EFB\u52A1",
      cls: "pm-button pm-button-primary",
      attr: { type: "button" }
    });
    saveBtn.addEventListener("click", async () => {
      try {
        await this.options.onSubmit(state, isOccurrenceEditor ? "occurrence" : "series");
        this.close();
      } catch (error) {
        new import_obsidian10.Notice(error instanceof Error ? error.message : "\u4FDD\u5B58\u5931\u8D25");
      }
    });
  }
};
function defaultCountForRecurrence(recurrence) {
  if (recurrence === "weekly") {
    return 4;
  }
  if (recurrence === "monthly") {
    return 3;
  }
  return 5;
}
function cloneTaskInputViewState(viewState) {
  if (!viewState) {
    return void 0;
  }
  return {
    board: viewState.board ? { ...viewState.board } : void 0,
    gantt: viewState.gantt ? { ...viewState.gantt, dependencyIds: [...viewState.gantt.dependencyIds ?? []] } : void 0,
    mindmap: viewState.mindmap ? { ...viewState.mindmap } : void 0
  };
}
function withMindmapParent(viewState, parentTaskId) {
  return {
    ...viewState ?? {},
    mindmap: {
      ...viewState?.mindmap ?? {},
      parentTaskId,
      childOrder: viewState?.mindmap?.childOrder ?? Date.now(),
      expanded: viewState?.mindmap?.expanded ?? true
    }
  };
}
function withBoardColumn(viewState, status) {
  return {
    ...viewState ?? {},
    board: {
      columnId: status,
      order: viewState?.board?.order ?? Date.now()
    }
  };
}
function resolveRecurrenceMode(state) {
  if (isPermanentCount(state.recurrenceCount)) {
    return "permanent";
  }
  if ((state.recurrence ?? "daily") === "daily" && (state.recurrenceCount ?? SINGLE_TASK_RECURRENCE_COUNT) <= SINGLE_TASK_RECURRENCE_COUNT && !state.recurrenceUntil) {
    return "single";
  }
  return "periodic";
}

// src/components/textEntryModal.ts
var import_obsidian11 = require("obsidian");
var TextEntryModal = class extends import_obsidian11.Modal {
  constructor(app, options) {
    super(app);
    this.options = options;
  }
  onOpen() {
    const { contentEl } = this;
    contentEl.empty();
    contentEl.addClass("pm-modal");
    applyPmThemeMode(contentEl, { uiThemeMode: this.options.uiThemeMode ?? "obsidian" });
    contentEl.createEl("h2", { text: this.options.title });
    if (this.options.description) {
      contentEl.createDiv({ cls: "pm-muted", text: this.options.description });
    }
    const textarea = contentEl.createEl("textarea", {
      cls: "pm-text-entry",
      placeholder: this.options.placeholder ?? ""
    });
    textarea.value = this.options.initialValue ?? "";
    textarea.focus();
    textarea.select();
    const footer = contentEl.createDiv({ cls: "pm-modal-actions" });
    new import_obsidian11.ButtonComponent(footer).setButtonText(this.options.confirmText ?? "\u4FDD\u5B58").setCta().onClick(async () => {
      try {
        await this.options.onSubmit(textarea.value);
        this.close();
      } catch (error) {
        new import_obsidian11.Notice(error instanceof Error ? error.message : "\u4FDD\u5B58\u5931\u8D25");
      }
    });
    new import_obsidian11.ButtonComponent(footer).setButtonText("\u53D6\u6D88").onClick(() => this.close());
  }
};

// src/views/overview/daylightDashboard.ts
var import_obsidian13 = require("obsidian");

// src/components/dayTasksModal.ts
var import_obsidian12 = require("obsidian");
var DayTasksModal = class extends import_obsidian12.Modal {
  constructor(app, options) {
    super(app);
    this.options = options;
  }
  onOpen() {
    const { contentEl } = this;
    contentEl.empty();
    contentEl.addClass("pm-modal");
    applyPmThemeMode(contentEl, { uiThemeMode: this.options.uiThemeMode ?? "obsidian" });
    contentEl.createEl("h2", { text: this.options.date });
    contentEl.createEl("div", { cls: "pm-muted", text: `\u76F8\u5173\u4EFB\u52A1 ${this.options.tasks.length} \u6761` });
    if (this.options.tasks.length === 0) {
      contentEl.createDiv({ cls: "pm-empty", text: "\u5F53\u5929\u6CA1\u6709\u76F8\u5173\u4EFB\u52A1\u3002" });
      return;
    }
    const list = contentEl.createDiv({ cls: "pm-task-list" });
    this.options.tasks.forEach((task) => {
      const row = list.createDiv({ cls: "pm-task-row" });
      const copy = row.createDiv({ cls: "pm-task-copy" });
      copy.createEl("div", { text: `${task.completed ? "\u2713" : "\u25CB"} ${task.title}`, cls: `pm-task-title ${task.completed ? "is-complete" : ""}` });
      const meta = copy.createDiv({ cls: "pm-task-meta" });
      meta.createSpan({ text: task.startTime && task.endTime ? `${task.startTime} - ${task.endTime}` : "\u672A\u6392\u671F" });
      meta.createSpan({ text: recurrenceLabel(task.recurrence) });
      meta.createSpan({ text: this.options.getProject(task.projectId)?.name ?? "\u672A\u5F52\u5C5E\u9879\u76EE" });
    });
  }
};

// src/views/overview/daylightDashboard.ts
var SHORT_WEEKDAYS = ["\u4E00", "\u4E8C", "\u4E09", "\u56DB", "\u4E94", "\u516D", "\u65E5"];
var HEATMAP_ROW_LABELS = ["\u4E00", "\u4E8C", "\u4E09", "\u56DB", "\u4E94", "\u516D", "\u65E5"];
var HEATMAP_MONTH_LABELS = ["1\u6708", "2\u6708", "3\u6708", "4\u6708", "5\u6708", "6\u6708", "7\u6708", "8\u6708", "9\u6708", "10\u6708", "11\u6708", "12\u6708"];
function renderDaylightTopDashboard(container, occurrences, cb) {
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
  const pct = totalSteps === 0 ? 0 : Math.round(completedSteps / totalSteps * 100);
  const pctPrecise = totalSteps === 0 ? "0%" : `${(completedSteps / totalSteps * 100).toFixed(1).replace(/\.0$/, "")}%`;
  const grid = container.createDiv({ cls: "pm-g-top-dashboard" });
  const leftCard = grid.createDiv({ cls: "pm-g-dash-card" });
  const dateHead = leftCard.createDiv({ cls: "pm-g-date-head" });
  const dateCopy = dateHead.createDiv();
  dateCopy.createEl("h2", {
    cls: "pm-g-date-title",
    text: `${month}\u6708${day}\u65E5 ${weekday}`
  });
  dateCopy.createDiv({
    cls: "pm-g-date-sub pm-tabular",
    text: cb.selectedDateKey === todayKey ? `\u4ECA\u5929\u5171\u6709 ${dayExecTasks.length} \u9879\u4EFB\u52A1` : `${cb.selectedDateKey} \u5171\u6392\u671F ${dayExecTasks.length} \u9879\u4EFB\u52A1`
  });
  const navActions = dateHead.createDiv({ cls: "pm-inline-actions" });
  const eyeBtn = navActions.createEl("button", {
    cls: `pm-icon-button ${cb.showCompletedTasks ? "is-active" : ""}`,
    attr: {
      type: "button",
      title: cb.showCompletedTasks ? "\u9690\u85CF\u5DF2\u5B8C\u6210\u4EFB\u52A1" : "\u663E\u793A\u5DF2\u5B8C\u6210\u4EFB\u52A1",
      "aria-label": "\u5207\u6362\u663E\u793A\u5DF2\u5B8C\u6210"
    }
  });
  (0, import_obsidian13.setIcon)(eyeBtn, cb.showCompletedTasks ? "eye" : "eye-off");
  eyeBtn.addEventListener("click", () => void cb.onToggleShowCompleted());
  const prevBtn = navActions.createEl("button", {
    cls: "pm-icon-button",
    attr: { type: "button", title: "\u4E0A\u4E00\u5468", "aria-label": "\u4E0A\u4E00\u5468" }
  });
  (0, import_obsidian13.setIcon)(prevBtn, "chevron-left");
  prevBtn.addEventListener("click", () => cb.onShiftWeek(-7));
  if (cb.selectedDateKey !== todayKey) {
    const todayBtn = navActions.createEl("button", {
      text: "\u4ECA",
      cls: "pm-button pm-xs-button",
      attr: { type: "button", title: "\u56DE\u5230\u4ECA\u5929" }
    });
    todayBtn.addEventListener("click", () => cb.onShiftWeek("today"));
  }
  const nextBtn = navActions.createEl("button", {
    cls: "pm-icon-button",
    attr: { type: "button", title: "\u4E0B\u4E00\u5468", "aria-label": "\u4E0B\u4E00\u5468" }
  });
  (0, import_obsidian13.setIcon)(nextBtn, "chevron-right");
  nextBtn.addEventListener("click", () => cb.onShiftWeek(7));
  const bottomRow = leftCard.createDiv({ cls: "pm-g-progress-And-rings" });
  const mainProg = bottomRow.createDiv({ cls: "pm-g-main-progress" });
  mainProg.createDiv({ cls: "pm-progress-track is-md" }).createDiv({
    cls: "pm-progress-fill",
    attr: { style: `width: ${pct}%` }
  });
  mainProg.createDiv({
    cls: "pm-g-main-progress-text pm-tabular",
    text: `${completedSteps} / ${totalSteps} \u5DF2\u5B8C\u6210 (${pctPrecise})`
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
        title: `${key}\uFF08\u5468${SHORT_WEEKDAYS[idx]}\uFF09\uFF1A\u5B8C\u6210 ${done} / ${items.length} \u9879`
      }
    });
    renderMiniDayRing(btn, ratio);
    btn.createSpan({ cls: "pm-g-ring-day-label", text: SHORT_WEEKDAYS[idx] });
    btn.addEventListener("click", () => cb.onSelectDate(key));
  });
  const rightCard = grid.createDiv({ cls: "pm-g-dash-card" });
  const trendTop = rightCard.createDiv({ cls: "pm-g-trend-top" });
  trendTop.createSpan({ cls: "pm-g-trend-title", text: "\u8FD1\u671F\u6BCF\u65E5\u6253\u5361\u8D8B\u52BF" });
  const widgetControls = trendTop.createDiv({ cls: "pm-inline-actions" });
  if (cb.desktopTimelineOpen) {
    if (cb.desktopTimelineClickThrough) {
      const unlockBtn = widgetControls.createEl("button", {
        text: "\u89E3\u9664\u7A7F\u900F",
        cls: "pm-button pm-button-primary pm-xs-button",
        attr: { type: "button", title: "\u6062\u590D\u684C\u9762\u60AC\u6D6E\u65F6\u95F4\u7EBF\u9F20\u6807\u4EA4\u4E92" }
      });
      unlockBtn.addEventListener("click", () => cb.onUnlockDesktopTimelineClickThrough());
    }
    const closeBtn = widgetControls.createEl("button", {
      text: "\u5173\u95ED\u684C\u9762\u7A97",
      cls: "pm-button pm-xs-button",
      attr: { type: "button" }
    });
    closeBtn.addEventListener("click", () => void cb.onCloseDesktopTimeline());
  } else {
    const pinBtn = widgetControls.createEl("button", {
      cls: "pm-button pm-xs-button",
      attr: { type: "button", title: "\u5F39\u51FA\u72EC\u7ACB\u684C\u9762\u4ECA\u65E5\u65F6\u95F4\u7EBF\u60AC\u6D6E\u5C0F\u7EC4\u4EF6" }
    });
    const pinIcon = pinBtn.createSpan({ cls: "pm-btn-icon" });
    (0, import_obsidian13.setIcon)(pinIcon, "pin");
    pinBtn.createSpan({ text: "\u9489\u5230\u684C\u9762" });
    pinBtn.addEventListener("click", () => void cb.onOpenDesktopTimeline());
  }
  const trendBody = rightCard.createDiv({ cls: "pm-g-trend-body" });
  renderEmeraldBarSparkline(trendBody, occurrences);
  const weekRate = weekTotal === 0 ? 0 : Math.round(weekDone / weekTotal * 100);
  renderMiniHeatmapTrigger(trendBody, occurrences, weekRate, cb.heatmapExpanded, cb.onToggleHeatmap);
}
function renderDaylightHeatmapDrawer(container, occurrences, app, getProject, onClose, uiThemeMode) {
  const drawer = container.createDiv({ cls: "pm-g-heatmap-drawer" });
  const head = drawer.createDiv({ cls: "pm-g-heatmap-drawer-head" });
  const totalYearDone = occurrences.filter((t) => Boolean(t.completed && t.completedAt)).length;
  head.createEl("h3", { text: `\u8FD1 365 \u5929\u6253\u5361\u8D21\u732E\u70ED\u529B\u56FE\uFF08\u7D2F\u8BA1\u5B8C\u6210 ${totalYearDone} \u6B21\uFF09` });
  const closeBtn = head.createEl("button", {
    cls: "pm-icon-button",
    attr: { type: "button", title: "\u6536\u8D77\u70ED\u529B\u56FE", "aria-label": "\u6536\u8D77\u70ED\u529B\u56FE" }
  });
  (0, import_obsidian13.setIcon)(closeBtn, "chevron-up");
  closeBtn.addEventListener("click", onClose);
  renderFullEmeraldHeatmap(drawer, occurrences, app, getProject, uiThemeMode);
}
function renderMiniWeekRingsStrip(container, weekAnchor, projectTasksOccurrences) {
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
      attr: { title: `${key}\uFF1A\u5B8C\u6210 ${done}/${items.length}` }
    });
    renderMiniDayRing(col, ratio);
    col.createSpan({ cls: "pm-g-ring-day-label", text: labels[idx] });
  });
}
function renderMiniDayRing(container, ratio) {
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
function renderEmeraldBarSparkline(container, occurrences) {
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
      attr: { title: `${item.key}\uFF1A\u5B8C\u6210 ${item.completed} \u9879\uFF08\u8BA1\u5212 ${item.planned} \u9879\uFF09` }
    });
    const heightPct = item.completed === 0 ? 8 : Math.max(14, Math.round(item.completed / maxVal * 100));
    col.createDiv({
      cls: `pm-g-bar-fill ${item.completed === 0 ? "is-zero" : ""}`,
      attr: { style: `height: ${heightPct}%` }
    });
  });
}
function renderMiniHeatmapTrigger(container, occurrences, weekRate, isOpen, onToggle) {
  const counts = /* @__PURE__ */ new Map();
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
      title: isOpen ? "\u70B9\u51FB\u6536\u8D77 365 \u5929\u5B8C\u6574\u70ED\u529B\u56FE" : "\u70B9\u51FB\u5C55\u5F00 365 \u5929\u5B8C\u6574\u70ED\u529B\u56FE"
    }
  });
  const grid = btn.createDiv({ cls: "pm-g-mini-heat-grid" });
  days.forEach((k) => {
    const lv = heatLevel(counts.get(k) ?? 0, max);
    grid.createSpan({ cls: `pm-g-mini-heat-cell level-${lv}` });
  });
  btn.createSpan({
    cls: "pm-g-mini-heat-caption pm-tabular",
    text: `\u672C\u5468\u5B8C\u6210\u7387 ${weekRate}%`
  });
  btn.addEventListener("click", onToggle);
}
function renderFullEmeraldHeatmap(container, tasks, app, getProject, uiThemeMode) {
  const today = now();
  const todayKey = toDateKey(today);
  const counts = /* @__PURE__ */ new Map();
  tasks.forEach((task) => {
    if (!task.completed || !task.completedAt) {
      return;
    }
    const key = task.completedAt.slice(0, 10);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  });
  const startDate = startOfWeek(addDays(today, -364));
  const totalDays = Math.round((today.getTime() - startDate.getTime()) / (24 * 60 * 60 * 1e3)) + 1;
  const weekCount = Math.ceil(totalDays / 7);
  const dailyStats = /* @__PURE__ */ new Map();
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
  const columns = [];
  for (let week = 0; week < weekCount; week++) {
    const column = [];
    for (let day = 0; day < 7; day++) {
      const date = addDays(startDate, week * 7 + day);
      const key = toDateKey(date);
      column.push(dailyStats.has(key) ? { key, date } : null);
    }
    columns.push(column);
  }
  const monthLabels = [];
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
    const label = nextMonthIdx < monthLabels.length && monthLabels[nextMonthIdx].colIndex === col ? monthLabels[nextMonthIdx++].label : "";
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
          "aria-label": `${cell.key}: ${count} \u4E2A\u5B8C\u6210\u4EFB\u52A1`
        }
      });
      el.title = `${cell.key}: ${count} \u4E2A\u5B8C\u6210\u4EFB\u52A1`;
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
  legend.createSpan({ text: "\u5C11" });
  [0, 1, 2, 3, 4].forEach((level) => legend.createSpan({ cls: `pm-contribution-level-swatch level-${level}` }));
  legend.createSpan({ text: "\u591A" });
}
function heatLevel(count, maxCount) {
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

// src/views/overview/swimlaneBoard.ts
var import_obsidian14 = require("obsidian");
function renderDaylightSwimlanes(container, dayItems, cb) {
  const isTodaySelected = cb.selectedDateKey === cb.todayDateKey;
  const currentMinute = getCurrentTimeMinutes();
  const morningCards = [];
  const afternoonCards = [];
  const eveningCards = [];
  const backlogCards = [];
  const overdueMorningTasks = [];
  const routeByStart = (card, isAttentionOnly) => {
    if (isAttentionOnly || card.startMinutes === null) {
      backlogCards.push(card);
      return;
    }
    if (card.startMinutes < 12 * 60) {
      morningCards.push(card);
    } else if (card.startMinutes < 18 * 60) {
      afternoonCards.push(card);
    } else {
      eveningCards.push(card);
    }
  };
  dayItems.forEach((entry) => {
    const parentOcc = entry.occurrence;
    const project = cb.getProject(parentOcc.projectId);
    if (parentOcc.kind === "simple") {
      const done = parentOcc.completed || parentOcc.status === "done";
      if (done && !cb.showCompletedTasks) {
        return;
      }
      const startMin = parseTimeToMinutes(parentOcc.startTime);
      const isAttention = !done && isAttentionOccurrence(parentOcc);
      if (isTodaySelected && !done && isActionableOccurrence(parentOcc) && startMin !== null && startMin < 12 * 60 && isOccurrenceOverdue(parentOcc, cb.todayDateKey, currentMinute)) {
        overdueMorningTasks.push(parentOcc);
      }
      routeByStart(
        {
          kind: "flat",
          occurrence: parentOcc,
          categoryLabel: project?.name || parentOcc.tags[0] || "",
          startMinutes: startMin
        },
        isAttention
      );
      return;
    }
    const visibleChildren = cb.showCompletedTasks ? entry.childOccurrences : entry.childOccurrences.filter((c) => !(c.completed || c.status === "done"));
    if (entry.childOccurrences.length === 0) {
      backlogCards.push({
        kind: "grouped",
        container: parentOcc,
        children: [],
        categoryLabel: project?.name || "\u9636\u6BB5\u5BB9\u5668",
        startMinutes: null
      });
      return;
    }
    if (visibleChildren.length === 0) {
      return;
    }
    if (cb.flattenSingleChildContainers || visibleChildren.length === 1) {
      visibleChildren.forEach((child) => {
        const childDone = child.completed || child.status === "done";
        const startMin = parseTimeToMinutes(child.startTime);
        const isAttention = !childDone && isAttentionOccurrence(child);
        if (isTodaySelected && !childDone && isActionableOccurrence(child) && startMin !== null && startMin < 12 * 60 && isOccurrenceOverdue(child, cb.todayDateKey, currentMinute)) {
          overdueMorningTasks.push(child);
        }
        routeByStart(
          {
            kind: "flat",
            occurrence: child,
            categoryLabel: parentOcc.title || project?.name || "",
            startMinutes: startMin
          },
          isAttention
        );
      });
    } else {
      const sortedChildren = [...visibleChildren].sort(compareWeekTasks);
      const firstStart = parseTimeToMinutes(sortedChildren[0]?.startTime ?? parentOcc.startTime);
      const allAttention = sortedChildren.every((c) => !(c.completed || c.status === "done") && isAttentionOccurrence(c));
      sortedChildren.forEach((child) => {
        const childDone = child.completed || child.status === "done";
        const sm = parseTimeToMinutes(child.startTime);
        if (isTodaySelected && !childDone && isActionableOccurrence(child) && sm !== null && sm < 12 * 60 && isOccurrenceOverdue(child, cb.todayDateKey, currentMinute)) {
          overdueMorningTasks.push(child);
        }
      });
      routeByStart(
        {
          kind: "grouped",
          container: parentOcc,
          children: sortedChildren,
          categoryLabel: project?.name || "\u7EC4\u5408\u9636\u6BB5",
          startMinutes: firstStart
        },
        allAttention
      );
    }
  });
  const sortLane = (list) => list.sort((a, b) => (a.startMinutes ?? 9999) - (b.startMinutes ?? 9999));
  sortLane(morningCards);
  sortLane(afternoonCards);
  sortLane(eveningCards);
  const activeZone = !isTodaySelected ? null : currentMinute < 12 * 60 ? "morning" : currentMinute < 18 * 60 ? "afternoon" : "evening";
  const board = container.createDiv({ cls: "pm-g-swimlanes" });
  renderSwimlaneColumn(board, {
    stripeClass: "pm-top-stripe-blue",
    pillClass: "is-morning",
    title: "\u{1F305} \u4E0A\u5348\u653B\u575A (08:00 - 12:00)",
    isActiveZone: activeZone === "morning",
    cards: morningCards,
    emptyText: "\u4E0A\u5348\u6682\u65E0\u6392\u671F\u4EFB\u52A1",
    defaultStartTime: "09:00",
    defaultEndTime: "09:45",
    defaultStatus: "doing",
    overdueActionCount: overdueMorningTasks.length,
    onPostponeOverdue: () => cb.onPostponeOverdueTasks(overdueMorningTasks),
    cb
  });
  renderSwimlaneColumn(board, {
    stripeClass: "pm-top-stripe-emerald",
    pillClass: "is-afternoon",
    title: "\u2600\uFE0F \u4E0B\u5348\u4E13\u6CE8 (12:00 - 18:00)",
    isActiveZone: activeZone === "afternoon",
    cards: afternoonCards,
    emptyText: "\u4E0B\u5348\u6682\u65E0\u6392\u671F\u4EFB\u52A1",
    defaultStartTime: "14:00",
    defaultEndTime: "15:00",
    defaultStatus: "doing",
    overdueActionCount: 0,
    cb
  });
  renderSwimlaneColumn(board, {
    stripeClass: "pm-top-stripe-violet",
    pillClass: "is-evening",
    title: "\u{1F319} \u665A\u95F4\u51B2\u523A (18:00 - 23:00)",
    isActiveZone: activeZone === "evening",
    cards: eveningCards,
    emptyText: "\u665A\u95F4\u6682\u65E0\u51B2\u523A\u4EFB\u52A1",
    defaultStartTime: "19:30",
    defaultEndTime: "20:15",
    defaultStatus: "doing",
    overdueActionCount: 0,
    cb
  });
  renderSwimlaneColumn(board, {
    stripeClass: "pm-top-stripe-amber",
    pillClass: "is-backlog",
    title: `\u{1F4CC} \u7559\u610F / \u5F85\u6392\u671F (${backlogCards.length})`,
    isActiveZone: false,
    cards: backlogCards,
    emptyText: "\u6CA1\u6709\u5F85\u529E\u3001\u963B\u585E\u6216\u672A\u6392\u671F\u9879",
    defaultStartTime: void 0,
    defaultEndTime: void 0,
    defaultStatus: "todo",
    overdueActionCount: 0,
    showBottomAddButton: true,
    cb
  });
}
function renderSwimlaneColumn(board, opts) {
  const lane = board.createDiv({
    cls: `pm-g-lane ${opts.stripeClass} ${opts.isActiveZone ? "is-active-zone" : ""}`.trim()
  });
  const head = lane.createDiv({ cls: "pm-g-lane-head" });
  head.createSpan({ cls: `pm-g-lane-pill ${opts.pillClass}`, text: opts.title });
  if (opts.overdueActionCount > 0 && opts.onPostponeOverdue) {
    const postponeBtn = head.createEl("button", {
      text: "\u4E00\u952E\u987A\u5EF6\u903E\u671F",
      cls: "pm-button pm-xs-button",
      attr: {
        type: "button",
        title: `\u5C06\u4E0A\u5348 ${opts.overdueActionCount} \u9879\u5DF2\u8FC7\u65F6\u6BB5\u7684\u672A\u5B8C\u6210\u4EFB\u52A1\u987A\u5EF6\u81F3\u4ECA\u65E5\u540E\u7EED\u7A7A\u95F2\u65F6\u6BB5`
      }
    });
    postponeBtn.addEventListener("click", () => void opts.onPostponeOverdue?.());
  }
  const cardsWrap = lane.createDiv({ cls: "pm-g-lane-cards" });
  if (opts.cards.length === 0) {
    cardsWrap.createDiv({ cls: "pm-g-lane-empty", text: opts.emptyText });
  } else {
    opts.cards.forEach((item) => {
      if (item.kind === "flat") {
        renderFlatSwimlaneCard(cardsWrap, item, opts.cb);
      } else {
        renderGroupedSwimlaneCard(cardsWrap, item, opts.cb);
      }
    });
  }
  if (opts.showBottomAddButton) {
    const addBtn = lane.createEl("button", {
      text: "+ \u6DFB\u52A0\u65B0\u4EFB\u52A1",
      cls: "pm-button pm-button-ghost pm-compact-button",
      attr: { type: "button" }
    });
    addBtn.addEventListener("click", () => {
      opts.cb.onOpenCreateTask("\u65B0\u589E\u4EFB\u52A1", opts.cb.projects, {
        title: "",
        description: "",
        date: opts.cb.selectedDateKey,
        startTime: opts.defaultStartTime,
        endTime: opts.defaultEndTime,
        status: opts.defaultStatus,
        tags: [],
        recurrence: "daily",
        recurrenceCount: SINGLE_TASK_RECURRENCE_COUNT,
        completed: false
      });
    });
  }
}
function renderFlatSwimlaneCard(container, item, cb) {
  const occ = item.occurrence;
  const seriesTask = cb.getTask(occ.taskId);
  const isTodaySelected = cb.selectedDateKey === cb.todayDateKey;
  const currentMinute = getCurrentTimeMinutes();
  const isComplete = occ.completed || occ.status === "done";
  const isCurrent = isTodaySelected && !isComplete && isOccurrenceInCurrentWindow(occ, currentMinute);
  const card = container.createDiv({
    cls: `pm-g-task-card ${isCurrent ? "is-current" : ""} ${isComplete ? "is-complete" : ""}`.trim()
  });
  const top = card.createDiv({ cls: "pm-g-card-top" });
  const left = top.createDiv({ cls: "pm-g-card-check-title" });
  const check = left.createEl("input", {
    type: "checkbox",
    cls: "pm-square-check"
  });
  check.checked = isComplete;
  check.addEventListener("change", async () => {
    try {
      await cb.onToggleOccurrenceCompletion(occ.taskId, occ.date, check.checked);
    } catch (error) {
      check.checked = !check.checked;
      new import_obsidian14.Notice(error instanceof Error ? error.message : "\u66F4\u65B0\u5931\u8D25");
    }
  });
  const titleBtn = left.createEl("button", {
    cls: "pm-g-card-title",
    text: occ.title,
    attr: { type: "button", title: occ.title }
  });
  titleBtn.addEventListener("click", () => cb.onOpenEditOccurrence(occ));
  if (occ.startTime) {
    top.createSpan({
      cls: "pm-g-card-time pm-tabular",
      text: isCurrent && occ.endTime ? `${occ.startTime}-${occ.endTime}` : occ.startTime
    });
  }
  const footer = card.createDiv({ cls: "pm-g-card-footer" });
  const tags = footer.createDiv({ cls: "pm-g-card-tags" });
  if (isCurrent) {
    tags.createSpan({ cls: "pm-pastel-pill is-amber", text: "\u{1F525} \u8FDB\u884C\u4E2D" });
  } else if (!isComplete && occ.status === "blocked") {
    tags.createSpan({ cls: "pm-pastel-pill is-amber", text: statusLabel("blocked") });
  } else if (!isComplete && occ.status === "todo") {
    tags.createSpan({ cls: "pm-pastel-pill is-slate", text: statusLabel("todo") });
  }
  const catText = shortCategoryLabel(item.categoryLabel);
  if (catText) {
    const tone = resolvePastelTone(item.categoryLabel);
    tags.createSpan({
      cls: `pm-pastel-pill is-${tone}`,
      text: catText,
      attr: { title: item.categoryLabel }
    });
  }
  const stepText = occurrenceExecutionLabel(occ, seriesTask);
  if (stepText) {
    footer.createSpan({ cls: "pm-g-card-step-hint pm-tabular", text: stepText });
  }
}
function renderGroupedSwimlaneCard(container, item, cb) {
  const occ = item.container;
  const seriesTask = cb.getTask(occ.taskId);
  const progress = summarizeOccurrenceDisplay(occ, item.children);
  const card = container.createDiv({
    cls: `pm-g-task-card ${progress.completed ? "is-complete" : ""}`.trim()
  });
  const top = card.createDiv({ cls: "pm-g-card-top" });
  const left = top.createDiv({ cls: "pm-g-card-check-title" });
  left.createSpan({ cls: `pm-square-mark ${progress.completed ? "is-done" : ""}` });
  const titleBtn = left.createEl("button", {
    cls: "pm-g-card-title",
    text: occ.title,
    attr: { type: "button" }
  });
  titleBtn.addEventListener("click", () => {
    if (isSyntheticCompositeOccurrence(occ) && seriesTask) {
      cb.onOpenEditSeries(seriesTask);
    } else {
      cb.onOpenEditOccurrence(occ);
    }
  });
  top.createSpan({
    cls: "pm-g-card-time pm-tabular",
    text: item.children.length === 0 ? "\u7A7A\u5BB9\u5668" : `${progress.completedSteps}/${progress.totalSteps}`
  });
  if (item.children.length > 0) {
    const childList = card.createDiv({ cls: "pm-g-card-children" });
    item.children.forEach((child) => {
      const done = child.completed || child.status === "done";
      const row = childList.createDiv({ cls: "pm-g-child-line" });
      const rowLeft = row.createDiv({ cls: "pm-g-child-left" });
      const check = rowLeft.createEl("input", { type: "checkbox", cls: "pm-square-check" });
      check.checked = done;
      check.addEventListener("change", async () => {
        try {
          await cb.onToggleOccurrenceCompletion(child.taskId, child.date, check.checked);
        } catch {
          check.checked = !check.checked;
        }
      });
      const btn = rowLeft.createEl("button", {
        cls: "pm-plain-btn",
        text: child.title,
        attr: { type: "button" }
      });
      if (done) {
        btn.style.textDecoration = "line-through";
      }
      btn.addEventListener("click", () => cb.onOpenEditOccurrence(child));
      if (child.startTime) {
        row.createSpan({ cls: "pm-g-card-time pm-tabular", text: child.startTime });
      }
    });
  }
}

// src/views/overview/activityPanel.ts
function renderActivityTabContent(container, occurrences, projects, seriesTasks, cb) {
  const todayKey = toDateKey(now());
  const shell = container.createDiv({ cls: "pm-g-overview" });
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
  if (cb.heatmapExpanded) {
    renderDaylightHeatmapDrawer(shell, occurrences, cb.app, cb.getProject, cb.onToggleHeatmap, cb.uiThemeMode);
  }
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

// src/views/overview/projectGantt.ts
var import_obsidian15 = require("obsidian");
var GANTT_ROW_HEIGHT = 72;
var GANTT_HEADER_HEIGHT = 60;
var GANTT_LEFT_WIDTH = 340;
var GANTT_MIN_ZOOM = 0.4;
var GANTT_MAX_ZOOM = 2;
var GANTT_ZOOM_STEP = 0.1;
var ProjectGanttController = class {
  constructor() {
    this.scale = null;
    this.zoom = 0.75;
    this.projectId = null;
    this.dataSignature = "";
    this.scrollLeft = 0;
    this.pendingAnchor = null;
    this.pendingFocus = null;
  }
  render(container, project, containerTasks, childrenByParent, cb) {
    const items = containerTasks.map((task) => {
      const childTasks = childrenByParent.get(task.id) ?? [];
      const range = containerDateRange(task, childTasks);
      const childProgress = aggregateTasksProgress(childTasks);
      const progress = childProgress.total === 0 ? 0 : Math.round(childProgress.completed / childProgress.total * 100);
      return {
        task,
        childTasks,
        effectiveStatus: resolveTaskEffectiveStatus(task, childTasks),
        effectivePriority: resolveTaskEffectivePriority(task, childTasks),
        startDate: range.startDate,
        endDate: range.endDate,
        progress
      };
    }).sort(
      (a, b) => a.task.viewState.gantt.rowOrder - b.task.viewState.gantt.rowOrder || a.startDate.localeCompare(b.startDate) || compareSeriesTasks2(a.task, b.task)
    );
    const card = container.createDiv({ cls: "pm-gantt-card" });
    if (items.length === 0) {
      const empty = card.createDiv({ cls: "pm-empty-card" });
      empty.createEl("strong", { text: "\u5F53\u524D\u9879\u76EE\u6682\u65E0\u7EC4\u5408\u5BB9\u5668" });
      empty.createDiv({ cls: "pm-muted", text: "\u7518\u7279\u56FE\u6309\u7EC4\u5408\u4EFB\u52A1\uFF08\u9636\u6BB5\u5BB9\u5668\uFF09\u6C47\u603B\u6302\u5165\u5B50\u4EFB\u52A1\u7684\u65F6\u95F4\u8DE8\u5EA6\u4E0E\u5B8C\u6210\u5EA6\u3002" });
      const addBtn = empty.createEl("button", { text: "+ \u65B0\u589E\u7EC4\u5408\u5BB9\u5668", cls: "pm-button pm-button-primary pm-compact-button" });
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
    headerCopy.createEl("h4", { text: "\u9636\u6BB5\u65F6\u95F4\u8F74" });
    headerCopy.createDiv({ cls: "pm-muted", text: "\u6309\u7EC4\u5408\u5BB9\u5668\u6C47\u603B\u5B50\u4EFB\u52A1\u65F6\u95F4\u8303\u56F4\uFF0C\u652F\u6301 Ctrl + \u6EDA\u8F6E\u7F29\u653E\u4E0E Shift + \u6EDA\u8F6E\u5E73\u79FB\u3002" });
    let viewportEl = null;
    const contentWidth = geometry.contentWidth;
    const toolbar = header.createDiv({ cls: "pm-gantt-toolbar" });
    toolbar.createEl("button", { text: "\u4ECA\u5929", cls: "pm-button pm-button-secondary pm-compact-button" }).addEventListener("click", () => {
      if (!viewportEl) {
        return;
      }
      scrollTimelineToDate(viewportEl, geometry, toDateKey(now()), 0.35);
      this.scrollLeft = viewportEl.scrollLeft;
    });
    const zoomGroup = toolbar.createDiv({ cls: "pm-btn-group" });
    zoomGroup.createEl("button", { text: "\u2212", cls: "pm-button pm-button-secondary pm-compact-button" }).addEventListener("click", () => {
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
    ["day", "week", "month"].forEach((value) => {
      const button = scaleSwitch.createEl("button", {
        text: value === "day" ? "\u65E5" : value === "week" ? "\u5468" : "\u6708",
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
    toolbar.createEl("button", { text: "\u9002\u5E94", cls: "pm-button pm-button-secondary pm-compact-button" }).addEventListener("click", () => {
      const fit = fitGanttTimeline(items, viewportEl?.clientWidth ?? viewportEstimate);
      this.scale = fit.scale;
      this.zoom = fit.zoom;
      this.pendingAnchor = null;
      this.pendingFocus = "today";
      cb.onRequestRerender();
    });
    toolbar.createEl("button", { text: "\u91CD\u7F6E", cls: "pm-button pm-button-ghost pm-compact-button" }).addEventListener("click", () => {
      const minDate = items.reduce((earliest, item) => compareDateKeys(item.startDate, earliest) < 0 ? item.startDate : earliest, items[0].startDate);
      const maxDate = items.reduce((latest, item) => compareDateKeys(item.endDate, latest) > 0 ? item.endDate : latest, items[0].endDate);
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
    leftHeaderMain.createDiv({ text: "\u9636\u6BB5\u5BB9\u5668 (\u7EC4\u5408\u4EFB\u52A1)" });
    leftHeaderMain.createDiv({ cls: "pm-muted pm-tabular", text: `${items.length} \u9879` });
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
        titleLine.createSpan({ cls: "pm-gantt-task-flag is-locked", text: "\u{1F512} \u9501\u5B9A\u6392\u671F" });
      }
      if (item.task.viewState.gantt.milestone) {
        titleLine.createSpan({ cls: "pm-gantt-task-flag is-milestone", text: "\u2605 \u91CC\u7A0B\u7891" });
      }
      const rowActions = taskTop.createDiv({ cls: "pm-inline-actions" });
      rowActions.createEl("button", {
        text: item.task.viewState.gantt.locked ? "\u89E3\u9501" : "\u9501\u5B9A",
        cls: "pm-button pm-button-ghost pm-compact-button"
      }).addEventListener("click", async () => {
        await cb.onPatchTaskGantt(item.task, { locked: !item.task.viewState.gantt.locked });
      });
      rowActions.createEl("button", {
        text: item.task.viewState.gantt.milestone ? "\u53D6\u6D88\u91CC\u7A0B\u7891" : "\u91CC\u7A0B\u7891",
        cls: "pm-button pm-button-ghost pm-compact-button"
      }).addEventListener("click", async () => {
        await cb.onPatchTaskGantt(item.task, { milestone: !item.task.viewState.gantt.milestone });
      });
      const menuButton = rowActions.createEl("button", { cls: "pm-icon-button", attr: { type: "button", "aria-label": "\u66F4\u591A\u64CD\u4F5C" } });
      (0, import_obsidian15.setIcon)(menuButton, "ellipsis");
      menuButton.addEventListener("click", (event) => cb.onOpenTaskMenu(event, item.task));
      const meta = taskCell.createDiv({ cls: "pm-gantt-task-meta" });
      meta.createSpan({ cls: "pm-gantt-meta-item", text: `${item.childTasks.length} \u4E2A\u5B50\u4EFB\u52A1` });
      meta.createSpan({ cls: "pm-gantt-meta-separator", text: "\xB7" });
      meta.createSpan({
        cls: `pm-gantt-meta-item is-status is-${item.effectiveStatus} pm-tabular`,
        text: `${statusLabel2(item.effectiveStatus)} ${item.progress}%`
      });
      if (item.effectivePriority) {
        meta.createSpan({ cls: "pm-gantt-meta-separator", text: "\xB7" });
        meta.createSpan({
          cls: `pm-gantt-meta-item is-priority ${priorityTone2(item.effectivePriority)}`,
          text: priorityLabel2(item.effectivePriority)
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
      const barRight = isEmptyContainer ? barLeft : clamp(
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
        ].filter(Boolean).join(" ")
      });
      bar.style.left = `${barLeft}px`;
      bar.style.width = `${barWidth}px`;
      bar.title = [
        item.task.title,
        isEmptyContainer ? "\u7A7A\u5BB9\u5668\uFF08\u8303\u56F4 0\uFF09" : `${item.startDate} ~ ${item.endDate}`,
        `\u8FDB\u5EA6 ${item.progress}%`,
        `\u72B6\u6001 ${statusLabel2(item.effectiveStatus)}`
      ].join("\n");
      bar.addEventListener("click", () => cb.onOpenTaskEditor(item.task));
      if (!isEmptyContainer) {
        bar.createDiv({
          cls: "pm-gantt-bar-fill",
          attr: { style: `width: ${item.progress}%` }
        });
      }
      const planLabel = formatGanttPlan(item.startDate, item.endDate);
      const prefix = item.task.viewState.gantt.locked ? "\u{1F512} " : "";
      const suffix = item.task.viewState.gantt.milestone ? " \u2605" : "";
      bar.createSpan({
        cls: "pm-gantt-bar-label pm-tabular",
        text: isEmptyContainer ? "\u7A7A\u5BB9\u5668" : barWidth >= 145 ? `${prefix}${planLabel} \xB7 ${item.progress}%${suffix}` : `${prefix}${item.progress}%${suffix}`
      });
      if (item.task.viewState.gantt.dependencyIds.length > 0) {
        const dep = row.createDiv({
          cls: "pm-gantt-dependency-note pm-muted",
          text: `\u4F9D\u8D56 ${item.task.viewState.gantt.dependencyIds.length}`
        });
        dep.style.left = `${Math.min(geometry.contentWidth - 88, barLeft + barWidth + 8)}px`;
      }
    });
    if (geometry.todayX !== null) {
      const todayLine = content.createDiv({ cls: "pm-gantt-today-line" });
      todayLine.style.left = `${geometry.todayX}px`;
      todayLine.createDiv({ cls: "pm-gantt-today-badge pm-tabular", text: `\u4ECA\u65E5 ${toDateKey(now()).slice(5)}` });
    }
    const minimapWrap = card.createDiv({ cls: "pm-gantt-minimap-bar-wrap" });
    minimapWrap.createDiv({ cls: "pm-gantt-minimap-title", text: "\u5168\u5C40\u65F6\u95F4\u8F74\u7F29\u7565\u5BFC\u822A" });
    const minimap = minimapWrap.createDiv({ cls: "pm-gantt-minimap" });
    const minimapTrack = minimap.createDiv({ cls: "pm-gantt-minimap-track" });
    minimapTrack.style.minHeight = `${Math.max(44, 18 + items.length * 10)}px`;
    items.forEach((item, idx) => {
      const leftRatio = dateToTimelineX(item.startDate, geometry.rangeStart, scale, geometry.unitWidth) / Math.max(geometry.contentWidth, 1);
      const rightRatio = item.childTasks.length === 0 ? leftRatio + 0.015 : dateToTimelineX(toDateKey(addDays(parseDateKey(item.endDate), 1)), geometry.rangeStart, scale, geometry.unitWidth) / Math.max(geometry.contentWidth, 1);
      const miniBar = minimapTrack.createDiv({ cls: `pm-gantt-minimap-bar is-${item.effectiveStatus}` });
      miniBar.style.left = `${leftRatio * 100}%`;
      miniBar.style.width = `${Math.max((rightRatio - leftRatio) * 100, 1.4)}%`;
      miniBar.style.top = `${10 + idx * 10}px`;
    });
    const minimapSelection = minimapTrack.createDiv({ cls: "pm-gantt-minimap-selection" });
    const updateMinimapSelection = () => {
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
};
function buildGanttDataSignature(projectId, items) {
  return `${projectId}:${items.map(
    (item) => `${item.task.id}:${item.task.revision}:${item.childTasks.map((child) => `${child.id}.${child.revision}`).join(",")}:${item.startDate}:${item.endDate}:${item.effectiveStatus}:${item.effectivePriority ?? ""}:${item.task.viewState.gantt.locked ? 1 : 0}:${item.task.viewState.gantt.milestone ? 1 : 0}`
  ).join("|")}`;
}
function fitGanttTimeline(items, viewportWidth) {
  const minDate = items.reduce((earliest, item) => compareDateKeys(item.startDate, earliest) < 0 ? item.startDate : earliest, items[0].startDate);
  const maxDate = items.reduce((latest, item) => compareDateKeys(item.endDate, latest) > 0 ? item.endDate : latest, items[0].endDate);
  const spanDays = diffDateKeys(minDate, maxDate) + 1;
  const scale = recommendedGanttScale(spanDays);
  const { rangeStart, rangeEnd } = buildTimelineRange(minDate, maxDate, scale);
  const units = countTimelineUnits(rangeStart, rangeEnd, scale);
  const baseWidth = ganttBaseUnitWidth(scale);
  const zoom = clamp(roundTimelineZoom(Math.max(viewportWidth, 320) / Math.max(units * baseWidth, 1) * 0.98), GANTT_MIN_ZOOM, GANTT_MAX_ZOOM);
  return { scale, zoom };
}
function recommendedGanttScale(spanDays) {
  if (spanDays <= 14) {
    return "day";
  }
  if (spanDays <= 90) {
    return "week";
  }
  return "month";
}
function buildGanttGeometry(items, scale, zoom) {
  const minDate = items.reduce((earliest, item) => compareDateKeys(item.startDate, earliest) < 0 ? item.startDate : earliest, items[0].startDate);
  const maxDate = items.reduce((latest, item) => compareDateKeys(item.endDate, latest) > 0 ? item.endDate : latest, items[0].endDate);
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
    todayX: compareDateKeys(today, rangeStart) >= 0 && compareDateKeys(today, rangeEnd) <= 0 ? dateToTimelineX(today, rangeStart, scale, unitWidth) : null,
    majorCells: buildGanttMajorCells(rangeStart, rangeEnd, scale, unitWidth),
    minorCells: buildGanttMinorCells(rangeStart, rangeEnd, scale, unitWidth)
  };
}
function buildTimelineRange(minDate, maxDate, scale) {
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
function ganttBaseUnitWidth(scale) {
  if (scale === "day") {
    return 48;
  }
  if (scale === "week") {
    return 160;
  }
  return 220;
}
function countTimelineUnits(rangeStart, rangeEnd, scale) {
  if (scale === "day") {
    return diffDateKeys(rangeStart, rangeEnd) + 1;
  }
  if (scale === "week") {
    return Math.ceil((diffDateKeys(rangeStart, rangeEnd) + 1) / 7);
  }
  return diffMonthStarts(rangeStart, rangeEnd) + 1;
}
function timelineWidth(rangeStart, rangeEnd, scale, unitWidth) {
  const endBoundary = scale === "month" ? toDateKey(firstDayOfMonth(addMonthsDate(parseDateKey(rangeEnd), 1))) : toDateKey(addDays(parseDateKey(rangeEnd), 1));
  return Math.max(dateToTimelineX(endBoundary, rangeStart, scale, unitWidth), unitWidth);
}
function buildGanttMajorCells(rangeStart, rangeEnd, scale, unitWidth) {
  if (scale === "day") {
    return iterateDateKeys(rangeStart, rangeEnd).map((date) => ({
      left: dateToTimelineX(date, rangeStart, scale, unitWidth),
      width: unitWidth,
      label: date.slice(5),
      tone: isToday(date) ? "current" : void 0
    }));
  }
  if (scale === "week") {
    const cells2 = [];
    for (let cursor = parseDateKey(rangeStart); compareDateKeys(toDateKey(cursor), rangeEnd) <= 0; cursor = addDays(cursor, 7)) {
      const start = toDateKey(cursor);
      const end = toDateKey(addDays(cursor, 6));
      cells2.push({
        left: dateToTimelineX(start, rangeStart, scale, unitWidth),
        width: unitWidth,
        label: `${start.slice(5)} ~ ${end.slice(5)}`
      });
    }
    return cells2;
  }
  const cells = [];
  for (let cursor = firstDayOfMonth(parseDateKey(rangeStart)); compareDateKeys(toDateKey(cursor), rangeEnd) <= 0; cursor = addMonthsDate(cursor, 1)) {
    const start = toDateKey(cursor);
    const next = toDateKey(firstDayOfMonth(addMonthsDate(cursor, 1)));
    cells.push({
      left: dateToTimelineX(start, rangeStart, scale, unitWidth),
      width: dateToTimelineX(next, rangeStart, scale, unitWidth) - dateToTimelineX(start, rangeStart, scale, unitWidth),
      label: `${cursor.getFullYear()}\u5E74${cursor.getMonth() + 1}\u6708`,
      tone: toMonthKey(cursor) === toMonthKey(now()) ? "current" : void 0
    });
  }
  return cells;
}
function buildGanttMinorCells(rangeStart, rangeEnd, scale, unitWidth) {
  if (scale === "month") {
    const cells = [];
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
  const weekdayLabels = ["\u4E00", "\u4E8C", "\u4E09", "\u56DB", "\u4E94", "\u516D", "\u65E5"];
  return iterateDateKeys(rangeStart, rangeEnd).map((date) => {
    const current = parseDateKey(date);
    return {
      left: dateToTimelineX(date, rangeStart, scale, unitWidth),
      width: scale === "day" ? unitWidth : unitWidth / 7,
      label: scale === "day" ? getChineseWeekday(current).replace("\u5468", "") : weekdayLabels[(current.getDay() + 6) % 7],
      weekend: isWeekend(current),
      isToday: isToday(date)
    };
  });
}
function dateToTimelineX(date, rangeStart, scale, unitWidth) {
  if (scale === "day") {
    return diffDateKeys(rangeStart, date) * unitWidth;
  }
  if (scale === "week") {
    return diffDateKeys(rangeStart, date) / 7 * unitWidth;
  }
  return diffMonthPosition(rangeStart, date) * unitWidth;
}
function scrollTimelineToDate(viewport, geometry, date, alignRatio) {
  const x = compareDateKeys(date, geometry.rangeStart) < 0 || compareDateKeys(date, geometry.rangeEnd) > 0 ? 0 : dateToTimelineX(date, geometry.rangeStart, geometry.scale, geometry.unitWidth);
  viewport.scrollLeft = clamp(x - viewport.clientWidth * alignRatio, 0, Math.max(geometry.contentWidth - viewport.clientWidth, 0));
}
function captureTimelineAnchor(viewport, contentWidth, offset) {
  return {
    ratio: (viewport.scrollLeft + offset) / Math.max(contentWidth, 1),
    offset
  };
}
function roundTimelineZoom(value) {
  return Math.round(value * 100) / 100;
}
function iterateDateKeys(start, end) {
  const dates = [];
  for (let cursor = parseDateKey(start); compareDateKeys(toDateKey(cursor), end) <= 0; cursor = addDays(cursor, 1)) {
    dates.push(toDateKey(cursor));
  }
  return dates;
}
function diffDateKeys(start, end) {
  return Math.round((parseDateKey(end).getTime() - parseDateKey(start).getTime()) / (24 * 60 * 60 * 1e3));
}
function addMonthsDate(date, months) {
  return new Date(date.getFullYear(), date.getMonth() + months, 1);
}
function firstDayOfMonth(date) {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}
function lastDayOfMonth(date) {
  return new Date(date.getFullYear(), date.getMonth() + 1, 0);
}
function diffMonthStarts(start, end) {
  const startDate = parseDateKey(start);
  const endDate = parseDateKey(end);
  return (endDate.getFullYear() - startDate.getFullYear()) * 12 + (endDate.getMonth() - startDate.getMonth());
}
function diffMonthPosition(start, target) {
  const startDate = parseDateKey(start);
  const targetDate = parseDateKey(target);
  const monthDiff = (targetDate.getFullYear() - startDate.getFullYear()) * 12 + (targetDate.getMonth() - startDate.getMonth());
  const daysInMonth = new Date(targetDate.getFullYear(), targetDate.getMonth() + 1, 0).getDate();
  const dayFraction = (targetDate.getDate() - 1) / Math.max(daysInMonth, 1);
  return monthDiff + dayFraction;
}
function formatGanttPlan(startDate, endDate) {
  return startDate === endDate ? startDate.slice(5) : `${startDate.slice(5)}~${endDate.slice(5)}`;
}

// src/views/overview/projectMindmap.ts
var MINDMAP_ROOT_X = 72;
var MINDMAP_LEVEL_GAP = 272;
var MINDMAP_SIBLING_GAP = 128;
var MINDMAP_NODE_WIDTH = 220;
var MINDMAP_NODE_HEIGHT = 82;
var MINDMAP_VIEW_PADDING = 48;
var MINDMAP_MIN_ZOOM = 0.35;
var MINDMAP_MAX_ZOOM = 1.6;
var MINDMAP_ZOOM_STEP = 0.1;
var ProjectMindmapController = class {
  constructor() {
    this.selectedNodeId = null;
    this.zoom = 1;
    this.pan = { x: 0, y: 0 };
    this.viewport = null;
    this.content = null;
    this.zoomLabel = null;
    this.resizeObserver = null;
    this.fitTimer = null;
    this.nodes = [];
    this.projectId = null;
    this.layoutSignature = "";
    this.needsAutoFit = true;
    this.viewportWidth = 0;
    this.viewportHeight = 0;
  }
  resetForProjectSwitch() {
    this.selectedNodeId = null;
    this.needsAutoFit = true;
  }
  requestAutoFit() {
    this.needsAutoFit = true;
  }
  destroy() {
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
    if (this.fitTimer !== null) {
      window.clearTimeout(this.fitTimer);
      this.fitTimer = null;
    }
    this.viewport = null;
    this.content = null;
    this.zoomLabel = null;
    this.nodes = [];
  }
  render(container, project, tasks, cb) {
    const outerShell = container.createDiv({ cls: "pm-mindmap-shell" });
    const nodes = buildMindmapNodes(project, tasks);
    const layoutSignature = nodes.map((node) => `${node.id}:${node.parentId ?? ""}:${node.type}`).join("|");
    if (this.projectId !== project.id || this.layoutSignature !== layoutSignature) {
      this.needsAutoFit = true;
    }
    this.projectId = project.id;
    this.layoutSignature = layoutSignature;
    this.nodes = nodes;
    const selectedNode = nodes.find((node) => node.id === this.selectedNodeId) ?? nodes[0];
    this.selectedNodeId = selectedNode?.id ?? null;
    const toolbar = outerShell.createDiv({ cls: "pm-mindmap-toolbar" });
    const toolbarCopy = toolbar.createDiv();
    toolbarCopy.createDiv({ cls: "pm-muted", text: "\u5355\u51FB\u8282\u70B9\u67E5\u770B\u4E0E\u4FEE\u6539\u5C42\u7EA7/\u8BC4\u8BED\uFF0C\u53CC\u51FB\u5FEB\u901F\u7F16\u8F91\uFF0C\u62D6\u62FD\u5E73\u79FB\uFF0CCtrl + \u6EDA\u8F6E\u7F29\u653E\u3002" });
    const toolbarActions = toolbar.createDiv({ cls: "pm-inline-actions" });
    toolbarActions.createEl("button", { text: "+ \u65B0\u589E\u6839\u4EFB\u52A1", cls: "pm-button pm-button-secondary pm-compact-button" }).addEventListener("click", () => {
      const today = toDateKey(now());
      cb.onOpenCreateTask("\u65B0\u589E\u6839\u4EFB\u52A1", cb.projects, {
        title: "",
        description: "",
        projectId: project.id,
        status: "todo",
        tags: [],
        date: today,
        recurrence: "daily",
        recurrenceCount: SINGLE_TASK_RECURRENCE_COUNT,
        completed: false,
        viewState: {
          mindmap: {
            parentTaskId: null,
            childOrder: Date.now(),
            expanded: true
          }
        },
        ...cb.getSuggestedTaskWindow(today)
      });
    });
    const zoomGroup = toolbarActions.createDiv({ cls: "pm-btn-group" });
    zoomGroup.createEl("button", { text: "\u2212", cls: "pm-button pm-button-secondary pm-compact-button" }).addEventListener(
      "click",
      () => this.stepZoom(-1)
    );
    this.zoomLabel = zoomGroup.createDiv({ cls: "pm-gantt-zoom-label pm-tabular", text: `${Math.round(this.zoom * 100)}%` });
    zoomGroup.createEl("button", { text: "+", cls: "pm-button pm-button-secondary pm-compact-button" }).addEventListener(
      "click",
      () => this.stepZoom(1)
    );
    toolbarActions.createEl("button", { text: "\u9002\u5E94", cls: "pm-button pm-button-secondary pm-compact-button" }).addEventListener("click", () => {
      this.fitView();
    });
    toolbarActions.createEl("button", { text: "\u91CD\u7F6E", cls: "pm-button pm-button-ghost pm-compact-button" }).addEventListener("click", () => {
      this.resetView();
    });
    const shell = outerShell.createDiv({ cls: "pm-mindmap-layout" });
    const canvasCard = shell.createDiv({ cls: "pm-mindmap-canvas-card" });
    const viewport = canvasCard.createDiv({ cls: "pm-mindmap-viewport" });
    const content = viewport.createDiv({ cls: "pm-mindmap-content" });
    const svg = content.createSvg("svg", { attr: { class: "pm-mindmap-svg" } });
    const branchTones = ["accent", "emerald", "violet", "amber", "blue"];
    const toneByNodeId = /* @__PURE__ */ new Map();
    let rootBranchIdx = 0;
    nodes.forEach((n) => {
      if (n.type === "project") {
        toneByNodeId.set(n.id, "accent");
      } else if (n.parentId?.startsWith("project:")) {
        toneByNodeId.set(n.id, branchTones[rootBranchIdx++ % branchTones.length]);
      }
    });
    nodes.forEach((n) => {
      if (!toneByNodeId.has(n.id) && n.parentId) {
        toneByNodeId.set(n.id, toneByNodeId.get(n.parentId) ?? "accent");
      }
    });
    const redrawConnections = () => {
      while (svg.firstChild) {
        svg.firstChild.remove();
      }
      const nodeById = new Map(nodes.map((node) => [node.id, node]));
      nodes.forEach((node) => {
        if (!node.parentId) {
          return;
        }
        const parent = nodeById.get(node.parentId);
        if (!parent) {
          return;
        }
        const lineTone = toneByNodeId.get(node.id) ?? "blue";
        svg.createSvg("path", {
          attr: {
            d: buildMindmapPath(parent, node),
            class: node.type === "comment" ? "pm-mindmap-line is-comment" : `pm-mindmap-line is-tone-${lineTone}`
          }
        });
      });
    };
    nodes.forEach((node) => {
      const nodeTone = toneByNodeId.get(node.id) ?? "blue";
      const element = content.createDiv({
        cls: [
          "pm-mindmap-node",
          `is-${node.type}`,
          node.type !== "comment" ? `is-tone-${nodeTone}` : "",
          node.task ? `is-status-${node.task.status}` : "",
          node.summary ? "has-summary" : "",
          this.selectedNodeId === node.id ? "is-selected" : ""
        ].filter(Boolean).join(" ")
      });
      element.style.left = `${node.x}px`;
      element.style.top = `${node.y}px`;
      element.style.minHeight = `${node.height}px`;
      element.dataset.nodeId = node.id;
      element.addEventListener("click", () => {
        this.selectedNodeId = node.id;
        cb.onRequestRerender();
      });
      if (node.type === "task" && node.task) {
        element.addEventListener("dblclick", () => cb.onOpenEditTask(node.task));
      }
      if (node.type === "comment" && node.comment) {
        element.addEventListener("dblclick", () => void cb.onEditComment(node.comment));
      }
      const execTaskCount = tasks.filter((item) => item.kind === "simple").length;
      if (node.type === "project") {
        const head = element.createDiv({ cls: "pm-mindmap-node-head" });
        const dot = head.createSpan({ cls: "pm-project-dot" });
        if (project.color) {
          dot.style.backgroundColor = project.color;
        }
        head.createDiv({ cls: "pm-task-title", text: node.label });
        element.createDiv({
          cls: "pm-mindmap-node-summary pm-tabular",
          text: `\u6574\u4F53\u8FDB\u5EA6 ${cb.projectProgressPercent}% \xB7 ${execTaskCount} \u9879\u4EFB\u52A1`
        });
        element.createDiv({ cls: "pm-progress-track is-xs pm-mindmap-node-progress" }).createDiv({ cls: "pm-progress-fill", attr: { style: `width: ${cb.projectProgressPercent}%` } });
      } else if (node.task && node.type === "task") {
        const directChildren = tasks.filter((item) => (item.viewState.mindmap.parentTaskId ?? null) === node.task.id);
        if (node.task.kind === "composite") {
          element.createDiv({ cls: "pm-task-title", text: node.label });
          const effStatus = resolveTaskEffectiveStatus(node.task, directChildren);
          const childAgg = aggregateTasksProgress(directChildren);
          const pct = childAgg.total === 0 ? 0 : Math.round(childAgg.completed / childAgg.total * 100);
          const meta = element.createDiv({ cls: "pm-mindmap-node-meta" });
          appendBadge(meta, `${statusLabel2(effStatus)} \xB7 ${directChildren.length} \u9879\u5B50\u4EFB\u52A1`, `status-${effStatus}`);
          element.createDiv({ cls: "pm-progress-track is-xs pm-mindmap-node-progress" }).createDiv({ cls: `pm-progress-fill is-${effStatus}`, attr: { style: `width: ${pct}%` } });
        } else {
          const done = isTaskSeriesCompletedWithChildren(node.task, []);
          const head = element.createDiv({ cls: "pm-mindmap-node-head" });
          head.createSpan({ cls: `pm-square-mark ${done ? "is-done" : ""}` });
          head.createDiv({ cls: "pm-task-title", text: node.label });
          if (node.summary) {
            element.createDiv({ cls: "pm-mindmap-node-summary", text: node.summary });
          }
          const meta = element.createDiv({ cls: "pm-mindmap-node-meta" });
          appendBadge(meta, statusLabel2(node.task.status), `status-${node.task.status}`);
          if (node.task.priority) {
            appendBadge(meta, priorityLabel2(node.task.priority), priorityTone2(node.task.priority));
          }
        }
      } else {
        element.createDiv({ cls: "pm-mindmap-node-summary", text: `\u{1F4A1} \u8BC4\u8BED\uFF1A${node.label}` });
      }
      this.makeNodeDraggable(element, node, redrawConnections, cb);
    });
    const bounds = measureMindmapBounds(nodes);
    const contentWidth = Math.max(bounds.maxX + MINDMAP_VIEW_PADDING, 640);
    const contentHeight = Math.max(bounds.maxY + MINDMAP_VIEW_PADDING, 420);
    content.style.width = `${contentWidth}px`;
    content.style.height = `${contentHeight}px`;
    svg.setAttribute("width", String(contentWidth));
    svg.setAttribute("height", String(contentHeight));
    svg.setAttribute("viewBox", `0 0 ${contentWidth} ${contentHeight}`);
    redrawConnections();
    this.attachViewport(viewport, content);
    const inspector = shell.createDiv({ cls: "pm-mindmap-inspector" });
    this.renderInspector(inspector, project, tasks, selectedNode, cb);
  }
  renderInspector(container, project, tasks, node, cb) {
    container.empty();
    const topBar = container.createDiv({ cls: "pm-inspector-top" });
    topBar.createEl("h4", { text: "\u8282\u70B9\u5C5E\u6027" });
    if (node?.task && node.type === "task") {
      const editBtn = topBar.createEl("button", {
        text: "\u7F16\u8F91\u4EFB\u52A1",
        cls: "pm-button pm-button-secondary pm-xs-button",
        attr: { type: "button" }
      });
      editBtn.addEventListener("click", () => cb.onOpenEditTask(node.task));
    }
    if (!node) {
      container.createDiv({ cls: "pm-muted", text: "\u70B9\u51FB\u753B\u5E03\u4E2D\u7684\u8282\u70B9\u67E5\u770B\u8BE6\u60C5\u3002" });
      return;
    }
    if (node.type === "project") {
      container.createEl("strong", { cls: "pm-inspector-title", text: project.name });
      container.createDiv({ cls: "pm-muted", text: "\u9879\u76EE\u6839\u8282\u70B9\uFF0C\u7EC4\u7EC7\u5168\u90E8\u9876\u5C42\u4EFB\u52A1\u4E0E\u9636\u6BB5\u5BB9\u5668\u3002" });
      container.createEl("button", { text: "+ \u65B0\u589E\u6839\u4EFB\u52A1", cls: "pm-button pm-button-primary pm-compact-button" }).addEventListener("click", () => {
        const today = toDateKey(now());
        cb.onOpenCreateTask("\u65B0\u589E\u6839\u4EFB\u52A1", cb.projects, {
          title: "",
          description: "",
          projectId: project.id,
          status: "todo",
          tags: [],
          date: today,
          recurrence: "daily",
          recurrenceCount: SINGLE_TASK_RECURRENCE_COUNT,
          completed: false,
          viewState: {
            mindmap: {
              parentTaskId: null,
              childOrder: Date.now(),
              expanded: true
            }
          },
          ...cb.getSuggestedTaskWindow(today)
        });
      });
      return;
    }
    if (node.task && node.type === "task") {
      const task = node.task;
      const directChildren = tasks.filter((item) => (item.viewState.mindmap.parentTaskId ?? null) === task.id);
      const effStatus = resolveTaskEffectiveStatus(task, directChildren);
      const pct = Math.round(seriesProgressWithChildren(task, directChildren) * 100);
      container.createEl("strong", { cls: "pm-inspector-title", text: task.title });
      const badges = container.createDiv({ cls: "pm-mindmap-node-meta" });
      if (task.kind === "composite") {
        appendBadge(badges, "\u7EC4\u5408\u5BB9\u5668", "container");
        appendBadge(badges, `${statusLabel2(effStatus)} \xB7 ${pct}%`, `status-${effStatus}`);
      } else {
        appendBadge(badges, `${statusLabel2(task.status)} \xB7 ${pct}%`, `status-${task.status}`);
        if (task.priority) {
          appendBadge(badges, priorityLabel2(task.priority), priorityTone2(task.priority));
        }
        appendBadge(badges, recurrenceSummary(task.recurrence, task.recurrenceCount, task.recurrenceUntil, true), "repeat");
      }
      if (task.description?.trim()) {
        container.createDiv({ cls: "pm-inspector-desc", text: task.description });
      }
      if (task.kind === "composite") {
        const actions = container.createDiv({ cls: "pm-inline-actions" });
        actions.createEl("button", { text: "+ \u65B0\u589E\u5B50\u4EFB\u52A1", cls: "pm-button pm-button-secondary pm-compact-button" }).addEventListener("click", () => cb.onOpenCreateChildTask(task));
      } else if (!(task.viewState.mindmap.parentTaskId ?? null)) {
        container.createEl("button", { text: "\u8F6C\u4E3A\u9636\u6BB5\u5BB9\u5668", cls: "pm-button pm-button-ghost pm-xs-button" }).addEventListener("click", async () => {
          await cb.onConvertTaskToComposite(task.id);
          const updated = cb.getLatestTask(task.id);
          if (updated) {
            cb.onOpenEditTask(updated);
          }
        });
      }
      const relationCard = container.createDiv({ cls: "pm-inspector-block" });
      relationCard.createDiv({ cls: "pm-inspector-label", text: "\u4E0A\u7EA7\u5BB9\u5668" });
      const parentSelect = relationCard.createEl("select", { cls: "dropdown" });
      parentSelect.createEl("option", { value: "", text: `${project.name}\uFF08\u6839\u8282\u70B9\uFF09` });
      parentSelect.disabled = task.kind === "composite";
      const descendants = collectTaskDescendantIds(tasks, task.id);
      tasks.filter((candidate) => candidate.kind === "composite" && candidate.id !== task.id && !descendants.has(candidate.id)).forEach((candidate) => parentSelect.createEl("option", { value: candidate.id, text: candidate.title }));
      parentSelect.value = task.viewState.mindmap.parentTaskId ?? "";
      parentSelect.addEventListener("change", async () => {
        await cb.onPatchTaskViewState(task.id, {
          mindmap: {
            ...task.viewState.mindmap,
            parentTaskId: parentSelect.value || null,
            childOrder: Date.now()
          }
        });
      });
      const commentsBlock = container.createDiv({ cls: "pm-inspector-block" });
      commentsBlock.createDiv({ cls: "pm-inspector-label", text: `\u5BFC\u56FE\u8BC4\u8BED (${task.mindmapComments.length})` });
      if (task.mindmapComments.length > 0) {
        const list = commentsBlock.createDiv({ cls: "pm-inspector-comments" });
        task.mindmapComments.forEach((comment) => {
          const card = list.createDiv({
            cls: "pm-inspector-comment-card",
            attr: { title: "\u70B9\u51FB\u7F16\u8F91\u8BC4\u8BED" }
          });
          card.createDiv({ text: `\u{1F4A1} ${comment.content}` });
          card.createDiv({
            cls: "pm-inspector-comment-time pm-tabular",
            text: comment.updatedAt.slice(0, 16).replace("T", " ")
          });
          card.addEventListener("click", () => void cb.onEditComment(comment));
        });
      }
      const addCommentBtn = commentsBlock.createEl("button", {
        text: "+ \u65B0\u589E\u5B50\u8BC4\u8BED",
        cls: "pm-button pm-button-secondary pm-compact-button pm-inspector-add-comment-btn",
        attr: { type: "button" }
      });
      addCommentBtn.addEventListener("click", () => void cb.onAddComment(task.id));
      const otherTasks = tasks.filter((item) => item.id !== task.id);
      if (otherTasks.length > 0) {
        const dependencyCard = container.createDiv({ cls: "pm-inspector-block" });
        dependencyCard.createDiv({ cls: "pm-inspector-label", text: "\u524D\u7F6E\u4F9D\u8D56" });
        const chips = dependencyCard.createDiv({ cls: "pm-chip-list" });
        otherTasks.forEach((candidate) => {
          const isActive = task.viewState.gantt.dependencyIds.includes(candidate.id);
          const chip = chips.createEl("button", {
            text: candidate.title,
            cls: `pm-chip ${isActive ? "is-active" : ""}`,
            attr: { type: "button" }
          });
          chip.addEventListener("click", async () => {
            const current = new Set(task.viewState.gantt.dependencyIds);
            if (current.has(candidate.id)) {
              current.delete(candidate.id);
            } else {
              current.add(candidate.id);
            }
            await cb.onPatchTaskViewState(task.id, {
              gantt: {
                ...task.viewState.gantt,
                dependencyIds: [...current]
              }
            });
          });
        });
      }
      return;
    }
    if (node.comment) {
      const comment = node.comment;
      container.createDiv({ cls: "pm-inspector-desc", text: comment.content });
      const actions = container.createDiv({ cls: "pm-inline-actions" });
      actions.createEl("button", { text: "\u7F16\u8F91\u8BC4\u8BED", cls: "pm-button pm-button-primary pm-compact-button" }).addEventListener("click", () => {
        void cb.onEditComment(comment);
      });
      actions.createEl("button", { text: "+ \u5B50\u8BC4\u8BED", cls: "pm-button pm-button-secondary pm-compact-button" }).addEventListener("click", () => {
        void cb.onAddComment(comment.taskId, comment.id);
      });
      actions.createEl("button", { text: "\u5220\u9664", cls: "pm-button pm-button-danger pm-compact-button" }).addEventListener("click", () => {
        void cb.onDeleteComment(comment);
      });
      const relationCard = container.createDiv({ cls: "pm-inspector-block" });
      relationCard.createDiv({ cls: "pm-inspector-label", text: "\u6302\u8F7D\u7236\u8282\u70B9" });
      const parentSelect = relationCard.createEl("select", { cls: "dropdown" });
      parentSelect.createEl("option", { value: "", text: "\u6240\u5C5E\u4EFB\u52A1\u8282\u70B9" });
      const ownerTask = tasks.find((item) => item.id === comment.taskId);
      const descendants = collectCommentDescendantIds(ownerTask?.mindmapComments ?? [], comment.id);
      (ownerTask?.mindmapComments ?? []).filter((item) => item.id !== comment.id && !descendants.has(item.id)).forEach((item) => parentSelect.createEl("option", { value: item.id, text: truncateText(item.content, 24) }));
      parentSelect.value = comment.parentCommentId ?? "";
      parentSelect.addEventListener("change", async () => {
        await cb.onUpdateCommentPositionOrParent(comment.taskId, comment.id, {
          parentCommentId: parentSelect.value || null,
          childOrder: Date.now()
        });
      });
    }
  }
  makeNodeDraggable(element, node, onPositionChange, cb) {
    let startX = 0;
    let startY = 0;
    let originX = 0;
    let originY = 0;
    let moved = false;
    element.addEventListener("pointerdown", (event) => {
      if (node.type === "project") {
        return;
      }
      if (event.target.closest("button, select, input, textarea")) {
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      element.setPointerCapture(event.pointerId);
      startX = event.clientX;
      startY = event.clientY;
      originX = node.x;
      originY = node.y;
      moved = false;
      element.addClass("is-dragging");
    });
    element.addEventListener("pointermove", (event) => {
      if (!element.hasPointerCapture(event.pointerId)) {
        return;
      }
      const deltaX = (event.clientX - startX) / this.zoom;
      const deltaY = (event.clientY - startY) / this.zoom;
      moved = moved || Math.abs(deltaX) > 1 || Math.abs(deltaY) > 1;
      const nextX = Math.max(0, originX + deltaX);
      const nextY = Math.max(0, originY + deltaY);
      element.style.left = `${nextX}px`;
      element.style.top = `${nextY}px`;
      node.x = nextX;
      node.y = nextY;
      onPositionChange();
    });
    element.addEventListener("pointerup", async (event) => {
      if (!element.hasPointerCapture(event.pointerId)) {
        return;
      }
      element.releasePointerCapture(event.pointerId);
      element.removeClass("is-dragging");
      if (!moved) {
        return;
      }
      if (node.task && node.type === "task") {
        await cb.onPatchTaskViewState(node.task.id, {
          mindmap: { ...node.task.viewState.mindmap, x: node.x, y: node.y }
        });
      }
      if (node.comment) {
        await cb.onUpdateCommentPositionOrParent(node.comment.taskId, node.comment.id, { x: node.x, y: node.y });
      }
    });
  }
  attachViewport(viewport, content) {
    this.viewport = viewport;
    this.content = content;
    this.applyTransform();
    const initialSizeChanged = this.updateViewportSize(viewport);
    let startX = 0;
    let startY = 0;
    let originPanX = 0;
    let originPanY = 0;
    viewport.addEventListener("pointerdown", (event) => {
      if (event.button !== 0) {
        return;
      }
      if (event.target.closest(".pm-mindmap-node")) {
        return;
      }
      event.preventDefault();
      viewport.setPointerCapture(event.pointerId);
      viewport.addClass("is-panning");
      startX = event.clientX;
      startY = event.clientY;
      originPanX = this.pan.x;
      originPanY = this.pan.y;
    });
    viewport.addEventListener("pointermove", (event) => {
      if (!viewport.hasPointerCapture(event.pointerId)) {
        return;
      }
      this.pan = {
        x: originPanX + event.clientX - startX,
        y: originPanY + event.clientY - startY
      };
      this.applyTransform();
    });
    const stopPanning = (event) => {
      if (!viewport.hasPointerCapture(event.pointerId)) {
        return;
      }
      viewport.releasePointerCapture(event.pointerId);
      viewport.removeClass("is-panning");
    };
    viewport.addEventListener("pointerup", stopPanning);
    viewport.addEventListener("pointercancel", stopPanning);
    viewport.addEventListener(
      "wheel",
      (event) => {
        if (!event.ctrlKey && !event.metaKey) {
          return;
        }
        event.preventDefault();
        const rect = viewport.getBoundingClientRect();
        const nextZoom = clamp(
          roundZoom(this.zoom + (event.deltaY < 0 ? MINDMAP_ZOOM_STEP : -MINDMAP_ZOOM_STEP)),
          MINDMAP_MIN_ZOOM,
          MINDMAP_MAX_ZOOM
        );
        this.zoomToPoint(event.clientX - rect.left, event.clientY - rect.top, nextZoom);
      },
      { passive: false }
    );
    this.resizeObserver = new ResizeObserver(() => {
      if (this.updateViewportSize(viewport)) {
        this.scheduleFit();
      }
    });
    this.resizeObserver.observe(viewport);
    if (this.needsAutoFit || initialSizeChanged) {
      window.requestAnimationFrame(() => {
        if (this.viewport === viewport) {
          this.fitView();
        }
      });
    }
  }
  stepZoom(direction) {
    if (!this.viewport) {
      return;
    }
    const nextZoom = clamp(roundZoom(this.zoom + direction * MINDMAP_ZOOM_STEP), MINDMAP_MIN_ZOOM, MINDMAP_MAX_ZOOM);
    this.zoomToPoint(this.viewport.clientWidth / 2, this.viewport.clientHeight / 2, nextZoom);
  }
  zoomToPoint(pointX, pointY, nextZoom) {
    if (!this.viewport || !this.content || nextZoom === this.zoom) {
      return;
    }
    const contentX = (pointX - this.pan.x) / this.zoom;
    const contentY = (pointY - this.pan.y) / this.zoom;
    this.zoom = nextZoom;
    this.pan = {
      x: pointX - contentX * nextZoom,
      y: pointY - contentY * nextZoom
    };
    this.applyTransform();
  }
  resetView() {
    this.zoom = 1;
    this.pan = { x: 0, y: 0 };
    this.needsAutoFit = false;
    this.applyTransform();
  }
  fitView() {
    if (!this.viewport || this.nodes.length === 0) {
      return;
    }
    const bounds = measureMindmapBounds(this.nodes);
    const viewportWidth = this.viewport.clientWidth;
    const viewportHeight = this.viewport.clientHeight;
    if (viewportWidth <= 0 || viewportHeight <= 0) {
      return;
    }
    const contentWidth = Math.max(bounds.width, 1);
    const contentHeight = Math.max(bounds.height, 1);
    const scaleX = (viewportWidth - MINDMAP_VIEW_PADDING * 2) / contentWidth;
    const scaleY = (viewportHeight - MINDMAP_VIEW_PADDING * 2) / contentHeight;
    const nextZoom = clamp(roundZoom(Math.min(scaleX, scaleY)), MINDMAP_MIN_ZOOM, MINDMAP_MAX_ZOOM);
    this.zoom = nextZoom;
    this.pan = {
      x: (viewportWidth - contentWidth * nextZoom) / 2 - bounds.minX * nextZoom,
      y: (viewportHeight - contentHeight * nextZoom) / 2 - bounds.minY * nextZoom
    };
    this.needsAutoFit = false;
    this.applyTransform();
  }
  scheduleFit() {
    if (this.fitTimer !== null) {
      window.clearTimeout(this.fitTimer);
    }
    this.fitTimer = window.setTimeout(() => {
      this.fitTimer = null;
      this.fitView();
    }, 120);
  }
  applyTransform() {
    if (!this.content) {
      return;
    }
    this.content.style.transform = `translate(${this.pan.x}px, ${this.pan.y}px) scale(${this.zoom})`;
    this.zoomLabel?.setText(`${Math.round(this.zoom * 100)}%`);
  }
  updateViewportSize(viewport) {
    const width = Math.round(viewport.clientWidth);
    const height = Math.round(viewport.clientHeight);
    if (width <= 0 || height <= 0) {
      return false;
    }
    const changed = width !== this.viewportWidth || height !== this.viewportHeight;
    this.viewportWidth = width;
    this.viewportHeight = height;
    return changed;
  }
};
function buildMindmapNodes(project, tasks) {
  const rootId = `project:${project.id}`;
  const nodes = [
    {
      id: rootId,
      type: "project",
      label: project.name,
      x: MINDMAP_ROOT_X,
      y: 0,
      width: MINDMAP_NODE_WIDTH,
      height: MINDMAP_NODE_HEIGHT
    }
  ];
  const nodeById = /* @__PURE__ */ new Map([[rootId, nodes[0]]]);
  const childIdsByParent = /* @__PURE__ */ new Map();
  const tasksByParent = /* @__PURE__ */ new Map();
  tasks.forEach((task) => {
    const parent = task.viewState.mindmap.parentTaskId ?? null;
    tasksByParent.set(parent, [...tasksByParent.get(parent) ?? [], task]);
  });
  tasksByParent.forEach(
    (items) => items.sort((a, b) => a.viewState.mindmap.childOrder - b.viewState.mindmap.childOrder || compareSeriesTasks2(a, b))
  );
  tasks.forEach((task) => {
    const summary = buildTaskMindmapSummary(task);
    const taskNode = {
      id: `task:${task.id}`,
      parentId: task.viewState.mindmap.parentTaskId ? `task:${task.viewState.mindmap.parentTaskId}` : rootId,
      type: "task",
      label: task.title,
      summary,
      task,
      x: task.viewState.mindmap.x ?? 0,
      y: task.viewState.mindmap.y ?? 0,
      width: MINDMAP_NODE_WIDTH,
      height: summary ? MINDMAP_NODE_HEIGHT + 32 : MINDMAP_NODE_HEIGHT,
      storedX: task.viewState.mindmap.x,
      storedY: task.viewState.mindmap.y
    };
    nodes.push(taskNode);
    nodeById.set(taskNode.id, taskNode);
    task.mindmapComments.forEach((comment) => {
      const commentNode = {
        id: `comment:${comment.id}`,
        parentId: comment.parentCommentId ? `comment:${comment.parentCommentId}` : taskNode.id,
        type: "comment",
        label: comment.content,
        task,
        comment,
        x: comment.x ?? 0,
        y: comment.y ?? 0,
        width: MINDMAP_NODE_WIDTH,
        height: MINDMAP_NODE_HEIGHT,
        storedX: comment.x,
        storedY: comment.y
      };
      nodes.push(commentNode);
      nodeById.set(commentNode.id, commentNode);
    });
  });
  childIdsByParent.set(rootId, (tasksByParent.get(null) ?? []).map((task) => `task:${task.id}`));
  tasks.forEach((task) => {
    const childIds = [
      ...task.mindmapComments.filter((comment) => (comment.parentCommentId ?? null) === null).sort((a, b) => a.childOrder - b.childOrder).map((comment) => `comment:${comment.id}`),
      ...(tasksByParent.get(task.id) ?? []).map((childTask) => `task:${childTask.id}`)
    ];
    childIdsByParent.set(`task:${task.id}`, childIds);
    task.mindmapComments.forEach((comment) => {
      const commentChildren = task.mindmapComments.filter((item) => (item.parentCommentId ?? null) === comment.id).sort((a, b) => a.childOrder - b.childOrder).map((item) => `comment:${item.id}`);
      childIdsByParent.set(`comment:${comment.id}`, commentChildren);
    });
  });
  let leafIndex = 0;
  const layoutBranch = (nodeId, depth) => {
    const node = nodeById.get(nodeId);
    if (!node) {
      return 0;
    }
    const childIds = childIdsByParent.get(nodeId) ?? [];
    if (childIds.length === 0) {
      const fallbackY2 = leafIndex * MINDMAP_SIBLING_GAP;
      leafIndex += 1;
      node.x = node.type === "project" ? MINDMAP_ROOT_X : node.storedX ?? MINDMAP_ROOT_X + depth * MINDMAP_LEVEL_GAP;
      node.y = node.type === "project" ? fallbackY2 : node.storedY ?? fallbackY2;
      return node.y + node.height / 2;
    }
    const childCenters = childIds.map((childId) => layoutBranch(childId, depth + 1));
    const fallbackY = childCenters.length === 1 ? childCenters[0] - node.height / 2 : (childCenters[0] + childCenters[childCenters.length - 1]) / 2 - node.height / 2;
    node.x = node.type === "project" ? MINDMAP_ROOT_X : node.storedX ?? MINDMAP_ROOT_X + depth * MINDMAP_LEVEL_GAP;
    node.y = node.type === "project" ? fallbackY : node.storedY ?? fallbackY;
    return node.y + node.height / 2;
  };
  layoutBranch(rootId, 0);
  return nodes;
}
function buildMindmapPath(parent, node) {
  const startX = parent.x + parent.width;
  const startY = parent.y + parent.height / 2;
  const endX = node.x;
  const endY = node.y + node.height / 2;
  const midX = startX + Math.max(72, (endX - startX) / 2);
  return `M ${startX} ${startY} C ${midX} ${startY}, ${midX} ${endY}, ${endX} ${endY}`;
}
function measureMindmapBounds(nodes) {
  const minX = Math.min(...nodes.map((node) => node.x));
  const minY = Math.min(...nodes.map((node) => node.y));
  const maxX = Math.max(...nodes.map((node) => node.x + node.width));
  const maxY = Math.max(...nodes.map((node) => node.y + node.height));
  return { minX, minY, maxX, maxY, width: maxX - minX, height: maxY - minY };
}
function roundZoom(value) {
  return Math.round(value * 100) / 100;
}
function buildTaskMindmapSummary(task) {
  const summary = task.description?.replace(/\s+/g, " ").trim() ?? "";
  return summary ? truncateText(summary, 72) : "";
}
function collectTaskDescendantIds(tasks, taskId) {
  const descendants = /* @__PURE__ */ new Set();
  const queue = [taskId];
  while (queue.length > 0) {
    const current = queue.shift();
    tasks.forEach((task) => {
      if ((task.viewState.mindmap.parentTaskId ?? null) === current && !descendants.has(task.id)) {
        descendants.add(task.id);
        queue.push(task.id);
      }
    });
  }
  return descendants;
}
function collectCommentDescendantIds(comments, commentId) {
  const descendants = /* @__PURE__ */ new Set();
  const queue = [commentId];
  while (queue.length > 0) {
    const current = queue.shift();
    comments.forEach((comment) => {
      if ((comment.parentCommentId ?? null) === current && !descendants.has(comment.id)) {
        descendants.add(comment.id);
        queue.push(comment.id);
      }
    });
  }
  return descendants;
}

// src/views/overview/projectTableAndBoard.ts
var import_obsidian16 = require("obsidian");
function renderProjectTableView(container, opts) {
  const completedCount = opts.tasks.filter(
    (task) => isTaskSeriesCompletedWithChildren(task, opts.childrenByParent.get(task.id) ?? [])
  ).length;
  const visibleTasks = opts.showCompletedTasks ? opts.tasks : opts.tasks.filter((task) => !isTaskSeriesCompletedWithChildren(task, opts.childrenByParent.get(task.id) ?? []));
  if (visibleTasks.length === 0) {
    const empty = container.createDiv({ cls: "pm-empty-card" });
    empty.createEl("strong", { text: completedCount > 0 ? "\u5F53\u524D\u4EFB\u52A1\u5DF2\u5168\u90E8\u5B8C\u6210" : "\u6682\u65E0\u4EFB\u52A1" });
    if (completedCount > 0 && !opts.showCompletedTasks) {
      empty.createDiv({ cls: "pm-muted", text: `\u5DF2\u6839\u636E\u7B5B\u9009\u8BBE\u7F6E\u9690\u85CF ${completedCount} \u9879\u5DF2\u5B8C\u6210\u4EFB\u52A1\u3002` });
      const showBtn = empty.createEl("button", { text: "\u663E\u793A\u5DF2\u5B8C\u6210\u4EFB\u52A1", cls: "pm-button pm-compact-button" });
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
  ["\u4EFB\u52A1\u540D\u79F0", "\u72B6\u6001", "\u5206\u7C7B / \u4F18\u5148\u7EA7", "\u51B2\u523A\u5468\u671F", "\u6392\u671F\u65F6\u6BB5", "\u7D2F\u8BA1\u8FDB\u5EA6", "\u5907\u6CE8", ""].forEach(
    (label) => headRow.createEl("th", { text: label })
  );
  const bodyEl = table.createEl("tbody");
  pageTasks.forEach((task, groupIdx) => {
    const childTasks = opts.childrenByParent.get(task.id) ?? [];
    const visibleChildren = opts.showCompletedTasks ? childTasks : childTasks.filter((child) => !isTaskSeriesCompletedWithChildren(child, []));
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
  const countText = !opts.showCompletedTasks && completedCount > 0 ? `\u663E\u793A ${visibleTasks.length} \u9879\u9876\u5C42\u4EFB\u52A1\uFF08\u5DF2\u9690\u85CF ${completedCount} \u9879\u5DF2\u5B8C\u6210\uFF09` : `\u5171 ${visibleTasks.length} \u9879\u9876\u5C42\u4EFB\u52A1`;
  footer.createDiv({ cls: "pm-muted", text: countText });
  if (totalPages > 1) {
    const pager = footer.createDiv({ cls: "pm-pager" });
    const prev = pager.createEl("button", { text: "\u4E0A\u4E00\u9875", cls: "pm-button pm-compact-button" });
    prev.disabled = currentPage <= 1;
    prev.addEventListener("click", () => opts.onPageChange(currentPage - 1));
    pager.createSpan({ cls: "pm-pager-indicator pm-tabular", text: `${currentPage} / ${totalPages}` });
    const next = pager.createEl("button", { text: "\u4E0B\u4E00\u9875", cls: "pm-button pm-compact-button" });
    next.disabled = currentPage >= totalPages;
    next.addEventListener("click", () => opts.onPageChange(currentPage + 1));
  }
  return currentPage;
}
function renderCompositeGroupRow(bodyEl, task, childTasks, isCollapsed, tone, opts) {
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
      title: isCollapsed ? "\u5C55\u5F00\u5B50\u4EFB\u52A1" : "\u6298\u53E0\u5B50\u4EFB\u52A1",
      "aria-label": isCollapsed ? "\u5C55\u5F00\u5B50\u4EFB\u52A1" : "\u6298\u53E0\u5B50\u4EFB\u52A1"
    }
  });
  (0, import_obsidian16.setIcon)(toggleBtn, isCollapsed ? "chevron-right" : "chevron-down");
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
    text: `\u9636\u6BB5\u5BB9\u5668 \xB7 ${childTasks.length} \u9879\u5B50\u4EFB\u52A1`
  });
  const statusCell = row.createEl("td");
  appendBadge(statusCell, statusLabel2(effectiveStatus), `status-${effectiveStatus}`);
  const priorityCell = row.createEl("td");
  if (effectivePriority) {
    priorityCell.createSpan({
      cls: `pm-pastel-pill is-${effectivePriority === "urgent" || effectivePriority === "high" ? "rose" : "amber"}`,
      text: priorityLabel2(effectivePriority)
    });
  } else {
    priorityCell.createSpan({ cls: "pm-text-faint", text: "\u2014" });
  }
  row.createEl("td").createSpan({ cls: "pm-muted", text: `${childTasks.length} \u4E2A\u5B50\u4EFB\u52A1` });
  const scheduleCell = row.createEl("td", { cls: "pm-table-schedule-cell pm-tabular" });
  scheduleCell.setText(
    childTasks.length === 0 ? "\u2014" : range.startDate !== range.endDate ? `${range.startDate.slice(5)} ~ ${range.endDate.slice(5)}` : range.startDate.slice(5)
  );
  const completionCell = row.createEl("td", { cls: "pm-table-progress-cell" });
  const progInline = completionCell.createDiv({ cls: "pm-table-progress-inline" });
  progInline.createDiv({ cls: "pm-progress-track is-sm" }).createDiv({
    cls: `pm-progress-fill is-${effectiveStatus}`,
    attr: { style: `width: ${progressPct}%` }
  });
  progInline.createSpan({ cls: "pm-progress-text pm-tabular", text: `${compSummary} (${progressPct}%)` });
  row.createEl("td").createDiv({ cls: "pm-table-desc", text: task.description?.trim() || "\u2014" });
  const actionCell = row.createEl("td", { cls: "pm-table-action-cell" });
  const menuBtn = actionCell.createEl("button", {
    cls: "pm-icon-button",
    attr: { type: "button", "aria-label": "\u66F4\u591A\u64CD\u4F5C" }
  });
  (0, import_obsidian16.setIcon)(menuBtn, "ellipsis");
  menuBtn.addEventListener("click", (event) => opts.onOpenTaskMenu(event, task));
}
function renderSimpleTreeRow(bodyEl, task, isIndentedChild, categoryHint, opts) {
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
      new import_obsidian16.Notice(error instanceof Error ? error.message : "\u72B6\u6001\u66F4\u65B0\u5931\u8D25");
    }
  });
  const titleLink = titleRow.createEl("button", {
    cls: "pm-table-title-link",
    text: task.title,
    attr: { type: "button" }
  });
  titleLink.addEventListener("click", () => opts.onOpenTaskEditor(task));
  const statusCell = row.createEl("td");
  appendBadge(statusCell, statusLabel2(task.status), `status-${task.status}`);
  const catCell = row.createEl("td");
  const tagBase = shortCategoryLabel(task.tags[0] || categoryHint);
  const prioText = task.priority ? priorityLabel2(task.priority) : "";
  const combinedLabel = [tagBase, prioText].filter(Boolean).join(" \xB7 ");
  if (combinedLabel) {
    const tone = resolvePastelTone(categoryHint || task.title);
    catCell.createSpan({ cls: `pm-pastel-pill is-${tone}`, text: combinedLabel });
  } else {
    catCell.createSpan({ cls: "pm-text-faint", text: "\u2014" });
  }
  const recCell = row.createEl("td");
  recCell.createSpan({
    cls: "pm-tabular",
    text: recText === "\u5355\u6B21\u4EFB\u52A1" ? "\u5355\u6B21" : recText
  });
  const scheduleCell = row.createEl("td", { cls: "pm-table-schedule-cell pm-tabular" });
  const timePart = task.startTime && task.endTime ? `${task.startTime}-${task.endTime}` : task.startTime ?? "";
  const datePart = range.startDate !== range.endDate ? `${range.startDate.slice(5)}~${range.endDate.slice(5)}` : range.startDate.slice(5);
  scheduleCell.setText(timePart || datePart);
  const completionCell = row.createEl("td", { cls: "pm-table-progress-cell" });
  const progInline = completionCell.createDiv({ cls: "pm-table-progress-inline" });
  progInline.createDiv({ cls: "pm-progress-track is-sm" }).createDiv({
    cls: `pm-progress-fill is-${task.status}`,
    attr: { style: `width: ${progressPct}%` }
  });
  progInline.createSpan({ cls: "pm-progress-text pm-tabular", text: `${compSummary} (${progressPct}%)` });
  row.createEl("td").createDiv({ cls: "pm-table-desc", text: task.description?.trim() || "\u2014" });
  const actionCell = row.createEl("td", { cls: "pm-table-action-cell" });
  const menuBtn = actionCell.createEl("button", {
    cls: "pm-icon-button",
    attr: { type: "button", "aria-label": "\u66F4\u591A\u64CD\u4F5C" }
  });
  (0, import_obsidian16.setIcon)(menuBtn, "ellipsis");
  menuBtn.addEventListener("click", (event) => opts.onOpenTaskMenu(event, task));
}
function renderProjectBoardView(container, opts) {
  const board = container.createDiv({ cls: "pm-project-board" });
  const columns = [
    ["todo", "\u{1F4CB} \u5F85\u529E", "+ \u6DFB\u52A0\u65B0\u4EFB\u52A1"],
    ["doing", "\u2600\uFE0F \u8FDB\u884C\u4E2D", "+ \u6DFB\u52A0\u65B0\u4EFB\u52A1"],
    ["blocked", "\u26A1 \u963B\u585E / \u6302\u8D77", "+ \u6DFB\u52A0\u65B0\u4EFB\u52A1"],
    ["done", "\u2713 \u5DF2\u5B8C\u6210", "+ \u6DFB\u52A0\u5DF2\u5B8C\u6210"]
  ];
  columns.forEach(([status, label, addLabel]) => {
    const items = opts.tasks.filter((task) => task.status === status).sort((a, b) => a.viewState.board.order - b.viewState.board.order || compareSeriesTasks2(a, b));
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
    const openAdd = () => {
      const today = toDateKey(now());
      opts.onOpenCreateTask("\u65B0\u589E\u9879\u76EE\u4EFB\u52A1", opts.projects, {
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
      attr: { type: "button", "aria-label": `\u5728${label}\u65B0\u5EFA\u4EFB\u52A1`, title: `\u5728${label}\u65B0\u5EFA\u4EFB\u52A1` }
    });
    (0, import_obsidian16.setIcon)(addIconBtn, "plus");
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
      const parentTitle = parentId ? opts.containerTitleById.get(parentId) : void 0;
      const top = card.createDiv({ cls: "pm-board-card-top" });
      const titleRow = top.createDiv({ cls: "pm-board-card-title-row" });
      const check = titleRow.createEl("input", { type: "checkbox", cls: "pm-square-check" });
      check.checked = status === "done";
      check.addEventListener("change", async () => {
        await opts.onMoveTaskToStatus(task, check.checked ? "done" : "doing");
      });
      const titleBtn = titleRow.createEl("button", {
        cls: "pm-board-card-title",
        text: task.startTime && status === "doing" ? `${task.title} \xB7 ${task.startTime}` : task.title,
        attr: { type: "button" }
      });
      titleBtn.addEventListener("click", () => opts.onOpenTaskEditor(task));
      const menuButton = top.createEl("button", {
        cls: "pm-icon-button",
        attr: { type: "button", "aria-label": "\u66F4\u591A\u64CD\u4F5C" }
      });
      (0, import_obsidian16.setIcon)(menuButton, "ellipsis");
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
        leftTags.createSpan({ cls: "pm-pastel-pill is-amber", text: "\u{1F525} \u8FDB\u884C\u4E2D" });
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

// src/views/overviewView.ts
var OVERVIEW_VIEW_TYPE = "project-management-overview-view";
var PROJECT_STATUS_TEXT = {
  active: "\u8FDB\u884C\u4E2D",
  paused: "\u5DF2\u6682\u505C",
  completed: "\u5DF2\u5B8C\u6210",
  archived: "\u5DF2\u5F52\u6863"
};
var OverviewView = class extends BaseProjectView {
  constructor(leaf, plugin) {
    super(leaf, plugin);
    this.activePrimaryTab = "activity";
    this.activeProjectView = "table";
    this.selectedProjectId = null;
    this.weekAnchor = now();
    this.selectedDateKey = toDateKey(now());
    this.heatmapExpanded = false;
    this.collapsedContainerIds = /* @__PURE__ */ new Set();
    this.projectTablePage = 1;
    this.projectTablePageSize = 8;
    this.ganttController = new ProjectGanttController();
    this.mindmapController = new ProjectMindmapController();
  }
  getViewType() {
    return OVERVIEW_VIEW_TYPE;
  }
  getDisplayText() {
    return this.config.overviewTab1Name || "\u4EFB\u52A1\u603B\u89C8";
  }
  getIcon() {
    return "layout-dashboard";
  }
  async onClose() {
    this.mindmapController.destroy();
  }
  async render() {
    this.mindmapController.destroy();
    const container = this.containerEl.children[1];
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
    const topbar = container.createDiv({ cls: "pm-topbar" });
    const titleBlock = topbar.createDiv({ cls: "pm-topbar-title" });
    const titleIcon = titleBlock.createSpan({ cls: "pm-btn-icon" });
    (0, import_obsidian17.setIcon)(titleIcon, isActivity ? "calendar-range" : "folder-kanban");
    titleBlock.createEl("h1", {
      cls: "pm-tabular",
      text: `${todayKey} / ${isActivity ? cfg.overviewTab1Name || "\u4EFB\u52A1\u603B\u89C8" : cfg.overviewTab2Name || "\u9879\u76EE\u8FDB\u5EA6"}`
    });
    const topbarRight = topbar.createDiv({ cls: "pm-topbar-actions" });
    const primaryTabs = topbarRight.createDiv({ cls: "pm-segmented-control pm-primary-switcher" });
    this.createPrimaryTab(primaryTabs, cfg.overviewTab1Name || "\u4EFB\u52A1\u603B\u89C8", "activity");
    this.createPrimaryTab(primaryTabs, cfg.overviewTab2Name || "\u9879\u76EE\u8FDB\u5EA6", "projects");
    if (isActivity) {
      const addTaskBtn = topbarRight.createEl("button", {
        text: "+ \u65B0\u5EFA\u4EFB\u52A1",
        cls: "pm-button pm-button-primary pm-compact-button",
        attr: { type: "button" }
      });
      addTaskBtn.addEventListener("click", () => {
        this.openCreateTaskModal("\u65B0\u5EFA\u4EFB\u52A1", snapshot.projects, {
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
        text: "\u5BFC\u51FA\u5168\u90E8\u6570\u636E",
        cls: "pm-button pm-button-ghost pm-compact-button",
        attr: { type: "button", title: "\u590D\u5236\u5B8C\u6574\u6570\u636E\u8FC1\u79FB JSON \u5230\u526A\u8D34\u677F" }
      });
      exportAllBtn.addEventListener("click", async () => {
        await copyTextToClipboard(this.plugin.store.exportAllRecordsAsDataMigrationJson());
        new import_obsidian17.Notice("\u5DF2\u590D\u5236\u5B8C\u6574\u6570\u636E\u8FC1\u79FB JSON");
      });
      const createProjectBtn = topbarRight.createEl("button", {
        text: "+ \u65B0\u589E\u9879\u76EE",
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
  async postponeOverdueTasksToday(overdueList) {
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
    new import_obsidian17.Notice(movedCount > 0 ? `\u5DF2\u5C06 ${movedCount} \u9879\u903E\u671F\u4EFB\u52A1\u987A\u5EF6\u81F3\u4ECA\u65E5\u540E\u7EED\u65F6\u6BB5` : "\u4ECA\u65E5\u5269\u4F59\u65F6\u6BB5\u4E0D\u8DB3\uFF0C\u8BF7\u624B\u52A8\u8C03\u6574\u65E5\u671F");
  }
  createPrimaryTab(container, label, key) {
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
  renderProjectsWorkspace(container, pages, projects, allTasks, allOccurrences, showCompletedTasks) {
    if (pages.length === 0 || projects.length === 0) {
      const empty = container.createDiv({ cls: "pm-empty-card" });
      empty.createEl("strong", { text: "\u8FD8\u6CA1\u6709\u521B\u5EFA\u4EFB\u4F55\u9879\u76EE" });
      empty.createDiv({ cls: "pm-muted", text: "\u521B\u5EFA\u7B2C\u4E00\u4E2A\u9879\u76EE\u540E\u5373\u53EF\u4F7F\u7528\u6811\u5F62\u8868\u683C\u3001\u56DB\u6CF3\u9053\u770B\u677F\u3001\u9636\u6BB5\u7518\u7279\u56FE\u4E0E\u601D\u7EF4\u5BFC\u56FE\u3002" });
      const btn = empty.createEl("button", { text: "+ \u521B\u5EFA\u9879\u76EE", cls: "pm-button pm-button-primary" });
      btn.addEventListener("click", () => this.openCreateProjectModal());
      return;
    }
    const tabBarWrap = container.createDiv({ cls: "pm-project-tabs-bar" });
    const tabs = tabBarWrap.createDiv({ cls: "pm-project-tabs" });
    pages.forEach((page, idx) => {
      const proj = projects.find((item) => item.id === page.projectId);
      const count = allTasks.filter((task) => task.projectId === page.projectId && task.kind === "simple").length;
      const isSelected = this.selectedProjectId === page.projectId;
      const tab = tabs.createEl("button", {
        cls: `pm-project-tab ${isSelected ? "is-active" : ""}`,
        attr: { type: "button", title: "\u70B9\u51FB\u5207\u6362\u9879\u76EE\uFF0C\u53F3\u952E\u53EF\u6392\u5E8F\u6216\u7F16\u8F91\u9879\u76EE" }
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
      container.createDiv({ cls: "pm-empty-card", text: "\u6240\u9009\u9879\u76EE\u4E0D\u5B58\u5728\u3002" });
      return;
    }
    const pageIndex = pages.findIndex((item) => item.projectId === project.id);
    const currentPage = pages[pageIndex];
    const projectTasks = allTasks.filter((task) => task.projectId === project.id).sort(compareSeriesTasks2);
    const projectOccurrences = allOccurrences.filter((occ) => occ.projectId === project.id);
    const hierarchy = buildProjectTaskHierarchy(projectTasks);
    const executableTasks = projectTasks.filter((task) => task.kind === "simple");
    const containerTasks = projectTasks.filter((task) => task.kind === "composite");
    const execSummary = this.plugin.store.getProjectExecutionSummary(project.id);
    const workspace = container.createDiv({ cls: "pm-project-workspace" });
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
      text: PROJECT_STATUS_TEXT[project.status] ?? "\u8FDB\u884C\u4E2D"
    });
    const manageProjectBtn = titleGroup.createEl("button", {
      cls: "pm-icon-button",
      attr: { type: "button", "aria-label": "\u7BA1\u7406\u9879\u76EE", title: "\u7F16\u8F91\u9879\u76EE\u6216\u8C03\u6574\u6807\u7B7E\u987A\u5E8F" }
    });
    (0, import_obsidian17.setIcon)(manageProjectBtn, "settings-2");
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
      text: `${execSummary.progress}% (\u5DF2\u5B8C\u6210 ${execSummary.completedSteps} / ${execSummary.totalSteps} \u6B21)`
    });
    renderMiniWeekRingsStrip(slimLeft, this.weekAnchor, projectOccurrences);
    const slimRight = slimHeader.createDiv({ cls: "pm-project-slim-right" });
    const viewTabs = slimRight.createDiv({ cls: "pm-segmented-control" });
    [
      ["table", "\u8868\u683C"],
      ["board", "\u770B\u677F"],
      ["gantt", "\u7518\u7279\u56FE"],
      ["mindmap", "\u601D\u7EF4\u5BFC\u56FE"]
    ].forEach(([key, label]) => {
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
        text: showCompletedTasks ? "\u663E\u793A\u5DF2\u5B8C\u6210" : "\u5DF2\u9690\u85CF\u5DF2\u5B8C\u6210",
        cls: `pm-button pm-compact-button pm-filter-toggle ${showCompletedTasks ? "is-active" : ""}`,
        attr: { type: "button", title: "\u4E0E\u8BBE\u7F6E\u9875\u201C\u663E\u793A\u5DF2\u5B8C\u6210\u4EFB\u52A1\u201D\u53CC\u5411\u540C\u6B65" }
      });
      filterBtn.addEventListener("click", async () => {
        await this.plugin.updateSettings({ showCompletedTasks: !this.config.showCompletedTasks });
      });
    }
    slimRight.createEl("button", { text: "\u6279\u91CF\u5BFC\u5165", cls: "pm-button pm-compact-button" }).addEventListener("click", () => {
      new BulkImportModal(this.app, {
        title: `\u6279\u91CF\u5BFC\u5165\u81F3\u300C${project.name}\u300D`,
        store: this.plugin.store,
        projectId: project.id,
        defaultDate: toDateKey(now()),
        allowedFormats: ["markdown-planned"]
      }).open();
    });
    const exportMdBtn = slimRight.createEl("button", {
      cls: "pm-icon-button",
      attr: { type: "button", title: "\u590D\u5236\u5F53\u524D\u9879\u76EE Markdown", "aria-label": "\u5BFC\u51FA\u9879\u76EE Markdown" }
    });
    (0, import_obsidian17.setIcon)(exportMdBtn, "download");
    exportMdBtn.addEventListener("click", async () => {
      try {
        const text = this.plugin.store.exportProjectAsFormattedText(project.id);
        if (!text.trim()) {
          new import_obsidian17.Notice("\u5F53\u524D\u9879\u76EE\u6682\u65E0\u4EFB\u52A1\u53EF\u5BFC\u51FA");
          return;
        }
        await copyTextToClipboard(text);
        new import_obsidian17.Notice(`\u5DF2\u590D\u5236\u300C${project.name}\u300D\u9879\u76EE Markdown`);
      } catch (error) {
        new import_obsidian17.Notice(error instanceof Error ? error.message : "\u5BFC\u51FA\u5931\u8D25");
      }
    });
    slimRight.createEl("button", { text: "+ \u65B0\u589E\u4EFB\u52A1", cls: "pm-button pm-button-primary pm-compact-button" }).addEventListener("click", () => {
      const today = toDateKey(now());
      this.openCreateTaskModal("\u65B0\u589E\u9879\u76EE\u4EFB\u52A1", projects, {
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
      empty.createEl("strong", { text: "\u8BE5\u9879\u76EE\u4E0B\u8FD8\u6CA1\u6709\u4EFB\u52A1" });
      empty.createDiv({ cls: "pm-muted", text: "\u70B9\u51FB\u53F3\u4E0A\u89D2\u201C+ \u65B0\u589E\u4EFB\u52A1\u201D\u6216\u201C\u6279\u91CF\u5BFC\u5165\u201D\u5F00\u59CB\u89C4\u5212\u3002" });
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
          this.openCreateTaskModal("\u65B0\u589E\u9636\u6BB5\u5BB9\u5668", projects, {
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
  openProjectTabMenu(event, page, project, index, total) {
    event.preventDefault();
    event.stopPropagation();
    const menu = new import_obsidian17.Menu();
    if (project) {
      menu.addItem(
        (item) => item.setTitle("\u7F16\u8F91\u9879\u76EE\u5C5E\u6027").setIcon("square-pen").onClick(() => this.openEditProjectModal(project))
      );
    }
    if (index > 0) {
      menu.addItem(
        (item) => item.setTitle("\u5411\u524D\u79FB\u52A8\u6807\u7B7E").setIcon("arrow-left").onClick(async () => {
          await this.plugin.store.reorderProgressPage(page.projectId, -1);
        })
      );
    }
    if (index < total - 1) {
      menu.addItem(
        (item) => item.setTitle("\u5411\u540E\u79FB\u52A8\u6807\u7B7E").setIcon("arrow-right").onClick(async () => {
          await this.plugin.store.reorderProgressPage(page.projectId, 1);
        })
      );
    }
    if (project) {
      menu.addSeparator();
      menu.addItem(
        (item) => item.setTitle("\u5220\u9664\u9879\u76EE").setIcon("trash-2").onClick(async () => {
          if (!window.confirm(`\u786E\u5B9A\u5220\u9664\u9879\u76EE\u300C${project.name}\u300D\u53CA\u5176\u5168\u90E8\u4EFB\u52A1\u5417\uFF1F`)) {
            return;
          }
          await this.plugin.store.deleteProject(project.id);
        })
      );
    }
    menu.showAtMouseEvent(event);
  }
  openCreateProjectModal() {
    new ProjectModal(this.app, {
      title: "\u65B0\u589E\u9879\u76EE",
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
  openEditProjectModal(project) {
    new ProjectModal(this.app, {
      title: "\u7F16\u8F91\u9879\u76EE",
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
  openSeriesTaskMenu(event, task) {
    event.preventDefault();
    event.stopPropagation();
    const menu = new import_obsidian17.Menu();
    menu.addItem(
      (item) => item.setTitle("\u7F16\u8F91\u4EFB\u52A1").setIcon("square-pen").onClick(() => {
        this.openEditTaskModal(task);
      })
    );
    if (task.kind === "composite") {
      menu.addItem(
        (item) => item.setTitle("\u6DFB\u52A0\u5B50\u4EFB\u52A1").setIcon("list-plus").onClick(() => {
          this.openCreateChildTaskModal(task);
        })
      );
    } else {
      menu.addSeparator();
      [
        ["todo", "\u72B6\u6001\u8BBE\u4E3A\uFF1A\u5F85\u529E"],
        ["doing", "\u72B6\u6001\u8BBE\u4E3A\uFF1A\u8FDB\u884C\u4E2D"],
        ["blocked", "\u72B6\u6001\u8BBE\u4E3A\uFF1A\u963B\u585E"],
        ["done", "\u72B6\u6001\u8BBE\u4E3A\uFF1A\u5DF2\u5B8C\u6210"]
      ].forEach(([status, label]) => {
        if (task.status === status) {
          return;
        }
        menu.addItem(
          (item) => item.setTitle(label).setIcon("arrow-right-left").onClick(async () => {
            await this.moveTaskToStatus(task, status);
          })
        );
      });
    }
    menu.addSeparator();
    menu.addItem(
      (item) => item.setTitle("\u5220\u9664").setIcon("trash-2").onClick(async () => {
        await this.plugin.store.deleteTask(task.id, "series");
      })
    );
    menu.showAtMouseEvent(event);
  }
  async moveTaskToStatus(task, status) {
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
  async addMindmapComment(taskId, parentCommentId) {
    new TextEntryModal(this.app, {
      title: "\u65B0\u589E\u8BC4\u8BED",
      uiThemeMode: this.config.uiThemeMode,
      description: "\u521B\u5EFA\u6302\u8F7D\u5728\u5F53\u524D\u8282\u70B9\u4E0B\u7684\u5BFC\u56FE\u8BC4\u8BED\u8282\u70B9\u3002",
      placeholder: "\u8F93\u5165\u8BC4\u8BED\u5185\u5BB9\u2026",
      onSubmit: async (value) => {
        await this.plugin.store.addTaskMindmapComment(taskId, value, parentCommentId ?? null);
      }
    }).open();
  }
  async editMindmapComment(comment) {
    new TextEntryModal(this.app, {
      title: "\u7F16\u8F91\u8BC4\u8BED",
      uiThemeMode: this.config.uiThemeMode,
      initialValue: comment.content,
      placeholder: "\u8F93\u5165\u65B0\u7684\u8BC4\u8BED\u5185\u5BB9\u2026",
      onSubmit: async (value) => {
        await this.plugin.store.updateTaskMindmapComment(comment.taskId, comment.id, { content: value });
      }
    }).open();
  }
  async deleteMindmapComment(comment) {
    if (!window.confirm("\u786E\u5B9A\u5220\u9664\u8BE5\u8BC4\u8BED\u53CA\u5176\u5B50\u8BC4\u8BED\u5206\u652F\uFF1F")) {
      return;
    }
    await this.plugin.store.deleteTaskMindmapComment(comment.taskId, comment.id);
  }
  openCreateTaskModal(title, projects, initial) {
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
  openEditTaskModal(task) {
    new TaskModal(this.app, {
      title: "\u7F16\u8F91\u4EFB\u52A1",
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
  openCreateChildTaskModal(parent) {
    this.openCreateTaskModal("\u65B0\u589E\u5B50\u4EFB\u52A1", this.plugin.store.getProjects(), {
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
  openEditOccurrenceModal(task) {
    const seriesTask = this.plugin.store.getTask(task.taskId);
    if (!seriesTask) {
      return;
    }
    new TaskModal(this.app, {
      title: "\u7F16\u8F91\u4EFB\u52A1\u5B9E\u4F8B",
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
};

// src/views/todayView.ts
var import_obsidian18 = require("obsidian");
var TODAY_VIEW_TYPE = "project-management-today-view";
var TodayTasksView = class extends BaseProjectView {
  constructor(leaf, plugin) {
    super(leaf, plugin);
  }
  getViewType() {
    return TODAY_VIEW_TYPE;
  }
  getDisplayText() {
    return "\u4ECA\u65E5\u4EFB\u52A1";
  }
  getIcon() {
    return "check-square";
  }
  async render() {
    const container = this.containerEl.children[1];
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
    const progress = totalCount === 0 ? 0 : Math.round(completedCount / totalCount * 100);
    const rawIncomplete = tasks.filter(isActionableOccurrence);
    const header = container.createDiv({ cls: "pm-sidebar-header" });
    const titleGroup = header.createDiv({ cls: "pm-sidebar-title-group" });
    const calIcon = titleGroup.createSpan({ cls: "pm-btn-icon" });
    (0, import_obsidian18.setIcon)(calIcon, "calendar-check-2");
    titleGroup.createEl("h2", { cls: "pm-tabular", text: `\u4ECA\u65E5\u4EFB\u52A1 \xB7 ${today.slice(5)}` });
    const summaryCard = container.createDiv({ cls: "pm-today-summary" });
    const summaryLeft = summaryCard.createDiv({ cls: "pm-today-summary-left" });
    renderMintProgressRing(summaryLeft, progress);
    const summaryCopy = summaryLeft.createDiv({ cls: "pm-today-summary-body" });
    summaryCopy.createDiv({ cls: "pm-today-summary-title", text: "\u4ECA\u65E5\u5DF2\u5B8C\u6210" });
    summaryCopy.createDiv({ cls: "pm-today-summary-ratio pm-tabular", text: `${completedCount} / ${totalCount} \u9879` });
    const actions = summaryCard.createDiv({ cls: "pm-inline-actions" });
    const desktopOpen = this.plugin.isDesktopTimelineOpen();
    const desktopClickThrough = this.plugin.isDesktopTimelineClickThrough();
    const pinFloatBtn = actions.createEl("button", {
      cls: `pm-icon-button ${desktopOpen ? "is-active" : ""}`,
      attr: {
        type: "button",
        title: desktopOpen ? desktopClickThrough ? "\u89E3\u9664\u684C\u9762\u65F6\u95F4\u7EBF\u9F20\u6807\u7A7F\u900F" : "\u5173\u95ED\u684C\u9762\u65F6\u95F4\u7EBF\u60AC\u6D6E\u7A97" : "\u6253\u5F00\u684C\u9762\u4ECA\u65E5\u65F6\u95F4\u7EBF\u60AC\u6D6E\u7A97",
        "aria-label": "\u684C\u9762\u4ECA\u65E5\u65F6\u95F4\u7EBF\u60AC\u6D6E\u7A97"
      }
    });
    (0, import_obsidian18.setIcon)(pinFloatBtn, desktopOpen && desktopClickThrough ? "lock-open" : "pin");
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
        title: cfg.showCompletedTasks ? "\u9690\u85CF\u5DF2\u5B8C\u6210\u9879" : "\u663E\u793A\u5DF2\u5B8C\u6210\u9879",
        "aria-label": "\u5207\u6362\u5DF2\u5B8C\u6210\u663E\u793A"
      }
    });
    (0, import_obsidian18.setIcon)(toggleDoneBtn, cfg.showCompletedTasks ? "eye" : "eye-off");
    toggleDoneBtn.addEventListener("click", async () => {
      await this.plugin.updateSettings({ showCompletedTasks: !this.config.showCompletedTasks });
    });
    const exportButton = actions.createEl("button", {
      cls: "pm-icon-button",
      attr: { type: "button", title: "\u590D\u5236\u4ECA\u65E5\u5F85\u529E\u6781\u7B80\u6E05\u5355", "aria-label": "\u5BFC\u51FA\u4ECA\u65E5\u6E05\u5355" }
    });
    (0, import_obsidian18.setIcon)(exportButton, "list-todo");
    exportButton.addEventListener("click", async () => this.copyIncompleteTasks(rawIncomplete));
    const addButton = actions.createEl("button", {
      cls: "pm-icon-button",
      attr: { type: "button", title: "\u65B0\u589E\u4ECA\u65E5\u4EFB\u52A1", "aria-label": "\u65B0\u589E\u4ECA\u65E5\u4EFB\u52A1" }
    });
    (0, import_obsidian18.setIcon)(addButton, "plus");
    addButton.addEventListener("click", () => {
      const suggested = this.plugin.store.getSuggestedTaskWindow(today);
      new TaskModal(this.app, {
        title: "\u65B0\u589E\u4ECA\u65E5\u4EFB\u52A1",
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
    const morning = [];
    const afternoon = [];
    const evening = [];
    const backlog = [];
    let hiddenCompletedCount = 0;
    const placeEntry = (entry, isAttentionOnly) => {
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
    const sortEntries = (arr) => arr.sort((a, b) => (a.startMinutes ?? 9999) - (b.startMinutes ?? 9999));
    sortEntries(morning);
    sortEntries(afternoon);
    sortEntries(evening);
    const sectionsWrap = container.createDiv({ cls: "pm-today-sections" });
    if (morning.length > 0 || morning.length === 0 && afternoon.length === 0 && evening.length === 0) {
      this.renderTimeZoneGroup(sectionsWrap, "\u{1F305} \u4E0A\u5348\u653B\u575A", morning, currentMinute, "\u4E0A\u5348\u6682\u65E0\u6392\u671F");
    }
    if (afternoon.length > 0) {
      this.renderTimeZoneGroup(sectionsWrap, "\u2600\uFE0F \u4E0B\u5348\u4E13\u6CE8", afternoon, currentMinute, "\u4E0B\u5348\u6682\u65E0\u6392\u671F");
    }
    if (evening.length > 0) {
      this.renderTimeZoneGroup(sectionsWrap, "\u{1F319} \u665A\u95F4\u51B2\u523A", evening, currentMinute, "\u665A\u95F4\u6682\u65E0\u6392\u671F");
    }
    if (backlog.length > 0) {
      this.renderTimeZoneGroup(sectionsWrap, "\u{1F4CC} \u7559\u610F / \u5F85\u6392\u671F", backlog, currentMinute, "");
    }
    if (!cfg.showCompletedTasks && hiddenCompletedCount > 0) {
      const hiddenHint = sectionsWrap.createDiv({ cls: "pm-today-hidden-done" });
      hiddenHint.createSpan({ cls: "pm-muted", text: `\u5DF2\u9690\u85CF\u5DF2\u5B8C\u6210\u4EFB\u52A1 ${hiddenCompletedCount} \u9879` });
      const showBtn = hiddenHint.createEl("button", {
        text: "\u663E\u793A",
        cls: "pm-button pm-button-ghost pm-xs-button",
        attr: { type: "button" }
      });
      showBtn.addEventListener("click", async () => {
        await this.plugin.updateSettings({ showCompletedTasks: true });
      });
    }
  }
  renderTimeZoneGroup(container, title, entries, currentMinute, emptyText) {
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
  renderFlatTodayRow(list, task, categoryLabel, currentMinute) {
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
        new import_obsidian18.Notice(error instanceof Error ? error.message : "\u66F4\u65B0\u5931\u8D25");
      }
    });
    const titleBtn = row.createEl("button", {
      cls: `pm-today-item-title ${isComplete ? "is-complete" : ""}`,
      text: task.title,
      attr: { type: "button", title: categoryLabel ? `${task.title} \xB7 ${categoryLabel}` : task.title }
    });
    titleBtn.addEventListener("click", () => this.openEditor(task));
    const right = row.createDiv({ cls: "pm-today-item-right pm-tabular" });
    if (isCurrent) {
      right.createSpan({ cls: "pm-pastel-pill is-amber", text: "\u{1F525} \u8FDB\u884C\u4E2D" });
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
      attr: { type: "button", "aria-label": "\u66F4\u591A\u64CD\u4F5C" }
    });
    (0, import_obsidian18.setIcon)(moreButton, "ellipsis");
    moreButton.addEventListener("click", (event) => this.openTaskMenu(event, task));
  }
  renderGroupedTodayRow(list, containerOcc, children, currentMinute) {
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
  async copyIncompleteTasks(tasks) {
    if (tasks.length === 0) {
      new import_obsidian18.Notice("\u4ECA\u5929\u6CA1\u6709\u672A\u5B8C\u6210\u4EFB\u52A1\u53EF\u5BFC\u51FA");
      return;
    }
    const text = this.plugin.store.exportTasksAsMinimalCompletionText(tasks);
    await copyTextToClipboard(text);
    new import_obsidian18.Notice("\u5DF2\u590D\u5236\u4ECA\u65E5\u5F85\u529E\u6781\u7B80\u6E05\u5355");
  }
  openTaskMenu(event, task) {
    event.preventDefault();
    event.stopPropagation();
    const menu = new import_obsidian18.Menu();
    menu.addItem(
      (item) => item.setTitle("\u7F16\u8F91\u4EFB\u52A1").setIcon("square-pen").onClick(() => {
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
      menu.addItem(
        (item) => item.setTitle("\u63D0\u524D\u7ED3\u675F\u7CFB\u5217").setIcon("calendar-x").onClick(async () => {
          await this.plugin.store.completeTaskSeries(task.taskId, task.date);
        })
      );
    }
    menu.addSeparator();
    menu.addItem(
      (item) => item.setTitle("\u5220\u9664").setIcon("trash-2").onClick(async () => {
        await this.plugin.store.deleteTaskOccurrence(task.taskId, task.date);
      })
    );
    menu.showAtMouseEvent(event);
  }
  openEditor(task) {
    const seriesTask = this.plugin.store.getTask(task.taskId);
    if (!seriesTask) {
      return;
    }
    this.openOccurrenceEditor(seriesTask, task);
  }
  openSeriesEditor(seriesTask) {
    new TaskModal(this.app, {
      title: "\u7F16\u8F91\u4EFB\u52A1",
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
  openCreateChildTaskModal(parent) {
    new TaskModal(this.app, {
      title: "\u65B0\u589E\u5B50\u4EFB\u52A1",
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
  openOccurrenceEditor(seriesTask, task) {
    new TaskModal(this.app, {
      title: "\u7F16\u8F91\u4EFB\u52A1\u5B9E\u4F8B",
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
};
function renderMintProgressRing(container, progress) {
  const clamped = Math.min(100, Math.max(0, progress));
  const ring = container.createDiv({ cls: "pm-progress-ring" });
  const radius = 17;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - clamped / 100 * circumference;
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

// src/main.ts
var ProjectManagementPlugin = class extends import_obsidian19.Plugin {
  constructor() {
    super(...arguments);
    this.settings = { ...DEFAULT_CONFIG };
    this.pendingSettings = {};
  }
  async onload() {
    await this.loadPluginSettings();
    this.store = new ProjectManagementStore(this.app, this.settings);
    try {
      await this.store.initialize();
      this.settings = this.store.getConfig();
      await this.savePluginSettings();
    } catch (error) {
      console.error(error);
      new import_obsidian19.Notice(error instanceof Error ? error.message : "\u63D2\u4EF6\u521D\u59CB\u5316\u5931\u8D25");
    }
    this.app.workspace.onLayoutReady(() => {
      void this.refreshStoreFromDisk(false);
      void this.scanNoteTasksInBackground();
    });
    this.registerView(OVERVIEW_VIEW_TYPE, (leaf) => new OverviewView(leaf, this));
    this.registerView(TODAY_VIEW_TYPE, (leaf) => new TodayTasksView(leaf, this));
    this.registerView(DIALOG_VIEW_TYPE, (leaf) => new QuickDialogView(leaf, this));
    this.registerView(DESKTOP_TIMELINE_VIEW_TYPE, (leaf) => new DesktopTimelineView(leaf, this));
    this.addRibbonIcon("layout-dashboard", "\u6253\u5F00\u9879\u76EE\u603B\u89C8", async () => {
      await this.activateOverviewView();
    });
    this.addRibbonIcon("check-square", "\u6253\u5F00\u4ECA\u65E5\u4EFB\u52A1", async () => {
      await this.activateTodayView();
    });
    this.addRibbonIcon("message-square-plus", "\u6253\u5F00\u5FEB\u901F\u8BB0\u5F55", async () => {
      await this.activateDialogView();
    });
    this.addRibbonIcon("pin", "\u684C\u9762\u4ECA\u65E5\u65F6\u95F4\u7EBF\uFF08\u6253\u5F00 / \u53D6\u6D88\u7A7F\u900F\uFF09", async () => {
      if (this.isDesktopTimelineOpen() && this.isDesktopTimelineClickThrough()) {
        this.toggleDesktopTimelineClickThrough(false);
        return;
      }
      await this.openDesktopTimeline();
    });
    this.addCommand({
      id: "open-project-overview",
      name: "\u6253\u5F00\u9879\u76EE\u603B\u89C8",
      callback: async () => this.activateOverviewView()
    });
    this.addCommand({
      id: "open-today-tasks",
      name: "\u6253\u5F00\u4ECA\u65E5\u4EFB\u52A1",
      callback: async () => this.activateTodayView()
    });
    this.addCommand({
      id: "open-quick-dialog",
      name: "\u6253\u5F00\u5FEB\u901F\u8BB0\u5F55",
      callback: async () => this.activateDialogView()
    });
    this.addCommand({
      id: "open-desktop-timeline",
      name: "\u6253\u5F00\u684C\u9762\u4ECA\u65E5\u65F6\u95F4\u7EBF\u60AC\u6D6E\u7A97",
      callback: async () => this.openDesktopTimeline()
    });
    this.addCommand({
      id: "toggle-desktop-timeline-click-through",
      name: "\u5207\u6362\u684C\u9762\u65F6\u95F4\u7EBF\u9F20\u6807\u70B9\u51FB\u7A7F\u900F",
      callback: () => this.toggleDesktopTimelineClickThrough()
    });
    this.addCommand({
      id: "close-desktop-timeline",
      name: "\u5173\u95ED\u684C\u9762\u4ECA\u65E5\u65F6\u95F4\u7EBF\u60AC\u6D6E\u7A97",
      callback: async () => this.closeDesktopTimeline()
    });
    this.addCommand({
      id: "scan-note-tasks",
      name: "\u626B\u63CF\u5168\u5E93\u9879\u76EE\u4EFB\u52A1\u5757",
      callback: async () => this.scanNoteTasksInBackground(true)
    });
    this.registerEvent(
      this.app.vault.on("modify", (file) => {
        if (file instanceof import_obsidian19.TFile && file.extension === "md") {
          window.setTimeout(() => {
            void this.store.syncNoteFile(file).catch((error) => console.error("Failed to sync note tasks", error));
          }, 600);
        }
      })
    );
    this.addSettingTab(new ProjectManagementSettingTab(this.app, this));
  }
  async onunload() {
    try {
      await this.store?.flushPendingWrites();
    } catch (error) {
      console.error("Failed to flush project management data before unload", error);
    }
    await this.app.workspace.detachLeavesOfType(DESKTOP_TIMELINE_VIEW_TYPE);
    await this.app.workspace.detachLeavesOfType(OVERVIEW_VIEW_TYPE);
    await this.app.workspace.detachLeavesOfType(TODAY_VIEW_TYPE);
    await this.app.workspace.detachLeavesOfType(DIALOG_VIEW_TYPE);
  }
  async updateSettings(patch) {
    const previousSettings = { ...this.settings };
    const nextSettings = { ...this.settings, ...patch };
    this.pendingSettings = {};
    this.settings = nextSettings;
    try {
      await this.store.setConfig(nextSettings);
      this.settings = this.store.getConfig();
      await this.savePluginSettings();
      this.refreshOpenViewHeaders();
    } catch (error) {
      this.settings = previousSettings;
      throw error;
    }
  }
  getDesktopTimelineViews() {
    return this.app.workspace.getLeavesOfType(DESKTOP_TIMELINE_VIEW_TYPE).map((leaf) => leaf.view).filter((view) => view instanceof DesktopTimelineView);
  }
  isDesktopTimelineOpen() {
    return this.app.workspace.getLeavesOfType(DESKTOP_TIMELINE_VIEW_TYPE).some((leaf) => leaf.view?.containerEl?.win && leaf.view.containerEl.win !== window);
  }
  isDesktopTimelineClickThrough() {
    return this.getDesktopTimelineViews().some((view) => view.isClickThroughEnabled());
  }
  async openDesktopTimeline(forceNewPopout = false) {
    if (!import_obsidian19.Platform.isDesktopApp) {
      new import_obsidian19.Notice("\u684C\u9762\u60AC\u6D6E\u65F6\u95F4\u7EBF\u4EC5\u652F\u6301\u684C\u9762\u7AEF Obsidian");
      return;
    }
    const leaves = this.app.workspace.getLeavesOfType(DESKTOP_TIMELINE_VIEW_TYPE);
    const inMainLeaves = leaves.filter((leaf) => !leaf.view?.containerEl?.win || leaf.view.containerEl.win === window);
    if (inMainLeaves.length > 0) {
      await Promise.all(inMainLeaves.map((leaf) => leaf.detach()));
    }
    const existingPopoutLeaf = this.app.workspace.getLeavesOfType(DESKTOP_TIMELINE_VIEW_TYPE).find((leaf) => leaf.view?.containerEl?.win && leaf.view.containerEl.win !== window);
    if (existingPopoutLeaf && !forceNewPopout) {
      const view = existingPopoutLeaf.view;
      if (view instanceof DesktopTimelineView) {
        view.focusHostWindow();
      }
      this.notifyDesktopTimelineStateChanged();
      return;
    }
    const popoutLeaf = this.app.workspace.openPopoutLeaf({
      size: {
        width: 340,
        height: 500
      }
    });
    await popoutLeaf.setViewState({
      type: DESKTOP_TIMELINE_VIEW_TYPE,
      active: true
    });
    this.notifyDesktopTimelineStateChanged();
  }
  async closeDesktopTimeline() {
    const views = this.getDesktopTimelineViews();
    views.forEach((view) => {
      if (view.isClickThroughEnabled()) {
        view.setClickThrough(false, false);
      }
    });
    await this.app.workspace.detachLeavesOfType(DESKTOP_TIMELINE_VIEW_TYPE);
    this.notifyDesktopTimelineStateChanged();
  }
  toggleDesktopTimelineClickThrough(forceState) {
    const views = this.getDesktopTimelineViews();
    if (views.length === 0) {
      new import_obsidian19.Notice("\u8BF7\u5148\u6253\u5F00\u684C\u9762\u4ECA\u65E5\u65F6\u95F4\u7EBF\u60AC\u6D6E\u7A97");
      return;
    }
    const targetState = forceState ?? !this.isDesktopTimelineClickThrough();
    views.forEach((view) => view.setClickThrough(targetState));
    this.notifyDesktopTimelineStateChanged();
  }
  notifyDesktopTimelineStateChanged() {
    for (const type of [OVERVIEW_VIEW_TYPE, TODAY_VIEW_TYPE]) {
      for (const leaf of this.app.workspace.getLeavesOfType(type)) {
        const view = leaf.view;
        void view.render?.();
      }
    }
  }
  refreshOpenViewHeaders() {
    for (const type of [OVERVIEW_VIEW_TYPE, TODAY_VIEW_TYPE, DIALOG_VIEW_TYPE, DESKTOP_TIMELINE_VIEW_TYPE]) {
      for (const leaf of this.app.workspace.getLeavesOfType(type)) {
        leaf.updateHeader?.();
      }
    }
  }
  async loadPluginSettings() {
    const loaded = await this.loadData();
    const merged = { ...DEFAULT_CONFIG, ...loaded ?? {} };
    this.settings = { ...merged, uiThemeMode: normalizeUiThemeMode(merged.uiThemeMode) };
  }
  async savePluginSettings() {
    await this.saveData(this.settings);
  }
  async activateOverviewView() {
    await this.activateInMainArea(OVERVIEW_VIEW_TYPE);
    void this.refreshStoreFromDisk();
  }
  async activateTodayView() {
    await this.activateInRightSidebar(TODAY_VIEW_TYPE);
    void this.refreshStoreFromDisk();
  }
  async activateDialogView() {
    await this.activateInRightSidebar(DIALOG_VIEW_TYPE);
    void this.refreshStoreFromDisk();
  }
  async activateInMainArea(type) {
    const leaves = this.app.workspace.getLeavesOfType(type);
    const misplacedLeaves = leaves.filter((leaf2) => leaf2.getRoot() === this.app.workspace.rightSplit);
    await Promise.all(misplacedLeaves.map((leaf2) => leaf2.detach()));
    const existingLeaf = leaves.find((leaf2) => leaf2.getRoot() !== this.app.workspace.rightSplit);
    const leaf = existingLeaf ?? this.app.workspace.getLeaf(true);
    if (!leaf) {
      return;
    }
    await leaf.setViewState({ type, active: true });
    await this.app.workspace.revealLeaf(leaf);
  }
  async activateInRightSidebar(type) {
    const leaves = this.app.workspace.getLeavesOfType(type);
    const misplacedLeaves = leaves.filter((leaf2) => leaf2.getRoot() !== this.app.workspace.rightSplit);
    await Promise.all(misplacedLeaves.map((leaf2) => leaf2.detach()));
    const existingLeaf = leaves.find((leaf2) => leaf2.getRoot() === this.app.workspace.rightSplit);
    const leaf = existingLeaf ?? this.app.workspace.getRightLeaf(false);
    if (!leaf) {
      return;
    }
    await leaf.setViewState({ type, active: true });
    await this.app.workspace.revealLeaf(leaf);
  }
  async refreshStoreFromDisk(notifyOnError = true) {
    if (!this.store) {
      return;
    }
    try {
      await this.store.refreshFromDisk();
      this.settings = this.store.getConfig();
      this.refreshOpenViewHeaders();
    } catch (error) {
      console.error("Failed to refresh project management data from disk", error);
      if (notifyOnError) {
        new import_obsidian19.Notice(error instanceof Error ? error.message : "\u5237\u65B0\u6570\u636E\u5931\u8D25");
      }
    }
  }
  async scanNoteTasksInBackground(notify = false) {
    if (!this.store) {
      return;
    }
    try {
      const count = await this.store.syncAllNoteTasks();
      if (notify) {
        new import_obsidian19.Notice(`\u5DF2\u540C\u6B65 ${count} \u4E2A\u7B14\u8BB0\u4EFB\u52A1`);
      }
    } catch (error) {
      console.error("Failed to scan note tasks", error);
      if (notify) {
        new import_obsidian19.Notice(error instanceof Error ? error.message : "\u626B\u63CF\u7B14\u8BB0\u4EFB\u52A1\u5931\u8D25");
      }
    }
  }
};
