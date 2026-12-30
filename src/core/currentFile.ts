import { throttle } from "lodash";
import type { ExtensionContext, Uri } from "vscode";
import { EventEmitter, window, workspace } from "vscode";

import { ComposedLoader } from "@/core/loaders/composedLoader";
import { FluentVueSfcLoader } from "@/core/loaders/fluentVueSfcLoader";
import type { Loader } from "@/core/loaders/loader";
import { VueSfcLoader } from "@/core/loaders/vueSfcLoader";
import { Log } from "@/utils/log";

import { Analyst } from "./analyst";
import { Global } from "./global";
import { detectHardStrings } from "./hardStrings";
import type { DetectionResult } from "./types";

export class CurrentFile {
  static _vueSfcLoader: VueSfcLoader | null = null;
  static _fluentVueSfcLoader: FluentVueSfcLoader | null = null;
  static _composedLoader = new ComposedLoader();
  static _onInvalidate = new EventEmitter<boolean>();
  static _onInitialized = new EventEmitter<void>();
  static _onHardStringDetected = new EventEmitter<
    DetectionResult[] | undefined
  >();
  static _currentUri: Uri | undefined;

  static onInvalidate = CurrentFile._onInvalidate.event;
  static onHardStringDetected = CurrentFile._onHardStringDetected.event;
  static onInitialized = CurrentFile._onInitialized.event;

  static get VueSfc() {
    return Global.hasFeatureEnabled("VueSfc");
  }

  static get FluentVueSfc() {
    return Global.hasFeatureEnabled("FluentVueSfc");
  }

  static watch(ctx: ExtensionContext) {
    ctx.subscriptions.push(
      workspace.onDidSaveTextDocument(
        (e) =>
          this._currentUri && e?.uri === this._currentUri && this.update(e.uri),
      ),
    );
    ctx.subscriptions.push(
      workspace.onDidChangeTextDocument(
        (e) =>
          this._currentUri &&
          e?.document?.uri === this._currentUri &&
          this.throttleUpdate(e.document.uri),
      ),
    );
    ctx.subscriptions.push(
      window.onDidChangeActiveTextEditor(
        (e) => e?.document && this.update(e.document.uri),
      ),
    );
    ctx.subscriptions.push(
      Global.onDidChangeLoader(() => {
        this.invalidate();
        this.updateLoaders();
        this._composedLoader.fire("{Config}");
      }),
    );
    ctx.subscriptions.push(Analyst.watch());
    this.update(window.activeTextEditor?.document.uri);
  }

  static throttleUpdate = throttle((uri?: Uri) => CurrentFile.update(uri), 100);

  static update(uri?: Uri) {
    if (!Global.enabled) return;

    this._currentUri = uri;
    this.invalidate();
    if (this.VueSfc) {
      if (this._vueSfcLoader) {
        if (uri && this._vueSfcLoader.uri.path === uri.path) {
          this._vueSfcLoader.load();
          return;
        } else {
          this._vueSfcLoader.dispose();
          this._vueSfcLoader = null;
        }
      }
      if (uri && uri.fsPath.endsWith(".vue"))
        this._vueSfcLoader = new VueSfcLoader(uri);
    }

    if (this.FluentVueSfc) {
      if (this._fluentVueSfcLoader) {
        if (uri && this._fluentVueSfcLoader.uri.path === uri.path) {
          this._fluentVueSfcLoader.load();
          return;
        } else {
          this._fluentVueSfcLoader.dispose();
          this._fluentVueSfcLoader = null;
        }
      }
      if (uri && uri.fsPath.endsWith(".vue"))
        this._fluentVueSfcLoader = new FluentVueSfcLoader(uri);
    }

    this.updateLoaders();
    this._onInitialized.fire();
  }

  static updateLoaders() {
    const loaders: Loader[] = Global.loader ? [Global.loader] : [];

    if (this.VueSfc && this._vueSfcLoader) loaders.push(this._vueSfcLoader);

    if (this.FluentVueSfc && this._fluentVueSfcLoader)
      loaders.push(this._fluentVueSfcLoader);

    this._composedLoader.loaders = loaders;
  }

  static get loader() {
    return this._composedLoader;
  }

  static invalidate() {
    this.hardStrings = undefined;
    this._onInvalidate.fire(true);
  }

  static hardStrings: DetectionResult[] | undefined;

  static async detectHardStrings(force = false) {
    try {
      if (!this.hardStrings || force) {
        this.hardStrings = await detectHardStrings();
        this._onHardStringDetected.fire(this.hardStrings);
      }
      return this.hardStrings;
    } catch (e) {
      Log.error("Failed to extract current file", false);
      Log.error(e, false);
      this.hardStrings = [];
      return this.hardStrings;
    }
  }
}
