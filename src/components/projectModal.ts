import { App, ButtonComponent, Modal, Notice, Setting } from "obsidian";
import { ProjectInput, ProjectStatus, UiThemeMode } from "../types";
import { applyPmThemeMode, resolveObsidianAccentHex } from "../utils/themeMode";

type ProjectModalOptions = {
  title: string;
  uiThemeMode?: UiThemeMode;
  initial: ProjectInput;
  onSubmit: (input: ProjectInput) => Promise<void>;
  onDelete?: () => Promise<void>;
};

const PROJECT_STATUS_LABELS: Record<ProjectStatus, string> = {
  active: "进行中",
  paused: "已暂停",
  completed: "已完成",
  archived: "已归档"
};

const COLOR_PRESETS = ["#3b82f6", "#10b981", "#8b5cf6", "#f59e0b", "#f43f5e", "#06b6d4", "#6366f1", "#64748b"];

export class ProjectModal extends Modal {
  private options: ProjectModalOptions;

  constructor(app: App, options: ProjectModalOptions) {
    super(app);
    this.options = options;
  }

  onOpen(): void {
    const { contentEl } = this;
    contentEl.empty();
    contentEl.addClass("pm-modal", "pm-project-modal");
    applyPmThemeMode(contentEl, { uiThemeMode: this.options.uiThemeMode ?? "obsidian" });
    contentEl.createEl("h2", { text: this.options.title });

    const state: ProjectInput = { ...this.options.initial };

    new Setting(contentEl)
      .setName("项目名称")
      .addText((text) =>
        text
          .setPlaceholder("输入项目名称")
          .setValue(state.name ?? "")
          .onChange((value) => {
            state.name = value;
          })
      );

    new Setting(contentEl)
      .setName("项目描述")
      .addTextArea((text) =>
        text
          .setPlaceholder("简要说明该项目的目标或阶段重点（可选）")
          .setValue(state.description ?? "")
          .onChange((value) => {
            state.description = value;
          })
      );

    let updateColorInput = (_val: string): void => undefined;
    const colorSetting = new Setting(contentEl)
      .setName("项目标识色")
      .addColorPicker((picker) => {
        const accentFallback = resolveObsidianAccentHex("#3b82f6");
        const initialHex = /^#[0-9a-fA-F]{6}$/.test(state.color ?? "") ? state.color! : accentFallback;
        state.color = initialHex;
        picker.setValue(initialHex).onChange((value) => {
          state.color = value;
          updateColorInput(value);
        });
        updateColorInput = (val: string): void => {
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

    new Setting(contentEl)
      .setName("项目状态")
      .addDropdown((dropdown) => {
        (Object.keys(PROJECT_STATUS_LABELS) as ProjectStatus[]).forEach((status) =>
          dropdown.addOption(status, PROJECT_STATUS_LABELS[status])
        );
        dropdown.setValue(state.status ?? "active");
        dropdown.onChange((value) => {
          state.status = value as ProjectStatus;
        });
      });

    const footer = contentEl.createDiv({ cls: "pm-modal-actions" });
    const leftActions = footer.createDiv({ cls: "pm-modal-actions-secondary" });
    const rightActions = footer.createDiv({ cls: "pm-modal-actions-primary" });

    if (this.options.onDelete) {
      new ButtonComponent(leftActions)
        .setButtonText("删除项目")
        .setWarning()
        .onClick(async () => {
          if (!window.confirm(`确定删除项目「${state.name || "当前项目"}」及其全部任务吗？`)) {
            return;
          }
          await this.options.onDelete?.();
          this.close();
        });
    }

    new ButtonComponent(rightActions).setButtonText("取消").onClick(() => this.close());

    new ButtonComponent(rightActions)
      .setButtonText("保存")
      .setCta()
      .onClick(async () => {
        try {
          await this.options.onSubmit(state);
          this.close();
        } catch (error) {
          new Notice(error instanceof Error ? error.message : "保存失败");
        }
      });
  }
}
