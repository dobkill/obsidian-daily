import { Notice } from "obsidian";
import { Project, Task, TaskInput, TaskOccurrence } from "../../types";
import { parseTimeToMinutes } from "../../utils/date";
import {
  SINGLE_TASK_RECURRENCE_COUNT,
  isActionableOccurrence,
  isAttentionOccurrence,
  statusLabel
} from "../../domain/taskRules";
import { occurrenceExecutionLabel } from "../../domain/occurrenceSchedule";
import { resolvePastelTone, shortCategoryLabel } from "../../utils/themeMode";
import {
  CompositeDisplayOccurrence,
  isSyntheticCompositeOccurrence,
  summarizeOccurrenceDisplay
} from "../compositeDisplay";
import {
  compareWeekTasks,
  getCurrentTimeMinutes,
  isOccurrenceInCurrentWindow,
  isOccurrenceOverdue
} from "./overviewHelpers";

type FlatSwimlaneCard = {
  kind: "flat";
  occurrence: TaskOccurrence;
  categoryLabel: string;
  startMinutes: number | null;
};

type GroupedSwimlaneCard = {
  kind: "grouped";
  container: TaskOccurrence;
  children: TaskOccurrence[];
  categoryLabel: string;
  startMinutes: number | null;
};

type SwimlaneCardItem = FlatSwimlaneCard | GroupedSwimlaneCard;

export type SwimlaneBoardCallbacks = {
  selectedDateKey: string;
  todayDateKey: string;
  showCompletedTasks: boolean;
  flattenSingleChildContainers: boolean;
  projects: Project[];
  getProject: (projectId?: string) => Project | undefined;
  getTask: (taskId: string) => Task | undefined;
  getSuggestedTaskWindow: (date: string) => { startTime: string; endTime: string };
  onPostponeOverdueTasks: (overdueOccurrences: TaskOccurrence[]) => Promise<void>;
  onToggleOccurrenceCompletion: (taskId: string, date: string, completed: boolean) => Promise<void>;
  onOpenCreateTask: (title: string, projects: Project[], initial: TaskInput) => void;
  onOpenEditSeries: (task: Task) => void;
  onOpenEditOccurrence: (occurrence: TaskOccurrence) => void;
};

