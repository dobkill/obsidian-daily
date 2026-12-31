import { App, Modal, Notice, setIcon } from "obsidian";
import {
  Project,
  Task,
  TaskDeleteScope,
  TaskInput,
  TaskKind,
  TaskOccurrence,
  TaskPriority,
  TaskRecurrence,
  TaskStatus,
  TaskUpdateScope,
  UiThemeMode
} from "../types";
import { parseTimeToMinutes } from "../utils/date";
import { applyPmThemeMode } from "../utils/themeMode";
import { renderAttachedCompositeTaskCards } from "./compositeTaskCards";
import {
  PERMANENT_RECURRENCE_COUNT,
  SINGLE_TASK_RECURRENCE_COUNT,
  isPermanentCount,
  recurrenceLabel,
  statusLabel
} from "../domain/taskRules";

type TaskModalOptions = {
  title: string;
  uiThemeMode?: UiThemeMode;
  projects: Project[];
  initial: TaskInput;
  compositeParents?: Task[];
  childTasks?: Task[];
  existingTask?: Task;
  occurrenceContext?: TaskOccurrence;
  allowSingleDelete?: boolean;
  onSubmit: (input: TaskInput, scope: TaskUpdateScope) => Promise<void>;
  onDelete?: (scope: TaskDeleteScope) => Promise<void>;
  onCompleteSeries?: () => Promise<void>;
  onOpenSeriesEditor?: () => void;
  onCreateChildTask?: (parent: Task) => void;
  onOpenChildTask?: (task: Task) => void;
};

type RecurrenceMode = "single" | "periodic" | "permanent";

export class TaskModal extends Modal {
  private options: TaskModalOptions;

  constructor(app: App, options: TaskModalOptions) {
    super(app);
    this.options = options;
  }

