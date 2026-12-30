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

/** Like the real one, only the constructor sets fields. */
export class TreeItem {
  label?: string;
  resourceUri?: unknown;

  constructor(
    label: string | object,
    public collapsibleState = 0,
  ) {
    if (typeof label === "string") this.label = label;
    else this.resourceUri = label;
  }
}

export class Position {
  constructor(
    readonly line: number,
    readonly character: number,
  ) {}
}

export class Range {
  constructor(
    readonly start: Position,
    readonly end: Position,
  ) {}
}

export class RelativePattern {
  constructor(
    readonly base: string,
    readonly pattern: string,
  ) {}
}

export const Uri = {
  file: (fsPath: string) => ({ fsPath }),
  parse: (value: string) => ({ value }),
};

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
