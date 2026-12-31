import { App, Notice, PluginSettingTab, Setting } from "obsidian";
import type ProjectManagementPlugin from "./main";
import { AppendHeaderConfig, PluginConfig, UiThemeMode } from "./types";
import { copyTextToClipboard } from "./utils/clipboard";
import { formatDateTimePattern, now } from "./utils/date";
import { MARKDOWN_FORMAT_GUIDE } from "./utils/markdownGuide";
import { applyPmThemeMode } from "./utils/themeMode";

export class ProjectManagementSettingTab extends PluginSettingTab {
  plugin: ProjectManagementPlugin;

  constructor(app: App, plugin: ProjectManagementPlugin) {
    super(app, plugin);
    this.plugin = plugin;
  }

  display(): void {
    const { containerEl } = this;
    containerEl.empty();
    containerEl.addClass("pm-settings-container");
    this.plugin.settings = this.plugin.store.getConfig();
    applyPmThemeMode(containerEl, this.plugin.settings);

    const hero = containerEl.createDiv({ cls: "pm-settings-hero" });
    hero.createEl("h2", { text: "项目与任务管理 · 偏好设置" });
    hero.createDiv({
      cls: "pm-muted",
      text: "修改后实时同步至四泳道总览、项目看板、双侧边栏与桌面时间线小组件。"
    });

    // 1. 视图与显示设置
    const viewGroup = this.createSection(containerEl, "视图与显示", "自定义视觉主题、单子任务容器拍平显示、各面板标题及已完成任务可见性。");

    new Setting(viewGroup)
      .setName("界面视觉主题")
      .setDesc("默认完全跟随 Obsidian 全局亮/暗外观、第三方社区主题底色及“外观 → 主题色”强调色实时联动；也可单独指定浅色或深色面板。")
      .addDropdown((dropdown) =>
        dropdown
          .addOption("obsidian", "跟随 Obsidian 全局主题与主题色（推荐）")
          .addOption("light", "浅色面板（强调色跟随全局主题色）")
          .addOption("dark", "深色面板（强调色跟随全局主题色）")
          .setValue(this.plugin.settings.uiThemeMode ?? "obsidian")
          .onChange(async (value) => {
            await this.plugin.updateSettings({ uiThemeMode: value as UiThemeMode });
            this.display();
          })
      );

    new Setting(viewGroup)
      .setName("阶段容器在泳道与侧栏自动拍平显示")
      .setDesc("开启后，在任务总览四泳道与今日任务侧栏中直接按时段展示子任务，并将所属阶段容器转为精致彩色分类胶囊，大幅减少纵向高度。")
      .addToggle((toggle) =>
        toggle.setValue(this.plugin.settings.flattenSingleChildContainers ?? true).onChange(async (value) => {
          await this.plugin.updateSettings({ flattenSingleChildContainers: value });
        })
      );

    new Setting(viewGroup)
      .setName("显示已完成任务")
      .setDesc("控制项目进度表格、周任务图与今日任务面板是否显示已完成项（与视图内快捷开关双向同步）。")
      .addToggle((toggle) =>
        toggle.setValue(this.plugin.settings.showCompletedTasks).onChange(async (value) => {
          await this.plugin.updateSettings({ showCompletedTasks: value });
        })
      );

    new Setting(viewGroup)
      .setName("任务总览 Tab 名称")
      .addText((text) =>
        text.setValue(this.plugin.settings.overviewTab1Name).onChange(async (value) => {
          await this.plugin.updateSettings({ overviewTab1Name: value.trim() || "任务总览" });
        })
      );

    new Setting(viewGroup)
      .setName("项目进度 Tab 名称")
      .addText((text) =>
        text.setValue(this.plugin.settings.overviewTab2Name).onChange(async (value) => {
          await this.plugin.updateSettings({ overviewTab2Name: value.trim() || "项目进度" });
        })
      );

    new Setting(viewGroup)
      .setName("快速记录面板名称")
      .addText((text) =>
        text.setValue(this.plugin.settings.dialogTabName).onChange(async (value) => {
          await this.plugin.updateSettings({ dialogTabName: value.trim() || "快速记录" });
        })
      );

    new Setting(viewGroup)
      .setName("快速记录默认目标")
      .setDesc("打开快速记录侧边栏或草稿为空时默认选中的记录模式。")
      .addDropdown((dropdown) => {
        dropdown
          .addOption("daily-note", "写日记")
          .addOption("task-note", "追加笔记")
          .addOption("quick-task", "创建任务")
          .addOption("mindmap", "补充导图")
          .setValue(this.plugin.settings.defaultDialogTarget)
          .onChange(async (value) => {
            await this.plugin.updateSettings({ defaultDialogTarget: value as PluginConfig["defaultDialogTarget"] });
          });
      });

    // 2. 桌面今日时间线悬浮窗
    const desktopGroup = this.createSection(
      containerEl,
      "桌面今日时间线悬浮窗（桌面端）",
      "独立于主窗口的桌面小窗，保留主窗口时间线的同时支持置顶、半透明与鼠标点击穿透。"
    );

    new Setting(desktopGroup)
      .setName("悬浮窗快捷控制")
      .setDesc("一键打开/关闭独立桌面时间线，或在开启鼠标点击穿透后快速恢复交互。")
      .addButton((button) =>
        button
          .setButtonText(this.plugin.isDesktopTimelineOpen() ? "聚焦悬浮窗" : "打开桌面悬浮窗")
          .setCta()
          .onClick(async () => {
            await this.plugin.openDesktopTimeline();
            this.display();
          })
      )
      .addButton((button) =>
        button.setButtonText("解除鼠标穿透").onClick(() => {
          this.plugin.toggleDesktopTimelineClickThrough(false);
        })
      )
      .addButton((button) =>
        button.setButtonText("关闭悬浮窗").onClick(async () => {
          await this.plugin.closeDesktopTimeline();
          this.display();
        })
      );

    new Setting(desktopGroup)
      .setName("钉在桌面最前（置顶）")
      .setDesc("开启后悬浮时间线始终保持在其他软件窗口上方。")
      .addToggle((toggle) =>
        toggle.setValue(this.plugin.settings.desktopTimelineAlwaysOnTop ?? true).onChange(async (value) => {
          await this.plugin.updateSettings({ desktopTimelineAlwaysOnTop: value });
        })
      );

    new Setting(desktopGroup)
      .setName("悬浮窗不透明度")
      .setDesc(`当前：${Math.round((this.plugin.settings.desktopTimelineOpacity ?? 0.88) * 100)}%（范围 30% ~ 100%）。`)
      .addSlider((slider) =>
        slider
          .setLimits(30, 100, 2)
          .setValue(Math.round((this.plugin.settings.desktopTimelineOpacity ?? 0.88) * 100))
          .setDynamicTooltip()
          .onChange(async (value) => {
            await this.plugin.updateSettings({ desktopTimelineOpacity: Math.round(value) / 100 });
          })
      );

    new Setting(desktopGroup)
      .setName("悬浮窗内显示今日已完成项")
      .addToggle((toggle) =>
        toggle.setValue(Boolean(this.plugin.settings.desktopTimelineShowCompleted)).onChange(async (value) => {
          await this.plugin.updateSettings({ desktopTimelineShowCompleted: value });
        })
      );

    // 3. 任务与排程默认值
    const scheduleGroup = this.createSection(containerEl, "排程与时间默认值", "新建任务时的默认时间窗口以及冲突自动排程粒度。");

    new Setting(scheduleGroup)
      .setName("默认开始时间")
      .setDesc("当天尚无排期任务时，新增任务默认从该时间开始（HH:mm）。")
      .addText((text) => {
        text.inputEl.type = "time";
        return text.setValue(this.plugin.settings.defaultTaskStartTime).onChange(async (value) => {
          if (/^\d{2}:\d{2}$/.test(value.trim())) {
            await this.plugin.updateSettings({ defaultTaskStartTime: value.trim() });
          }
        });
      });

    new Setting(scheduleGroup)
      .setName("默认任务时长（分钟）")
      .addText((text) =>
        text.setValue(String(this.plugin.settings.defaultTaskDurationMinutes)).onChange(async (value) => {
          const parsed = Number(value);
          if (Number.isFinite(parsed) && parsed > 0) {
            await this.plugin.updateSettings({ defaultTaskDurationMinutes: Math.min(480, Math.floor(parsed)) });
          }
        })
      );

    new Setting(scheduleGroup)
      .setName("时间对齐粒度（分钟）")
      .setDesc("推荐排期窗口与冲突顺延对齐步长，默认 15 分钟。")
      .addText((text) =>
        text.setValue(String(this.plugin.settings.timeSlotMinutes)).onChange(async (value) => {
          const parsed = Number(value);
          if (Number.isFinite(parsed) && parsed > 0) {
            await this.plugin.updateSettings({ timeSlotMinutes: Math.min(60, Math.floor(parsed)) });
          }
        })
      );

    // 3. 日记与笔记追加
    const dailyGroup = this.createSection(containerEl, "日记与笔记追加", "快速记录写入日记或追加 Markdown 笔记时的路径与最近文件展示数量。");

    new Setting(dailyGroup)
      .setName("日记保存方式")
      .setDesc("可按日期每天生成一个独立文件，也可统一追加到单个汇总文件。")
      .addDropdown((dropdown) => {
        dropdown
          .addOption("per-day", "每天一个文件")
          .addOption("single-file", "汇总到单文件")
          .setValue(this.plugin.settings.dailyNoteMode)
          .onChange(async (value) => {
            await this.plugin.updateSettings({ dailyNoteMode: value as PluginConfig["dailyNoteMode"] });
            this.display();
          });
      });

    if (this.plugin.settings.dailyNoteMode === "per-day") {
      new Setting(dailyGroup)
        .setName("日记文件夹")
        .setDesc("按天生成日记时使用的 Vault 内相对目录。")
        .addText((text) =>
          text.setValue(this.plugin.settings.dailyNoteFolder).onChange(async (value) => {
            await this.plugin.updateSettings({ dailyNoteFolder: value.trim() || "日记" });
          })
        );

      new Setting(dailyGroup)
        .setName("日记文件名日期格式")
        .setDesc("支持 YYYY、MM、DD、HH、mm、ss，例如 YYYY-MM-DD。")
        .addText((text) =>
          text.setValue(this.plugin.settings.dailyNoteDateFormat).onChange(async (value) => {
            await this.plugin.updateSettings({ dailyNoteDateFormat: value.trim() || "YYYY-MM-DD" });
          })
        );
    } else {
      new Setting(dailyGroup)
        .setName("日记汇总文件路径")
        .setDesc("所有日记内容将统一追加到此文件，例如：日记/快速记录.md。")
        .addText((text) =>
          text.setValue(this.plugin.settings.dailyNoteSingleFilePath).onChange(async (value) => {
            await this.plugin.updateSettings({ dailyNoteSingleFilePath: value.trim() || "日记/快速记录.md" });
          })
        );
    }

    new Setting(dailyGroup)
      .setName("最近笔记快捷数量")
      .setDesc("快速记录“追加笔记”模式下展示的最近操作/修改笔记数量（1 ~ 30）。")
      .addText((text) =>
        text.setValue(String(this.plugin.settings.taskNoteRecentLimit)).onChange(async (value) => {
          const parsed = Number(value);
          if (Number.isFinite(parsed) && parsed > 0) {
            await this.plugin.updateSettings({ taskNoteRecentLimit: Math.min(30, Math.max(1, Math.floor(parsed))) });
          }
        })
      );

    // 4. 插入头配置
    this.renderAppendHeaderSettings(containerEl, "日记插入头", "快速记录“写日记”时自动插入的日期时间标题行。", "dailyNoteHeader");
    this.renderAppendHeaderSettings(containerEl, "笔记追加头", "快速记录“追加笔记”写入任意 Markdown 文件时自动插入的标题行。", "noteAppendHeader");

    // 5. 数据存储与格式文档
    const dataGroup = this.createSection(containerEl, "数据存储与格式说明", "管理插件 JSON 数据目录，查看或导出快速记录任务格式文档。");

    new Setting(dataGroup)
      .setName("数据目录路径")
      .setDesc("当前 Vault 内相对路径。目标目录已有有效插件数据时会直接加载；为空时用当前数据初始化。")
      .addText((text) =>
        text.setValue(this.plugin.settings.dataFolder).onChange((value) => {
          this.plugin.pendingSettings.dataFolder = value.trim();
        })
      )
      .addButton((button) =>
        button
          .setButtonText("应用")
          .setCta()
          .onClick(async () => {
            const path = this.plugin.pendingSettings.dataFolder ?? this.plugin.settings.dataFolder;
            const validation = await this.plugin.store.validateDataFolder(path);
            if (!validation.ok) {
              new Notice(validation.message ?? "数据目录不可用");
              return;
            }
            await this.plugin.updateSettings({ dataFolder: path });
            this.display();
            new Notice("数据目录已更新");
          })
      );

    new Setting(dataGroup)
      .setName("导出 Markdown 语法说明")
      .setDesc("在数据目录内生成一份包含数据迁移 JSON 与任务 Markdown 语法的说明文档。")
      .addButton((button) =>
        button.setButtonText("导出说明文件").onClick(async () => {
          const path = await this.plugin.store.exportMarkdownGuide();
          new Notice(`已导出到 ${path}`);
        })
      );

    this.renderMarkdownFormatGuide(dataGroup);
  }

