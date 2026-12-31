import { Project, Task, TaskInput, TaskMindmapComment } from "../../types";
import { now, toDateKey } from "../../utils/date";
import { SINGLE_TASK_RECURRENCE_COUNT } from "../../domain/taskRules";
import {
  aggregateTasksProgress,
  appendBadge,
  clamp,
  compareSeriesTasks,
  isTaskSeriesCompletedWithChildren,
  priorityLabel,
  priorityTone,
  recurrenceSummary,
  resolveTaskEffectiveStatus,
  seriesProgressWithChildren,
  statusLabel,
  truncateText
} from "./overviewHelpers";

const MINDMAP_ROOT_X = 72;
const MINDMAP_LEVEL_GAP = 272;
const MINDMAP_SIBLING_GAP = 128;
const MINDMAP_NODE_WIDTH = 220;
const MINDMAP_NODE_HEIGHT = 82;
const MINDMAP_VIEW_PADDING = 48;
const MINDMAP_MIN_ZOOM = 0.35;
const MINDMAP_MAX_ZOOM = 1.6;
const MINDMAP_ZOOM_STEP = 0.1;

type MindmapNode = {
  id: string;
  parentId?: string;
  type: "project" | "task" | "comment";
  label: string;
  summary?: string;
  task?: Task;
  comment?: TaskMindmapComment;
  x: number;
  y: number;
  width: number;
  height: number;
  storedX?: number;
  storedY?: number;
};

export type MindmapRenderCallbacks = {
  projects: Project[];
  projectProgressPercent: number;
  getSuggestedTaskWindow: (date: string) => { startTime: string; endTime: string };
  getLatestTask: (taskId: string) => Task | undefined;
  onRequestRerender: () => void;
  onOpenCreateTask: (title: string, projects: Project[], initial: TaskInput) => void;
  onOpenCreateChildTask: (parent: Task) => void;
  onOpenEditTask: (task: Task) => void;
  onConvertTaskToComposite: (taskId: string) => Promise<void>;
  onPatchTaskViewState: (taskId: string, viewState: Partial<Task["viewState"]>) => Promise<void>;
  onAddComment: (taskId: string, parentCommentId?: string) => Promise<void>;
  onEditComment: (comment: TaskMindmapComment) => Promise<void>;
  onDeleteComment: (comment: TaskMindmapComment) => Promise<void>;
  onUpdateCommentPositionOrParent: (
    taskId: string,
    commentId: string,
    patch: Partial<Pick<TaskMindmapComment, "parentCommentId" | "childOrder" | "x" | "y">>
  ) => Promise<void>;
};

export class ProjectMindmapController {
  private selectedNodeId: string | null = null;
  private zoom = 1;
  private pan = { x: 0, y: 0 };
  private viewport: HTMLElement | null = null;
  private content: HTMLElement | null = null;
  private zoomLabel: HTMLElement | null = null;
  private resizeObserver: ResizeObserver | null = null;
  private fitTimer: number | null = null;
  private nodes: MindmapNode[] = [];
  private projectId: string | null = null;
  private layoutSignature = "";
  private needsAutoFit = true;
  private viewportWidth = 0;
  private viewportHeight = 0;

  resetForProjectSwitch(): void {
    this.selectedNodeId = null;
    this.needsAutoFit = true;
  }

  requestAutoFit(): void {
    this.needsAutoFit = true;
  }

