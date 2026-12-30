import type { ExtensionContext } from "vscode";
import { TreeItemCollapsibleState } from "vscode";

import { Commands } from "@/commands/commands";
import { Config } from "@/core/config";
import { CurrentFile } from "@/core/currentFile";
import type { Node } from "@/core/nodes";
import { Translator } from "@/core/translator";
import { i18n } from "@/i18n";
import { ROOT_KEY } from "@/utils/flat";
import { NodeHelper } from "@/utils/nodeHelper";
import { decorateLocale } from "@/utils/unicodeDecorator";
import { resolveFlattenRoot, resolveFlattenRootKeypath } from "@/utils/utils";
import { EditorPanel } from "@/webview/panel";

import { BaseTreeItem } from "./base";

const getLabel = (node: Node, flatten: boolean) => {
  if (node.type === "record") return decorateLocale(node.locale);
  if (flatten) return resolveFlattenRootKeypath(node.keypath);
  return node.keyname === ROOT_KEY ? "<root>" : node.keyname;
};

export class LocaleTreeItem extends BaseTreeItem {
  public readonly node: Node;

  constructor(
    ctx: ExtensionContext,
    node: Node,
    public readonly flatten = false,
    public readonly displayLocale?: string,
    public readonly listedLocales?: string[],
  ) {
    node = node.type === "record" ? node : resolveFlattenRoot(node);
    super(ctx, getLabel(node, flatten));

    this.node = node;
    this.tooltip = resolveFlattenRootKeypath(node.keypath);
    this.description = this.getDescription();
    this.iconPath = this.getNodeIcon();
    this.contextValue = this.getContext();

    if (this.editorMode)
      this.command = {
        command: Commands.open_in_editor,
        title: i18n.t("command.open_in_editor"),
        arguments: [this],
      };
    else if (node.type !== "record")
      this.collapsibleState = TreeItemCollapsibleState.Collapsed;
  }

  private getDescription() {
    if (this.node.type === "node")
      return this.node.getValue(this.displayLocale, true) ?? "";
    if (this.node.type === "record") return this.node.value;
    return "";
  }

  private getNodeIcon() {
    const { node } = this;
    if (Translator.isTranslating(node)) return this.getIcon("loading");
    if (node.type === "record") return this.getFlagIcon(node.locale);
    if (node.shadow) return this.getIcon("icon-unknown");
    if (node.type === "tree")
      return this.getIcon(node.isCollection ? "collection" : "namespace");
    return this.getIcon(this.description ? "string" : "string-missing");
  }

  private getContext() {
    const values: string[] = [this.node.type];

    if (this.node.readonly) values.push("readonly");
    else values.push("writable");

    if (NodeHelper.isOpenable(this.node)) values.push("openable");

    if (!this.editorMode) {
      if (NodeHelper.isTranslatable(this.node)) values.push("translatable");
      if (NodeHelper.isEditable(this.node)) values.push("editable");
    }

    return values.join("-");
  }

  get editorMode() {
    return (
      this.node.type === "node" &&
      (Config.preferEditor || !!EditorPanel.currentPanel)
    );
  }

  async getChildren(filter: (node: Node) => boolean = () => true) {
    if (this.editorMode) return [];

    let nodes: Node[] = [];
    if (this.node.type === "tree") nodes = Object.values(this.node.children);
    else if (this.node.type === "node")
      nodes = Object.values(
        CurrentFile.loader.getShadowLocales(this.node, this.listedLocales),
      );
    const items = nodes
      .filter(filter)
      .map((node) => new LocaleTreeItem(this.ctx, node, false));
    return items;
  }
}
