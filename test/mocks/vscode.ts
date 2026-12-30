/**
 * A small stand-in for the `vscode` module, for the unit tests. It only has
 * what the modules need to load, and what the code under test uses. What needs
 * more of VS Code is tested in the real one, see `test/e2e`.
 */

type Listener<T> = (event: T) => void;

export class Disposable {
  constructor(readonly dispose: () => void) {}

  static from(...items: { dispose: () => void }[]) {
    return new Disposable(() => items.forEach((item) => item.dispose()));
  }
}

export class EventEmitter<T> {
  private readonly listeners = new Set<Listener<T>>();

  event = (listener: Listener<T>) => {
    this.listeners.add(listener);
    return new Disposable(() => this.listeners.delete(listener));
  };

  fire(event: T) {
    this.listeners.forEach((listener) => listener(event));
  }

  dispose() {
    this.listeners.clear();
  }
}

export class TreeItem {
  constructor(
    public label?: string,
    public collapsibleState?: number,
  ) {}
}

export const TreeItemCollapsibleState = { None: 0, Collapsed: 1, Expanded: 2 };
export const ViewColumn = { Active: -1, One: 1, Two: 2 };

export const env = { language: "en", machineId: "test" };

export class CancellationTokenSource {
  token = { isCancellationRequested: false };
  cancel() {
    this.token.isCancellationRequested = true;
  }
  dispose() {}
}

export const LanguageModelChatMessage = {
  User: (content: string) => ({ content }),
};

export const lm = {
  selectChatModels: async (): Promise<unknown[]> => [],
};

/** Every setting is unset. */
export const workspace = {
  getConfiguration: () => ({ get: () => undefined }),
  workspaceFolders: [],
};

export const window = {
  createOutputChannel: () => ({ appendLine: () => undefined }),
};
export const commands = {};