  destroy(): void {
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

  render(container: HTMLElement, project: Project, tasks: Task[], cb: MindmapRenderCallbacks): void {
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
    toolbarCopy.createDiv({ cls: "pm-muted", text: "单击节点查看与修改层级/评语，双击快速编辑，拖拽平移，Ctrl + 滚轮缩放。" });

    const toolbarActions = toolbar.createDiv({ cls: "pm-inline-actions" });
    toolbarActions
      .createEl("button", { text: "+ 新增根任务", cls: "pm-button pm-button-secondary pm-compact-button" })
      .addEventListener("click", () => {
        const today = toDateKey(now());
        cb.onOpenCreateTask("新增根任务", cb.projects, {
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
    zoomGroup.createEl("button", { text: "−", cls: "pm-button pm-button-secondary pm-compact-button" }).addEventListener("click", () =>
      this.stepZoom(-1)
    );
    this.zoomLabel = zoomGroup.createDiv({ cls: "pm-gantt-zoom-label pm-tabular", text: `${Math.round(this.zoom * 100)}%` });
    zoomGroup.createEl("button", { text: "+", cls: "pm-button pm-button-secondary pm-compact-button" }).addEventListener("click", () =>
      this.stepZoom(1)
    );
    toolbarActions.createEl("button", { text: "适应", cls: "pm-button pm-button-secondary pm-compact-button" }).addEventListener("click", () => {
      this.fitView();
    });
    toolbarActions.createEl("button", { text: "重置", cls: "pm-button pm-button-ghost pm-compact-button" }).addEventListener("click", () => {
      this.resetView();
    });

    const shell = outerShell.createDiv({ cls: "pm-mindmap-layout" });
    const canvasCard = shell.createDiv({ cls: "pm-mindmap-canvas-card" });
    const viewport = canvasCard.createDiv({ cls: "pm-mindmap-viewport" });
    const content = viewport.createDiv({ cls: "pm-mindmap-content" });
    const svg = content.createSvg("svg", { attr: { class: "pm-mindmap-svg" } });

    const branchTones = ["accent", "emerald", "violet", "amber", "blue"];
    const toneByNodeId = new Map<string, string>();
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

    const redrawConnections = (): void => {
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
            class:
              node.type === "comment"
                ? "pm-mindmap-line is-comment"
                : `pm-mindmap-line is-tone-${lineTone}`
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
        ]
          .filter(Boolean)
          .join(" ")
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
        element.addEventListener("dblclick", () => cb.onOpenEditTask(node.task!));
      }
      if (node.type === "comment" && node.comment) {
        element.addEventListener("dblclick", () => void cb.onEditComment(node.comment!));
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
          text: `整体进度 ${cb.projectProgressPercent}% · ${execTaskCount} 项任务`
        });
        element
          .createDiv({ cls: "pm-progress-track is-xs pm-mindmap-node-progress" })
          .createDiv({ cls: "pm-progress-fill", attr: { style: `width: ${cb.projectProgressPercent}%` } });
      } else if (node.task && node.type === "task") {
        const directChildren = tasks.filter((item) => (item.viewState.mindmap.parentTaskId ?? null) === node.task!.id);
        if (node.task.kind === "composite") {
          element.createDiv({ cls: "pm-task-title", text: node.label });
          const effStatus = resolveTaskEffectiveStatus(node.task, directChildren);
          const childAgg = aggregateTasksProgress(directChildren);
          const pct = childAgg.total === 0 ? 0 : Math.round((childAgg.completed / childAgg.total) * 100);
          const meta = element.createDiv({ cls: "pm-mindmap-node-meta" });
          appendBadge(meta, `${statusLabel(effStatus)} · ${directChildren.length} 项子任务`, `status-${effStatus}`);
          element
            .createDiv({ cls: "pm-progress-track is-xs pm-mindmap-node-progress" })
            .createDiv({ cls: `pm-progress-fill is-${effStatus}`, attr: { style: `width: ${pct}%` } });
        } else {
          const done = isTaskSeriesCompletedWithChildren(node.task, []);
          const head = element.createDiv({ cls: "pm-mindmap-node-head" });
          head.createSpan({ cls: `pm-square-mark ${done ? "is-done" : ""}` });
          head.createDiv({ cls: "pm-task-title", text: node.label });
          if (node.summary) {
            element.createDiv({ cls: "pm-mindmap-node-summary", text: node.summary });
          }
          const meta = element.createDiv({ cls: "pm-mindmap-node-meta" });
          appendBadge(meta, statusLabel(node.task.status), `status-${node.task.status}`);
          if (node.task.priority) {
            appendBadge(meta, priorityLabel(node.task.priority), priorityTone(node.task.priority));
          }
        }
      } else {
        element.createDiv({ cls: "pm-mindmap-node-summary", text: `💡 评语：${node.label}` });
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

  private renderInspector(
    container: HTMLElement,
    project: Project,
    tasks: Task[],
    node: MindmapNode | undefined,
    cb: MindmapRenderCallbacks
  ): void {
    container.empty();
    const topBar = container.createDiv({ cls: "pm-inspector-top" });
    topBar.createEl("h4", { text: "节点属性" });
    if (node?.task && node.type === "task") {
      const editBtn = topBar.createEl("button", {
        text: "编辑任务",
        cls: "pm-button pm-button-secondary pm-xs-button",
        attr: { type: "button" }
      });
      editBtn.addEventListener("click", () => cb.onOpenEditTask(node.task!));
    }

    if (!node) {
      container.createDiv({ cls: "pm-muted", text: "点击画布中的节点查看详情。" });
      return;
    }

    if (node.type === "project") {
      container.createEl("strong", { cls: "pm-inspector-title", text: project.name });
      container.createDiv({ cls: "pm-muted", text: "项目根节点，组织全部顶层任务与阶段容器。" });
      container
        .createEl("button", { text: "+ 新增根任务", cls: "pm-button pm-button-primary pm-compact-button" })
        .addEventListener("click", () => {
          const today = toDateKey(now());
          cb.onOpenCreateTask("新增根任务", cb.projects, {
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
        appendBadge(badges, "组合容器", "container");
        appendBadge(badges, `${statusLabel(effStatus)} · ${pct}%`, `status-${effStatus}`);
      } else {
        appendBadge(badges, `${statusLabel(task.status)} · ${pct}%`, `status-${task.status}`);
        if (task.priority) {
          appendBadge(badges, priorityLabel(task.priority), priorityTone(task.priority));
        }
        appendBadge(badges, recurrenceSummary(task.recurrence, task.recurrenceCount, task.recurrenceUntil, true), "repeat");
      }

      if (task.description?.trim()) {
        container.createDiv({ cls: "pm-inspector-desc", text: task.description });
      }

      if (task.kind === "composite") {
        const actions = container.createDiv({ cls: "pm-inline-actions" });
        actions
          .createEl("button", { text: "+ 新增子任务", cls: "pm-button pm-button-secondary pm-compact-button" })
          .addEventListener("click", () => cb.onOpenCreateChildTask(task));
      } else if (!(task.viewState.mindmap.parentTaskId ?? null)) {
        container
          .createEl("button", { text: "转为阶段容器", cls: "pm-button pm-button-ghost pm-xs-button" })
          .addEventListener("click", async () => {
            await cb.onConvertTaskToComposite(task.id);
            const updated = cb.getLatestTask(task.id);
            if (updated) {
              cb.onOpenEditTask(updated);
            }
          });
      }

      const relationCard = container.createDiv({ cls: "pm-inspector-block" });
      relationCard.createDiv({ cls: "pm-inspector-label", text: "上级容器" });
      const parentSelect = relationCard.createEl("select", { cls: "dropdown" });
      parentSelect.createEl("option", { value: "", text: `${project.name}（根节点）` });
      parentSelect.disabled = task.kind === "composite";
      const descendants = collectTaskDescendantIds(tasks, task.id);
      tasks
        .filter((candidate) => candidate.kind === "composite" && candidate.id !== task.id && !descendants.has(candidate.id))
        .forEach((candidate) => parentSelect.createEl("option", { value: candidate.id, text: candidate.title }));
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

      // Comments list directly inside Task Inspector (Scheme B)
      const commentsBlock = container.createDiv({ cls: "pm-inspector-block" });
      commentsBlock.createDiv({ cls: "pm-inspector-label", text: `导图评语 (${task.mindmapComments.length})` });
      if (task.mindmapComments.length > 0) {
        const list = commentsBlock.createDiv({ cls: "pm-inspector-comments" });
        task.mindmapComments.forEach((comment) => {
          const card = list.createDiv({
            cls: "pm-inspector-comment-card",
            attr: { title: "点击编辑评语" }
          });
          card.createDiv({ text: `💡 ${comment.content}` });
          card.createDiv({
            cls: "pm-inspector-comment-time pm-tabular",
            text: comment.updatedAt.slice(0, 16).replace("T", " ")
          });
          card.addEventListener("click", () => void cb.onEditComment(comment));
        });
      }
      const addCommentBtn = commentsBlock.createEl("button", {
        text: "+ 新增子评语",
        cls: "pm-button pm-button-secondary pm-compact-button pm-inspector-add-comment-btn",
        attr: { type: "button" }
      });
      addCommentBtn.addEventListener("click", () => void cb.onAddComment(task.id));

      const otherTasks = tasks.filter((item) => item.id !== task.id);
      if (otherTasks.length > 0) {
        const dependencyCard = container.createDiv({ cls: "pm-inspector-block" });
        dependencyCard.createDiv({ cls: "pm-inspector-label", text: "前置依赖" });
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
      actions.createEl("button", { text: "编辑评语", cls: "pm-button pm-button-primary pm-compact-button" }).addEventListener("click", () => {
        void cb.onEditComment(comment);
      });
      actions.createEl("button", { text: "+ 子评语", cls: "pm-button pm-button-secondary pm-compact-button" }).addEventListener("click", () => {
        void cb.onAddComment(comment.taskId, comment.id);
      });
      actions.createEl("button", { text: "删除", cls: "pm-button pm-button-danger pm-compact-button" }).addEventListener("click", () => {
        void cb.onDeleteComment(comment);
      });

      const relationCard = container.createDiv({ cls: "pm-inspector-block" });
      relationCard.createDiv({ cls: "pm-inspector-label", text: "挂载父节点" });
      const parentSelect = relationCard.createEl("select", { cls: "dropdown" });
      parentSelect.createEl("option", { value: "", text: "所属任务节点" });
      const ownerTask = tasks.find((item) => item.id === comment.taskId);
      const descendants = collectCommentDescendantIds(ownerTask?.mindmapComments ?? [], comment.id);
      (ownerTask?.mindmapComments ?? [])
        .filter((item) => item.id !== comment.id && !descendants.has(item.id))
        .forEach((item) => parentSelect.createEl("option", { value: item.id, text: truncateText(item.content, 24) }));
      parentSelect.value = comment.parentCommentId ?? "";
      parentSelect.addEventListener("change", async () => {
        await cb.onUpdateCommentPositionOrParent(comment.taskId, comment.id, {
          parentCommentId: parentSelect.value || null,
          childOrder: Date.now()
        });
      });
    }
  }

  private makeNodeDraggable(
    element: HTMLElement,
    node: MindmapNode,
    onPositionChange: () => void,
    cb: MindmapRenderCallbacks
  ): void {
    let startX = 0;
    let startY = 0;
    let originX = 0;
    let originY = 0;
    let moved = false;

    element.addEventListener("pointerdown", (event) => {
      if (node.type === "project") {
        return;
      }
      if ((event.target as HTMLElement).closest("button, select, input, textarea")) {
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

  private attachViewport(viewport: HTMLElement, content: HTMLElement): void {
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
      if ((event.target as HTMLElement).closest(".pm-mindmap-node")) {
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

    const stopPanning = (event: PointerEvent): void => {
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

  private stepZoom(direction: 1 | -1): void {
    if (!this.viewport) {
      return;
    }
    const nextZoom = clamp(roundZoom(this.zoom + direction * MINDMAP_ZOOM_STEP), MINDMAP_MIN_ZOOM, MINDMAP_MAX_ZOOM);
    this.zoomToPoint(this.viewport.clientWidth / 2, this.viewport.clientHeight / 2, nextZoom);
  }

  private zoomToPoint(pointX: number, pointY: number, nextZoom: number): void {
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

  private resetView(): void {
    this.zoom = 1;
    this.pan = { x: 0, y: 0 };
    this.needsAutoFit = false;
    this.applyTransform();
  }

  private fitView(): void {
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

  private scheduleFit(): void {
    if (this.fitTimer !== null) {
      window.clearTimeout(this.fitTimer);
    }
    this.fitTimer = window.setTimeout(() => {
      this.fitTimer = null;
      this.fitView();
    }, 120);
  }

  private applyTransform(): void {
    if (!this.content) {
      return;
    }
    this.content.style.transform = `translate(${this.pan.x}px, ${this.pan.y}px) scale(${this.zoom})`;
    this.zoomLabel?.setText(`${Math.round(this.zoom * 100)}%`);
  }

  private updateViewportSize(viewport: HTMLElement): boolean {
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
}

function buildMindmapNodes(project: Project, tasks: Task[]): MindmapNode[] {
  const rootId = `project:${project.id}`;
  const nodes: MindmapNode[] = [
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
  const nodeById = new Map<string, MindmapNode>([[rootId, nodes[0]]]);
  const childIdsByParent = new Map<string, string[]>();
  const tasksByParent = new Map<string | null, Task[]>();

  tasks.forEach((task) => {
    const parent = task.viewState.mindmap.parentTaskId ?? null;
    tasksByParent.set(parent, [...(tasksByParent.get(parent) ?? []), task]);
  });
  tasksByParent.forEach((items) =>
    items.sort((a, b) => a.viewState.mindmap.childOrder - b.viewState.mindmap.childOrder || compareSeriesTasks(a, b))
  );

  tasks.forEach((task) => {
    const summary = buildTaskMindmapSummary(task);
    const taskNode: MindmapNode = {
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
      const commentNode: MindmapNode = {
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
      ...task.mindmapComments
        .filter((comment) => (comment.parentCommentId ?? null) === null)
        .sort((a, b) => a.childOrder - b.childOrder)
        .map((comment) => `comment:${comment.id}`),
      ...(tasksByParent.get(task.id) ?? []).map((childTask) => `task:${childTask.id}`)
    ];
    childIdsByParent.set(`task:${task.id}`, childIds);
    task.mindmapComments.forEach((comment) => {
      const commentChildren = task.mindmapComments
        .filter((item) => (item.parentCommentId ?? null) === comment.id)
        .sort((a, b) => a.childOrder - b.childOrder)
        .map((item) => `comment:${item.id}`);
      childIdsByParent.set(`comment:${comment.id}`, commentChildren);
    });
  });

  let leafIndex = 0;
  const layoutBranch = (nodeId: string, depth: number): number => {
    const node = nodeById.get(nodeId);
    if (!node) {
      return 0;
    }
    const childIds = childIdsByParent.get(nodeId) ?? [];
    if (childIds.length === 0) {
      const fallbackY = leafIndex * MINDMAP_SIBLING_GAP;
      leafIndex += 1;
      node.x = node.type === "project" ? MINDMAP_ROOT_X : node.storedX ?? MINDMAP_ROOT_X + depth * MINDMAP_LEVEL_GAP;
      node.y = node.type === "project" ? fallbackY : node.storedY ?? fallbackY;
      return node.y + node.height / 2;
    }

    const childCenters = childIds.map((childId) => layoutBranch(childId, depth + 1));
    const fallbackY =
      childCenters.length === 1
        ? childCenters[0] - node.height / 2
        : (childCenters[0] + childCenters[childCenters.length - 1]) / 2 - node.height / 2;
    node.x = node.type === "project" ? MINDMAP_ROOT_X : node.storedX ?? MINDMAP_ROOT_X + depth * MINDMAP_LEVEL_GAP;
    node.y = node.type === "project" ? fallbackY : node.storedY ?? fallbackY;
    return node.y + node.height / 2;
  };

  layoutBranch(rootId, 0);
  return nodes;
}

function buildMindmapPath(parent: MindmapNode, node: MindmapNode): string {
  const startX = parent.x + parent.width;
  const startY = parent.y + parent.height / 2;
  const endX = node.x;
  const endY = node.y + node.height / 2;
  const midX = startX + Math.max(72, (endX - startX) / 2);
  return `M ${startX} ${startY} C ${midX} ${startY}, ${midX} ${endY}, ${endX} ${endY}`;
}

function measureMindmapBounds(nodes: MindmapNode[]): {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  width: number;
  height: number;
} {
  const minX = Math.min(...nodes.map((node) => node.x));
  const minY = Math.min(...nodes.map((node) => node.y));
  const maxX = Math.max(...nodes.map((node) => node.x + node.width));
  const maxY = Math.max(...nodes.map((node) => node.y + node.height));
  return { minX, minY, maxX, maxY, width: maxX - minX, height: maxY - minY };
}

function roundZoom(value: number): number {
  return Math.round(value * 100) / 100;
}

function buildTaskMindmapSummary(task: Task): string {
  const summary = task.description?.replace(/\s+/g, " ").trim() ?? "";
  return summary ? truncateText(summary, 72) : "";
}

function countDirectChildTasks(tasks: Task[], taskId: string): number {
  return tasks.filter((task) => (task.viewState.mindmap.parentTaskId ?? null) === taskId).length;
}

function collectTaskDescendantIds(tasks: Task[], taskId: string): Set<string> {
  const descendants = new Set<string>();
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

function collectCommentDescendantIds(comments: TaskMindmapComment[], commentId: string): Set<string> {
  const descendants = new Set<string>();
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