  onOpen(): void {
    const { contentEl } = this;
    contentEl.empty();
    contentEl.addClass("pm-modal", "pm-task-modal");
    applyPmThemeMode(contentEl, { uiThemeMode: this.options.uiThemeMode ?? "obsidian" });

    const isOccurrenceEditor = Boolean(this.options.occurrenceContext);
    const state: TaskInput = { ...this.options.initial };
    state.kind = state.kind ?? "simple";
    state.recurrence = state.recurrence ?? "daily";
    if (state.recurrenceCount === undefined) {
      state.recurrenceCount = state.recurrenceUntil ? null : SINGLE_TASK_RECURRENCE_COUNT;
    }
    state.consumeRequiresCompletion = Boolean(state.consumeRequiresCompletion);
    state.subtasks = [];
    state.viewState = cloneTaskInputViewState(state.viewState);
    if (!isOccurrenceEditor && this.options.existingTask) {
      delete state.completed;
    }

    let recurrenceMode: RecurrenceMode = resolveRecurrenceMode(state);

    // 1. Top Segmented Type Bar (or Occurrence Header)
    const topBar = contentEl.createDiv({ cls: "pm-modal-top-bar" });
    const kindButtons = new Map<TaskKind, HTMLButtonElement>();

    if (!isOccurrenceEditor) {
      const kindSwitch = topBar.createDiv({ cls: "pm-segmented-control" });
      (
        [
          ["simple", "普通任务"],
          ["composite", "组合任务（阶段容器）"]
        ] as Array<[TaskKind, string]>
      ).forEach(([kindKey, label]) => {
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

    // 2. Context Notice Banner
    const isMultiSeries = Boolean(
      this.options.existingTask &&
        ((this.options.existingTask.recurrenceCount ?? 1) > 1 ||
          this.options.existingTask.occurrenceDates.length > 1 ||
          Boolean(this.options.existingTask.recurrenceUntil))
    );

    if (this.options.occurrenceContext) {
      const banner = contentEl.createDiv({ cls: "pm-modal-banner" });
      const infoIcon = banner.createSpan({ cls: "pm-btn-icon" });
      setIcon(infoIcon, "info");
      banner.createSpan({
        text: `正在编辑 ${this.options.occurrenceContext.occurrenceDate} 单次实例 · 保存仅修改当天，不影响整个系列`
      });
    } else if (isMultiSeries) {
      const banner = contentEl.createDiv({ cls: "pm-modal-banner" });
      const infoIcon = banner.createSpan({ cls: "pm-btn-icon" });
      setIcon(infoIcon, "info");
      banner.createSpan({
        text: "正在编辑重复任务系列 · 已有历史完成记录将自动保留"
      });
    }

    // 3. Distraction-Free Paper Title & Notes Area
    const paperHead = contentEl.createDiv({ cls: "pm-modal-paper-head" });
    const titleLine = paperHead.createDiv({ cls: "pm-modal-title-line" });
    const isVisuallyDone = Boolean(state.completed || state.status === "done");
    titleLine.createSpan({ cls: `pm-square-mark ${isVisuallyDone ? "is-done" : ""}` });

    const titleInput = titleLine.createEl("input", {
      cls: "pm-modal-title-input",
      attr: {
        type: "text",
        placeholder: state.kind === "composite" ? "输入阶段容器标题…" : "输入任务标题…"
      }
    });
    titleInput.value = state.title ?? "";
    titleInput.addEventListener("input", () => {
      state.title = titleInput.value;
    });

    const descInput = paperHead.createEl("textarea", {
      cls: "pm-modal-desc-input",
      attr: { placeholder: "添加备注或执行要点（可选）…" }
    });
    descInput.value = state.description ?? "";
    descInput.addEventListener("input", () => {
      state.description = descInput.value;
    });

    if (!state.title) {
      window.setTimeout(() => titleInput.focus(), 20);
    }

    // 4. Inline 4-Pill Attribute Bar (Project / Parent Container / Status / Priority)
    const pillBar = contentEl.createDiv({ cls: "pm-modal-pill-bar" });
    let dateInputEl!: HTMLInputElement;
    let startTimeInputEl!: HTMLInputElement;
    let endTimeInputEl!: HTMLInputElement;

    const compositeParents = this.options.compositeParents ?? [];
    const getSelectableParents = (): Task[] =>
      compositeParents
        .filter((task) => task.id !== this.options.existingTask?.id)
        .filter((task) => !state.projectId || task.projectId === state.projectId);

    const applyParentSchedule = (parent: Task): void => {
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

    const renderPillBar = (): void => {
      pillBar.empty();
      if (isOccurrenceEditor) {
        pillBar.addClass("is-hidden");
        return;
      }
      pillBar.removeClass("is-hidden");

      // Pill 1: Project (Royal Blue pastel)
      const projPill = pillBar.createDiv({ cls: "pm-pill-field is-blue" });
      const projDot = projPill.createSpan({ cls: "pm-pill-field-dot" });
      const activeProj = this.options.projects.find((p) => p.id === state.projectId);
      if (activeProj?.color) {
        projDot.style.backgroundColor = activeProj.color;
      }

      const projSelect = projPill.createEl("select", { attr: { "aria-label": "所属项目" } });
      projSelect.createEl("option", { value: "", text: "未归属项目" });
      this.options.projects.forEach((proj) => {
        projSelect.createEl("option", { value: proj.id, text: proj.name });
      });
      projSelect.value = state.projectId ?? "";
      projSelect.addEventListener("change", () => {
        state.projectId = projSelect.value || undefined;
        const currentParentId = state.viewState?.mindmap?.parentTaskId ?? "";
        if (currentParentId && !getSelectableParents().some((t) => t.id === currentParentId)) {
          state.viewState = withMindmapParent(state.viewState, null);
        }
        renderPillBar();
      });

      if (state.kind === "composite") {
        return;
      }

      // Pill 2: Parent Composite Container (Violet pastel)
      const parentOptions = getSelectableParents();
      if (parentOptions.length > 0) {
        const parentPill = pillBar.createDiv({ cls: "pm-pill-field is-violet" });
        const folderIcon = parentPill.createSpan({ cls: "pm-btn-icon" });
        setIcon(folderIcon, "folder");
        const parentSelect = parentPill.createEl("select", { attr: { "aria-label": "挂入阶段容器" } });
        parentSelect.createEl("option", { value: "", text: "独立任务（不挂入阶段）" });
        parentOptions.forEach((parent) => {
          const pName = this.options.projects.find((p) => p.id === parent.projectId)?.name ?? "未归属";
          parentSelect.createEl("option", {
            value: parent.id,
            text: state.projectId ? parent.title : `${pName} / ${parent.title}`
          });
        });
        parentSelect.value = state.viewState?.mindmap?.parentTaskId ?? "";
        parentSelect.addEventListener("change", () => {
          const parentTaskId = parentSelect.value || null;
          state.viewState = withMindmapParent(state.viewState, parentTaskId);
          const parent = parentTaskId ? parentOptions.find((t) => t.id === parentTaskId) : undefined;
          if (parent) {
            state.projectId = parent.projectId;
            applyParentSchedule(parent);
            renderPillBar();
          }
        });
      }

      // Pill 3: Status (Mint Emerald pastel)
      const statusPill = pillBar.createDiv({ cls: "pm-pill-field is-emerald" });
      statusPill.createSpan({ cls: `pm-status-dot is-${state.status ?? "todo"}` });
      const statusSelect = statusPill.createEl("select", { attr: { "aria-label": "任务状态" } });
      (["todo", "doing", "blocked", "done"] as TaskStatus[]).forEach((st) => {
        statusSelect.createEl("option", { value: st, text: statusLabel(st) });
      });
      statusSelect.value = state.status ?? "todo";
      statusSelect.addEventListener("change", () => {
        const nextStatus = statusSelect.value as TaskStatus;
        state.status = nextStatus;
        state.viewState = withBoardColumn(state.viewState, nextStatus);
        renderPillBar();
      });

      // Pill 4: Priority (Coral Rose pastel)
      const prioPill = pillBar.createDiv({ cls: "pm-pill-field is-rose" });
      const flagIcon = prioPill.createSpan({ cls: "pm-btn-icon" });
      setIcon(flagIcon, "flag");
      const prioSelect = prioPill.createEl("select", { attr: { "aria-label": "优先级" } });
      prioSelect.createEl("option", { value: "", text: "无优先级" });
      (
        [
          ["low", "低优先级"],
          ["medium", "中优先级"],
          ["high", "高优先级"],
          ["urgent", "紧急"]
        ] as Array<[TaskPriority, string]>
      ).forEach(([key, label]) => {
        prioSelect.createEl("option", { value: key, text: label });
      });
      prioSelect.value = state.priority ?? "";
      prioSelect.addEventListener("change", () => {
        state.priority = (prioSelect.value || undefined) as TaskPriority | undefined;
      });
    };

    // 5. Warm #FAF9F6 Schedule & Recurrence Card
    const scheduleCard = contentEl.createDiv({ cls: "pm-modal-schedule-card" });
    const dateTimeRow = scheduleCard.createDiv({ cls: "pm-schedule-card-row" });
    dateTimeRow.createSpan({ cls: "pm-schedule-row-label", text: "排期与时间窗" });

    const dtInputs = dateTimeRow.createDiv({ cls: "pm-schedule-inputs" });
    const datePill = dtInputs.createDiv({ cls: "pm-input-pill" });
    const calIcon = datePill.createSpan({ cls: "pm-btn-icon" });
    setIcon(calIcon, "calendar");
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
    setIcon(clockIcon, "clock");
    startTimeInputEl = timePill.createEl("input", { attr: { type: "time", placeholder: "09:00" } });
    startTimeInputEl.value = state.startTime ?? "";
    startTimeInputEl.addEventListener("change", () => {
      state.startTime = startTimeInputEl.value || undefined;
    });
    timePill.createSpan({ cls: "pm-muted", text: "→" });
    endTimeInputEl = timePill.createEl("input", { attr: { type: "time", placeholder: "10:00" } });
    endTimeInputEl.value = state.endTime ?? "";
    endTimeInputEl.addEventListener("change", () => {
      state.endTime = endTimeInputEl.value || undefined;
    });

    const recurrenceHost = scheduleCard.createDiv({ cls: "pm-recurrence-host" });
    const renderRecurrenceRows = (): void => {
      recurrenceHost.empty();
      if (isOccurrenceEditor || state.kind === "composite") {
        recurrenceHost.addClass("is-hidden");
        return;
      }
      recurrenceHost.removeClass("is-hidden");

      const modeRow = recurrenceHost.createDiv({ cls: "pm-schedule-card-row" });
      modeRow.createSpan({ cls: "pm-schedule-row-label", text: "重复模式" });
      const modeSwitch = modeRow.createDiv({ cls: "pm-segmented-control is-compact is-royal" });
      (
        [
          ["single", "单次任务"],
          ["periodic", "按周期重复"],
          ["permanent", "永久重复"]
        ] as Array<[RecurrenceMode, string]>
      ).forEach(([modeKey, label]) => {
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
            if (
              isPermanentCount(state.recurrenceCount) ||
              ((state.recurrenceCount ?? 0) <= SINGLE_TASK_RECURRENCE_COUNT && !state.recurrenceUntil)
            ) {
              state.recurrenceCount = defaultCountForRecurrence(state.recurrence);
            }
          }
          renderRecurrenceRows();
        });
      });

      if (recurrenceMode === "single") {
        return;
      }

      // Cycle details row
      const detailRow = recurrenceHost.createDiv({ cls: "pm-schedule-card-row" });
      const detailLeft = detailRow.createDiv({ cls: "pm-schedule-inputs" });

      const freqPill = detailLeft.createDiv({ cls: "pm-input-pill" });
      const freqSelect = freqPill.createEl("select", { attr: { "aria-label": "重复频率" } });
      (["daily", "weekly", "monthly"] as TaskRecurrence[]).forEach((cycle) => {
        freqSelect.createEl("option", { value: cycle, text: recurrenceLabel(cycle) });
      });
      freqSelect.value = state.recurrence ?? "daily";
      freqSelect.addEventListener("change", () => {
        state.recurrence = freqSelect.value as TaskRecurrence;
      });

      if (recurrenceMode === "periodic") {
        const countPill = detailLeft.createDiv({ cls: "pm-input-pill" });
        countPill.createSpan({ cls: "pm-muted", text: "共" });
        const countInput = countPill.createEl("input", {
          attr: { type: "number", min: "1", placeholder: "不限" }
        });
        countInput.value =
          state.recurrenceCount && !isPermanentCount(state.recurrenceCount) ? String(state.recurrenceCount) : "";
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
        countPill.createSpan({ cls: "pm-muted", text: "次" });

        const untilPill = detailLeft.createDiv({ cls: "pm-input-pill" });
        untilPill.createSpan({ cls: "pm-muted", text: "截止" });
        const untilInput = untilPill.createEl("input", { attr: { type: "date" } });
        untilInput.value = state.recurrenceUntil ?? "";
        untilInput.addEventListener("change", () => {
          state.recurrenceUntil = untilInput.value.trim() || null;
        });
        if (state.recurrenceUntil) {
          const clearUntil = untilPill.createEl("button", {
            cls: "pm-icon-button",
            text: "×",
            attr: { type: "button", title: "清除截止日" }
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

      // Sage Toggle Row for Consume Requires Completion / Rollover
      const toggleRow = recurrenceHost.createDiv({ cls: "pm-schedule-card-row" });
      const toggleWrap = toggleRow.createDiv({ cls: "pm-consume-toggle-row" });
      const copy = toggleWrap.createDiv({ cls: "pm-consume-copy" });
      copy.createSpan({
        text:
          recurrenceMode === "permanent"
            ? "未完成自动顺延（往期未完成实例自动顺延至今天且不漏记）"
            : "执行足额次数（仅勾选完成才消耗剩余次数，未完成自动顺延）"
      });

      if (recurrenceMode === "periodic" && this.options.existingTask) {
        const doneOccurrences = this.options.existingTask.occurrenceStates.filter((s) => Boolean(s.completedAt)).length;
        const cap = state.recurrenceCount && !isPermanentCount(state.recurrenceCount) ? state.recurrenceCount : null;
        const remainNote = cap !== null ? ` / ${cap} 次 (剩${Math.max(0, cap - doneOccurrences)}次)` : " 次";
        copy.createSpan({
          cls: "pm-pastel-pill is-emerald pm-tabular",
          text: `已完成 ${doneOccurrences}${remainNote}`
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

    // 6. Composite Subtask Section
    const subtaskHost = contentEl.createDiv();
    const renderSubtaskSection = (): void => {
      subtaskHost.empty();
      if (isOccurrenceEditor || state.kind !== "composite") {
        return;
      }
      const editor = subtaskHost.createDiv({ cls: "pm-subtask-editor" });
      const topRow = editor.createDiv({ cls: "pm-subtask-editor-header" });
      topRow.createDiv({
        cls: "pm-muted",
        text: this.options.existingTask
          ? "阶段容器的时间范围、状态与完成进度由挂入的子任务自动汇总推导。"
          : "先保存阶段容器，随后即可在容器下连续添加子任务。"
      });

      if (this.options.existingTask && this.options.onCreateChildTask) {
        const childBtn = topRow.createEl("button", {
          text: "+ 添加子任务",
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
        attached.createDiv({ cls: "pm-muted", text: `已挂入子任务（${childTasks.length}）` });
        renderAttachedCompositeTaskCards(attached, {
          tasks: childTasks,
          onEditTask: this.options.onOpenChildTask
            ? (task) => {
                this.close();
                this.options.onOpenChildTask?.(task);
              }
            : undefined
        });
      }
    };

    renderPillBar();
    renderRecurrenceRows();
    renderSubtaskSection();

    // 7. Clean Editorial Action Footer
    const footer = contentEl.createDiv({ cls: "pm-modal-actions" });
    const leftActions = footer.createDiv({ cls: "pm-modal-actions-secondary" });
    const rightActions = footer.createDiv({ cls: "pm-modal-actions-primary" });

    if (this.options.onDelete && this.options.existingTask) {
      if (this.options.allowSingleDelete) {
        const delSingle = leftActions.createEl("button", {
          text: "删除本次实例",
          cls: "pm-button pm-button-danger pm-compact-button",
          attr: { type: "button" }
        });
        delSingle.addEventListener("click", async () => {
          await this.options.onDelete?.("single");
          this.close();
        });
        if (isMultiSeries) {
          const delSeries = leftActions.createEl("button", {
            text: "删除任务系列",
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
          text: isMultiSeries ? "删除任务系列" : state.kind === "composite" ? "删除阶段容器" : "删除任务",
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
        text: isOccurrenceEditor ? "到本次为止结束系列" : "提前结束系列",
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
        text: "编辑整条系列",
        cls: "pm-button pm-button-secondary",
        attr: { type: "button" }
      });
      openSeriesBtn.addEventListener("click", () => {
        this.close();
        this.options.onOpenSeriesEditor?.();
      });
    }

    const cancelBtn = rightActions.createEl("button", {
      text: "取消",
      cls: "pm-button pm-button-secondary",
      attr: { type: "button" }
    });
    cancelBtn.addEventListener("click", () => this.close());

    const saveBtn = rightActions.createEl("button", {
      text: isOccurrenceEditor ? "保存本次" : this.options.existingTask ? "保存修改" : "保存任务",
      cls: "pm-button pm-button-primary",
      attr: { type: "button" }
    });
    saveBtn.addEventListener("click", async () => {
      try {
        await this.options.onSubmit(state, isOccurrenceEditor ? "occurrence" : "series");
        this.close();
      } catch (error) {
        new Notice(error instanceof Error ? error.message : "保存失败");
      }
    });
  }
}

function defaultCountForRecurrence(recurrence: TaskRecurrence): number {
  if (recurrence === "weekly") {
    return 4;
  }
  if (recurrence === "monthly") {
    return 3;
  }
  return 5;
}

function cloneTaskInputViewState(viewState: TaskInput["viewState"]): TaskInput["viewState"] {
  if (!viewState) {
    return undefined;
  }
  return {
    board: viewState.board ? { ...viewState.board } : undefined,
    gantt: viewState.gantt ? { ...viewState.gantt, dependencyIds: [...(viewState.gantt.dependencyIds ?? [])] } : undefined,
    mindmap: viewState.mindmap ? { ...viewState.mindmap } : undefined
  };
}

function withMindmapParent(viewState: TaskInput["viewState"], parentTaskId: string | null): TaskInput["viewState"] {
  return {
    ...(viewState ?? {}),
    mindmap: {
      ...(viewState?.mindmap ?? {}),
      parentTaskId,
      childOrder: viewState?.mindmap?.childOrder ?? Date.now(),
      expanded: viewState?.mindmap?.expanded ?? true
    }
  };
}

function withBoardColumn(viewState: TaskInput["viewState"], status: TaskStatus): TaskInput["viewState"] {
  return {
    ...(viewState ?? {}),
    board: {
      columnId: status,
      order: viewState?.board?.order ?? Date.now()
    }
  };
}

function resolveRecurrenceMode(state: TaskInput): RecurrenceMode {
  if (isPermanentCount(state.recurrenceCount)) {
    return "permanent";
  }
  if (
    (state.recurrence ?? "daily") === "daily" &&
    (state.recurrenceCount ?? SINGLE_TASK_RECURRENCE_COUNT) <= SINGLE_TASK_RECURRENCE_COUNT &&
    !state.recurrenceUntil
  ) {
    return "single";
  }
  return "periodic";
}