  private createSection(containerEl: HTMLElement, title: string, description: string): HTMLElement {
    const wrapper = containerEl.createDiv({ cls: "pm-settings-group" });
    const head = wrapper.createDiv({ cls: "pm-settings-group-head" });
    head.createEl("h3", { text: title });
    head.createDiv({ cls: "pm-muted", text: description });
    return wrapper;
  }

  private renderMarkdownFormatGuide(containerEl: HTMLElement): void {
    const details = containerEl.createEl("details", { cls: "pm-settings-details" });
    const summary = details.createEl("summary", { cls: "pm-settings-details-summary" });
    summary.createSpan({ text: "查看快速记录完整格式规范（JSON / 极简完成 / 任务计划）" });

    const body = details.createDiv({ cls: "pm-settings-format-section" });
    const header = body.createDiv({ cls: "pm-settings-format-header" });
    header.createDiv({ cls: "pm-muted", text: "与 docs/markdown——type.md 及导出说明文件保持同步。" });
    const button = header.createEl("button", { text: "复制完整说明", cls: "pm-button pm-button-secondary pm-compact-button" });
    const textarea = body.createEl("textarea", {
      cls: "pm-settings-format-textarea pm-settings-format-guide-textarea",
      attr: { "aria-label": "快速记录格式完整说明", readonly: "true" }
    });
    textarea.value = MARKDOWN_FORMAT_GUIDE;
    button.addEventListener("click", async () => {
      await copyTextToClipboard(textarea.value);
      new Notice("已复制完整格式说明");
    });
  }