export function renderDaylightSwimlanes(
  container: HTMLElement,
  dayItems: CompositeDisplayOccurrence[],
  cb: SwimlaneBoardCallbacks
): void {
  const isTodaySelected = cb.selectedDateKey === cb.todayDateKey;
  const currentMinute = getCurrentTimeMinutes();

  const morningCards: SwimlaneCardItem[] = [];
  const afternoonCards: SwimlaneCardItem[] = [];
  const eveningCards: SwimlaneCardItem[] = [];
  const backlogCards: SwimlaneCardItem[] = [];
  const overdueMorningTasks: TaskOccurrence[] = [];

  const routeByStart = (card: SwimlaneCardItem, isAttentionOnly: boolean): void => {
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
      if (
        isTodaySelected &&
        !done &&
        isActionableOccurrence(parentOcc) &&
        startMin !== null &&
        startMin < 12 * 60 &&
        isOccurrenceOverdue(parentOcc, cb.todayDateKey, currentMinute)
      ) {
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

    // Composite container handling
    const visibleChildren = cb.showCompletedTasks
      ? entry.childOccurrences
      : entry.childOccurrences.filter((c) => !(c.completed || c.status === "done"));

    if (entry.childOccurrences.length === 0) {
      // Empty container goes cleanly to Backlog/Attention
      backlogCards.push({
        kind: "grouped",
        container: parentOcc,
        children: [],
        categoryLabel: project?.name || "阶段容器",
        startMinutes: null
      });
      return;
    }

    if (visibleChildren.length === 0) {
      return;
    }

    // When flatten mode is enabled (or container only has 1 child), flatten each child into its exact time-of-day swimlane!
    if (cb.flattenSingleChildContainers || visibleChildren.length === 1) {
      visibleChildren.forEach((child) => {
        const childDone = child.completed || child.status === "done";
        const startMin = parseTimeToMinutes(child.startTime);
        const isAttention = !childDone && isAttentionOccurrence(child);
        if (
          isTodaySelected &&
          !childDone &&
          isActionableOccurrence(child) &&
          startMin !== null &&
          startMin < 12 * 60 &&
          isOccurrenceOverdue(child, cb.todayDateKey, currentMinute)
        ) {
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
        if (
          isTodaySelected &&
          !childDone &&
          isActionableOccurrence(child) &&
          sm !== null &&
          sm < 12 * 60 &&
          isOccurrenceOverdue(child, cb.todayDateKey, currentMinute)
        ) {
          overdueMorningTasks.push(child);
        }
      });
      routeByStart(
        {
          kind: "grouped",
          container: parentOcc,
          children: sortedChildren,
          categoryLabel: project?.name || "组合阶段",
          startMinutes: firstStart
        },
        allAttention
      );
    }
  });

  const sortLane = (list: SwimlaneCardItem[]): SwimlaneCardItem[] =>
    list.sort((a, b) => (a.startMinutes ?? 9999) - (b.startMinutes ?? 9999));

  sortLane(morningCards);
  sortLane(afternoonCards);
  sortLane(eveningCards);

  const activeZone: "morning" | "afternoon" | "evening" | null = !isTodaySelected
    ? null
    : currentMinute < 12 * 60
      ? "morning"
      : currentMinute < 18 * 60
        ? "afternoon"
        : "evening";

  const board = container.createDiv({ cls: "pm-g-swimlanes" });

  // Lane 1: Morning (08:00 - 12:00)
  renderSwimlaneColumn(board, {
    stripeClass: "pm-top-stripe-blue",
    pillClass: "is-morning",
    title: "🌅 上午攻坚 (08:00 - 12:00)",
    isActiveZone: activeZone === "morning",
    cards: morningCards,
    emptyText: "上午暂无排期任务",
    defaultStartTime: "09:00",
    defaultEndTime: "09:45",
    defaultStatus: "doing",
    overdueActionCount: overdueMorningTasks.length,
    onPostponeOverdue: () => cb.onPostponeOverdueTasks(overdueMorningTasks),
    cb
  });

  // Lane 2: Afternoon (12:00 - 18:00)
  renderSwimlaneColumn(board, {
    stripeClass: "pm-top-stripe-emerald",
    pillClass: "is-afternoon",
    title: "☀️ 下午专注 (12:00 - 18:00)",
    isActiveZone: activeZone === "afternoon",
    cards: afternoonCards,
    emptyText: "下午暂无排期任务",
    defaultStartTime: "14:00",
    defaultEndTime: "15:00",
    defaultStatus: "doing",
    overdueActionCount: 0,
    cb
  });

  // Lane 3: Evening (18:00 - 23:00)
  renderSwimlaneColumn(board, {
    stripeClass: "pm-top-stripe-violet",
    pillClass: "is-evening",
    title: "🌙 晚间冲刺 (18:00 - 23:00)",
    isActiveZone: activeZone === "evening",
    cards: eveningCards,
    emptyText: "晚间暂无冲刺任务",
    defaultStartTime: "19:30",
    defaultEndTime: "20:15",
    defaultStatus: "doing",
    overdueActionCount: 0,
    cb
  });

  // Lane 4: Attention / Unscheduled Backlog
  renderSwimlaneColumn(board, {
    stripeClass: "pm-top-stripe-amber",
    pillClass: "is-backlog",
    title: `📌 留意 / 待排期 (${backlogCards.length})`,
    isActiveZone: false,
    cards: backlogCards,
    emptyText: "没有待办、阻塞或未排期项",
    defaultStartTime: undefined,
    defaultEndTime: undefined,
    defaultStatus: "todo",
    overdueActionCount: 0,
    showBottomAddButton: true,
    cb
  });
}

function renderSwimlaneColumn(
  board: HTMLElement,
  opts: {
    stripeClass: string;
    pillClass: string;
    title: string;
    isActiveZone: boolean;
    cards: SwimlaneCardItem[];
    emptyText: string;
    defaultStartTime?: string;
    defaultEndTime?: string;
    defaultStatus: "doing" | "todo";
    overdueActionCount: number;
    showBottomAddButton?: boolean;
    onPostponeOverdue?: () => Promise<void>;
    cb: SwimlaneBoardCallbacks;
  }
): void {
  const lane = board.createDiv({
    cls: `pm-g-lane ${opts.stripeClass} ${opts.isActiveZone ? "is-active-zone" : ""}`.trim()
  });

  const head = lane.createDiv({ cls: "pm-g-lane-head" });
  head.createSpan({ cls: `pm-g-lane-pill ${opts.pillClass}`, text: opts.title });

  if (opts.overdueActionCount > 0 && opts.onPostponeOverdue) {
    const postponeBtn = head.createEl("button", {
      text: "一键顺延逾期",
      cls: "pm-button pm-xs-button",
      attr: {
        type: "button",
        title: `将上午 ${opts.overdueActionCount} 项已过时段的未完成任务顺延至今日后续空闲时段`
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
      text: "+ 添加新任务",
      cls: "pm-button pm-button-ghost pm-compact-button",
      attr: { type: "button" }
    });
    addBtn.addEventListener("click", () => {
      opts.cb.onOpenCreateTask("新增任务", opts.cb.projects, {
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

function renderFlatSwimlaneCard(
  container: HTMLElement,
  item: FlatSwimlaneCard,
  cb: SwimlaneBoardCallbacks
): void {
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
      new Notice(error instanceof Error ? error.message : "更新失败");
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
    tags.createSpan({ cls: "pm-pastel-pill is-amber", text: "🔥 进行中" });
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

function renderGroupedSwimlaneCard(
  container: HTMLElement,
  item: GroupedSwimlaneCard,
  cb: SwimlaneBoardCallbacks
): void {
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
    text: item.children.length === 0 ? "空容器" : `${progress.completedSteps}/${progress.totalSteps}`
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
