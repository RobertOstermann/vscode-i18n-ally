import { Disposable, RelativePattern, workspace } from "vscode";

import { FILEWATCHER_TIMEOUT } from "@/meta";
import { Log } from "@/utils/log";

export type FileChangeType = "create" | "change" | "delete";

/** Reports the changes of the files in a folder, a moment after they happen. */
export const watchLocaleFiles = (
  dirpath: string,
  onChange: (type: FileChangeType, filepath: string) => void,
): Disposable => {
  Log.info(`\n👀 Watching change on ${dirpath}`);
  const watcher = workspace.createFileSystemWatcher(
    new RelativePattern(dirpath, "**/*"),
  );
  const timers = new Set<NodeJS.Timeout>();

  const notify =
    (type: FileChangeType) =>
    ({ fsPath }: { fsPath: string }) => {
      const timer = setTimeout(() => {
        timers.delete(timer);
        onChange(type, fsPath);
      }, FILEWATCHER_TIMEOUT);
      timers.add(timer);
    };

  return Disposable.from(
    watcher,
    watcher.onDidChange(notify("change")),
    watcher.onDidCreate(notify("create")),
    watcher.onDidDelete(notify("delete")),
    new Disposable(() => timers.forEach((timer) => clearTimeout(timer))),
  );
};
