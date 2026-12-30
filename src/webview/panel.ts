import { debounce } from "lodash";
import type { ExtensionContext, TextDocument, WebviewPanel } from "vscode";
import {
  Disposable,
  env,
  EventEmitter,
  Selection,
  TextEditorRevealType,
  Uri,
  ViewColumn,
  window,
  workspace,
} from "vscode";

import { renameKey } from "@/commands/manipulations/renameKey";
import { Config } from "@/core/config";
import { CurrentFile } from "@/core/currentFile";
import { Global } from "@/core/global";
import { KeyDetector } from "@/core/keyDetector";
import type { LocaleNode } from "@/core/nodes";
import { Translator } from "@/core/translator";
import { i18n } from "@/i18n";
import { EXT_EDITOR_ID } from "@/meta";
import { Protocol } from "@/protocol";
import type {
  EditorContext,
  EditTarget,
  KeySummary,
  NavigateKeyData,
  WebviewMessage,
} from "@/protocol/messages";

import { buildEditorHtml, createNonce } from "./html";

const LIST_DEBOUNCE_DELAY = 200;

export class EditorPanel {
  /** Only a single panel can exist at a time. */
  static currentPanel: EditorPanel | undefined;
  private static readonly _onDidChange = new EventEmitter<boolean>();
  static readonly onDidChange = EditorPanel._onDidChange.event;

  private readonly _panel: WebviewPanel;
  private readonly _protocol: Protocol;
  private readonly _disposables: Disposable[] = [];
  private _editingKey: string | undefined;
  /** The file whose keys are in the list */
  private _document: TextDocument | undefined;

  static createOrShow(ctx: ExtensionContext, column?: ViewColumn) {
    const panel = this.revive(ctx, undefined, column);
    panel.reveal(column);
    return panel;
  }

  /** Uses a panel that VS Code restored, or creates one. */
  static revive(
    ctx: ExtensionContext,
    panel?: WebviewPanel,
    column?: ViewColumn,
  ) {
    if (!EditorPanel.currentPanel) {
      EditorPanel.currentPanel = new EditorPanel(ctx, panel, column);
      EditorPanel._onDidChange.fire(true);
    }

    return EditorPanel.currentPanel;
  }

  private constructor(
    private readonly _ctx: ExtensionContext,
    panel?: WebviewPanel,
    column?: ViewColumn,
  ) {
    this._panel =
      panel ||
      window.createWebviewPanel(
        EXT_EDITOR_ID,
        i18n.t("editor.title"),
        column || ViewColumn.Active,
        { retainContextWhenHidden: true },
      );

    const { webview } = this._panel;
    webview.options = {
      enableScripts: true,
      localResourceRoots: [
        Uri.joinPath(_ctx.extensionUri, "res"),
        Uri.joinPath(_ctx.extensionUri, "dist/webview"),
      ],
    };

    this._protocol = new Protocol(
      async (message) => {
        await webview.postMessage(message);
      },
      (message) => this.handleMessage(message),
      {
        get extendConfig() {
          return {
            extensionRoot: webview
              .asWebviewUri(Uri.file(Config.extensionPath!))
              .toString(),
          };
        },
      },
    );

    const updateLists = debounce(() => {
      // the locales may be other ones
      this._protocol.updateConfig();
      this.sendKeys();
      this.sendCurrentFileContext();
    }, LIST_DEBOUNCE_DELAY);

    this._disposables.push(
      // the user closes the panel, or the extension does
      this._panel.onDidDispose(() => this.dispose()),
      webview.onDidReceiveMessage((message) =>
        this._protocol.handleMessages(message),
      ),
      CurrentFile.loader.onDidChange(() => {
        if (this._editingKey) this.openKey(this._editingKey);
        updateLists();
      }),
      new Disposable(() => updateLists.cancel()),
      workspace.onDidChangeConfiguration(() => updateLists()),
      Global.reviews.onDidChange((keypath) => {
        if (this._editingKey && (!keypath || this._editingKey === keypath))
          this.openKey(this._editingKey);
      }),
      Translator.onDidChange(() => this.sendTranslating()),
    );

    this.init();
  }