  private renderAppendHeaderSettings(
    containerEl: HTMLElement,
    title: string,
    description: string,
    key: "noteAppendHeader" | "dailyNoteHeader"
  ): void {
    const wrapper = this.createSection(containerEl, title, description);
    const current = this.plugin.settings[key];
    const previewEl = wrapper.createDiv({ cls: "pm-settings-header-preview" });
    const refreshPreview = (): void => {
      const cfg = this.plugin.settings[key];
      const text = formatHeaderPreview(cfg);
      previewEl.setText(text ? `当前输出预览：${text}` : "当前输出预览：（不插入标题行）");
    };
    refreshPreview();

    const update = async (patch: Partial<AppendHeaderConfig>, rerender = false): Promise<void> => {
      const next = { ...this.plugin.settings[key], ...patch };
      await this.plugin.updateSettings({ [key]: next } as Partial<PluginConfig>);
      refreshPreview();
      if (rerender) {
        this.display();
      }
    };

    new Setting(wrapper)
      .setName("启用插入头")
      .addToggle((toggle) =>
        toggle.setValue(current.enabled).onChange(async (value) => update({ enabled: value }, true))
      );

    if (!current.enabled) {
      return;
    }

    new Setting(wrapper)
      .setName("包含时间")
      .addToggle((toggle) =>
        toggle.setValue(current.includeTime).onChange(async (value) => update({ includeTime: value }, true))
      );

    new Setting(wrapper)
      .setName("标题级别（1~6）")
      .addText((text) =>
        text.setValue(String(current.headingLevel)).onChange(async (value) => {
          const parsed = Number(value);
          if (Number.isFinite(parsed)) {
            await update({ headingLevel: Math.min(6, Math.max(1, Math.floor(parsed))) });
          }
        })
      );

    new Setting(wrapper)
      .setName("日期格式")
      .setDesc("支持 YYYY、MM、DD。")
      .addText((text) =>
        text.setValue(current.dateFormat).onChange(async (value) => update({ dateFormat: value.trim() || "YYYY-MM-DD" }))
      );

    if (current.includeTime) {
      new Setting(wrapper)
        .setName("时间格式")
        .setDesc("支持 HH、mm、ss。")
        .addText((text) =>
          text.setValue(current.timeFormat).onChange(async (value) => update({ timeFormat: value.trim() || "HH:mm:ss" }))
        );

      new Setting(wrapper)
        .setName("日期时间分隔符")
        .addText((text) => text.setValue(current.separator).onChange(async (value) => update({ separator: value })));
    }

    new Setting(wrapper)
      .setName("前缀文字")
      .addText((text) => text.setValue(current.prefix).onChange(async (value) => update({ prefix: value })));

    new Setting(wrapper)
      .setName("后缀文字")
      .addText((text) => text.setValue(current.suffix).onChange(async (value) => update({ suffix: value })));
  }
}

function formatHeaderPreview(config: AppendHeaderConfig): string {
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
