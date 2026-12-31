import { ItemView, WorkspaceLeaf } from "obsidian";
import type ProjectManagementPlugin from "../main";
import { PluginConfig } from "../types";

export abstract class BaseProjectView extends ItemView {
  protected plugin: ProjectManagementPlugin;

  constructor(leaf: WorkspaceLeaf, plugin: ProjectManagementPlugin) {
    super(leaf);
    this.plugin = plugin;
  }

  protected get config(): PluginConfig {
    return this.plugin.store ? this.plugin.store.getConfig() : this.plugin.settings;
  }

  async onOpen(): Promise<void> {
    this.registerEvent(
      this.plugin.store.on("changed", () => {
        this.plugin.settings = this.plugin.store.getConfig();
        (this.leaf as WorkspaceLeaf & { updateHeader?: () => void }).updateHeader?.();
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

  protected onThemeCssChange(): void {
    // CSS custom properties adapt instantaneously; subclasses (e.g. popout desktop widget) can hook here.
  }

  abstract render(): Promise<void>;
}