  private async handleMessage(message: WebviewMessage) {
    switch (message.type) {
      case "ready":
        this._protocol.updateI18nMessages();
        this.sendKeys();
        this.sendCurrentFileContext();
        this.sendTranslating();
        if (this._editingKey) this.openKey(this._editingKey);
        break;
      case "webview.refresh":
        this.init();
        break;
      case "navigate-key":
        await this.navigateKey(message.data);
        break;
      case "open-key":
        this.openKey(message.keypath);
        break;
      case "rename-key": {
        const keypath = await renameKey(message.keypath);
        if (keypath) this.openKey(keypath);
        break;
      }
    }
  }

  private reveal(column?: ViewColumn) {
    this._panel.reveal(
      column || this._panel.viewColumn || window.activeTextEditor?.viewColumn,
    );
  }

  private setContext(context: EditorContext) {
    this._protocol.postMessage({ type: "context", data: context });
  }

  private getSummary(key: string, node?: LocaleNode): KeySummary {
    const locales = Global.getVisibleLocales(CurrentFile.loader.locales);
    return {
      key,
      value: CurrentFile.loader.getValueByKey(
        key,
        Config.displayLanguage,
        Config.annotationMaxLength,
      ),
      missing: locales.filter((locale) => !node?.getValue(locale)).length,
    };
  }

  private sendKeys() {
    const nodes = Object.entries(CurrentFile.loader.flattenLocaleTree);
    this._protocol.postMessage({
      type: "keys",
      data: nodes.map(([key, node]) => this.getSummary(key, node)),
    });
  }

  private sendTranslating() {
    this._protocol.postMessage({
      type: "translating",
      data: [...Translator.current],
    });
  }

  /** Lists the keys of the active file, or of the last one that was. */
  sendCurrentFileContext() {
    const active = window.activeTextEditor?.document;
    if (active && Global.isLanguageIdSupported(active.languageId))
      this._document = active;

    const document = this._document;
    if (!document || document.isClosed) return this.setContext({});

    this.setContext({
      filepath: document.uri.fsPath,
      keys: KeyDetector.getKeys(document).map((key) => ({
        ...key,
        ...this.getSummary(key.key, CurrentFile.loader.getNodeByKey(key.key)),
      })),
    });
  }

  openKey(
    keypath: string,
    locale?: string,
    index?: number,
    editing?: EditTarget,
  ) {
    const node = CurrentFile.loader.getNodeByKey(keypath, true);
    if (!node) {
      if (this._editingKey !== keypath)
        window.showInformationMessage(i18n.t("prompt.key_is_group", keypath));
      return;
    }

    this._editingKey = keypath;
    this._protocol.postMessage({
      type: "route",
      route: "open-key",
      data: {
        locale,
        keypath,
        records: CurrentFile.loader.getShadowLocales(node),
        reviews: Global.reviews.getReviews(keypath),
        keyIndex: index,
        editing,
      },
    });
  }

  async navigateKey(data: NavigateKeyData) {
    if (!data.filepath) return;

    this.openKey(data.key, undefined, data.keyIndex);
    const doc = await workspace.openTextDocument(Uri.file(data.filepath));
    const editor = await window.showTextDocument(doc, ViewColumn.One);
    editor.selection = new Selection(
      doc.positionAt(data.end),
      doc.positionAt(data.start),
    );
    editor.revealRange(editor.selection, TextEditorRevealType.InCenter);
  }

  dispose() {
    if (EditorPanel.currentPanel !== this) return;
    EditorPanel.currentPanel = undefined;

    this._panel.dispose();
    Disposable.from(...this._disposables).dispose();

    EditorPanel._onDidChange.fire(false);
  }

  private init() {
    this._protocol.ready = false;
    this._panel.iconPath = Uri.joinPath(this._ctx.extensionUri, "res/logo.svg");

    const { webview } = this._panel;
    const getUri = (file: string) =>
      webview
        .asWebviewUri(
          Uri.joinPath(this._ctx.extensionUri, "dist/webview", file),
        )
        .toString();

    webview.html = buildEditorHtml({
      title: i18n.t("editor.title"),
      language: env.language,
      nonce: createNonce(),
      cspSource: webview.cspSource,
      scriptUri: getUri("main.js"),
      styleUri: getUri("main.css"),
    });
  }

  /** Whether the page has loaded. */
  get isReady() {
    return this._protocol.ready;
  }

  get visible() {
    return this._panel.visible;
  }
}
