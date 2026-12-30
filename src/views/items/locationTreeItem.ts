import type { ExtensionContext, Location } from "vscode";
import { TreeItem } from "vscode";

export class LocationTreeItem extends TreeItem {
  constructor(
    ctx: ExtensionContext,
    public readonly location: Location,
  ) {
    super(location.uri);
    const { range, uri } = location;
    this.description = `${range.start.line + 1}:${range.start.character + 1}`;
    this.command = {
      title: "",
      command: "vscode.open",
      arguments: [uri, { selection: range }],
    };
  }
}
