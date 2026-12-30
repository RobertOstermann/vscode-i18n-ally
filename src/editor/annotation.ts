import { throttle } from "lodash";
import type {
  DecorationOptions,
  Disposable,
  HoverProvider,
  TextDocument,
  TextEditor,
  TextEditorDecorationType,
} from "vscode";
import { Hover, languages, Range, window, workspace } from "vscode";

import { Config } from "@/core/config";
import { CurrentFile } from "@/core/currentFile";
import { Global } from "@/core/global";
import type { KeyUsages } from "@/core/keyDetector";
import { KeyDetector } from "@/core/keyDetector";
import type { Loader } from "@/core/loaders/loader";
import { EXT_NAMESPACE, THROTTLE_DELAY } from "@/meta";
import type { ExtensionModule } from "@/modules";
import { getCommentState } from "@/utils/shared";

import { createHover } from "./hover";

const underlineDecorationType = window.createTextEditorDecorationType({
  textDecoration: "underline",
});

const disappearDecorationType = window.createTextEditorDecorationType({
  textDecoration: "none; display: none;", // a hack to inject custom style
});

const gutterTypeNames = [
  "none",
  "approve",
  "request_change",
  "comment",
  "conflict",
  "missing",
] as const;

type GutterType = (typeof gutterTypeNames)[number];

type DecorationOptionsWithGutter = DecorationOptions & {
  gutterType: GutterType;
};

export const annotationModule: ExtensionModule = (ctx) => {
  const gutterTypes: Record<GutterType, TextEditorDecorationType> = {
    none: window.createTextEditorDecorationType({}),
    approve: window.createTextEditorDecorationType({
      gutterIconPath: ctx.asAbsolutePath("res/dark/checkmark.svg"),
    }),
    request_change: window.createTextEditorDecorationType({
      gutterIconPath: ctx.asAbsolutePath("res/dark/review-request-change.svg"),
    }),
    comment: window.createTextEditorDecorationType({
      gutterIconPath: ctx.asAbsolutePath("res/dark/review-comment.svg"),
    }),
    conflict: window.createTextEditorDecorationType({
      gutterIconPath: ctx.asAbsolutePath("res/dark/review-conflict.svg"),
    }),
    missing: window.createTextEditorDecorationType({
      gutterIconPath: ctx.asAbsolutePath("res/dark/empty.svg"),
    }),
  };

  const setDecorationsWithGutter = (
    annotations: DecorationOptionsWithGutter[],
    editor: TextEditor,
  ) => {
    const dict: Record<GutterType, DecorationOptions[]> = {
      none: [],
      approve: [],
      request_change: [],
      comment: [],
      conflict: [],
      missing: [],
    };

    for (const annotation of annotations)
      dict[annotation.gutterType].push(annotation);

    for (const type of gutterTypeNames)
      editor.setDecorations(gutterTypes[type], dict[type]);
  };

  let currentUsages: KeyUsages | undefined;
  let currentDocument: TextDocument | undefined;

  function clear() {
    const editor = window.activeTextEditor;
    if (editor) {
      setDecorationsWithGutter([], editor);
      editor.setDecorations(underlineDecorationType, []);
      editor.setDecorations(disappearDecorationType, []);
    }
  }

  function refresh() {
    const editor = window.activeTextEditor;
    const document = editor?.document;

    if (!editor || !document || currentDocument !== document) return;

    if (!currentUsages) return clear();

    const loader: Loader = CurrentFile.loader;
    const selection = editor.selection;
    const { keys, locale, namespace, type: usageType } = currentUsages;

    const annotationDelimiter = Config.annotationDelimiter;
    const annotations: DecorationOptionsWithGutter[] = [];
    const underlines: DecorationOptions[] = [];
    const inplaces: DecorationOptions[] = [];
    const maxLength = Config.annotationMaxLength;

    const sourceLanguage = Config.sourceLanguage;
    const showAnnotations = Config.annotations;
    const annotationInPlace = Config.annotationInPlace;
    const themeAnnotationMissing = Config.themeAnnotationMissing;
    const themeAnnotation = Config.themeAnnotation;
    const themeAnnotationBorder = Config.themeAnnotationBorder;
    const themeAnnotationMissingBorder = Config.themeAnnotationMissingBorder;

    for (const key of keys) {
      const keypath = namespace ? `${namespace}.${key.key}` : key.key;

      const range = new Range(
        document.positionAt(key.start),
        document.positionAt(key.end),
      );
      const rangeWithQuotes = key.quoted
        ? new Range(
            range.start.with(undefined, range.start.character - 1),
            range.end.with(undefined, range.end.character + 1),
          )
        : range;

      let text: string | undefined;
      let missing = false;
      let inplace = showAnnotations ? annotationInPlace : false;
      let editing = false;

      if (usageType === "locale") {
        inplace = false;
        if (locale !== sourceLanguage) {
          text = loader.getValueByKey(keypath, sourceLanguage, maxLength);
          // has source message but not current
          if (!loader.getValueByKey(keypath, locale)) missing = true;
        }
      } else {
        // using inplace annotation and have insection to the cursor, disabled annotation
        if (
          Config.annotationInPlace &&
          ((selection.start.line <= range.start.line &&
            range.start.line <= selection.end.line) ||
            (selection.start.line <= range.end.line &&
              range.end.line <= selection.end.line))
        ) {
          editing = true;
          inplace = false;
        }

        text = loader.getValueByKey(keypath, locale, maxLength);
        // fallback to source
        if (!text && locale !== sourceLanguage) {
          text = loader.getValueByKey(keypath, sourceLanguage, maxLength);
          missing = true;
        }

        // the key might not exist, disabled inplace
        if (!text) inplace = false;
      }

      if (text && !inplace) text = `${annotationDelimiter}${text}`;

      if (editing) text = "";

      const color = missing ? themeAnnotationMissing : themeAnnotation;

      const borderColor = missing
        ? themeAnnotationMissingBorder
        : themeAnnotationBorder;

      let gutterType: GutterType = missing ? "missing" : "none";

      if (Config.reviewEnabled) {
        const comments = Global.reviews.getComments(keypath, locale);
        gutterType = getCommentState(comments) || gutterType;
      }

      if (inplace) {
        inplaces.push({
          range: rangeWithQuotes,
        });
      } else if (usageType === "code") {
        underlines.push({
          range,
        });
      }

      annotations.push({
        range: rangeWithQuotes,
        renderOptions: {
          after: {
            color,
            contentText: showAnnotations && locale ? text : "",
            fontStyle: "normal",
            border: inplace
              ? `0.5px solid ${borderColor}; border-radius: 2px;`
              : "",
          },
        },
        gutterType,
      });
    }

    setDecorationsWithGutter(annotations, editor);

    editor.setDecorations(underlineDecorationType, underlines);
    editor.setDecorations(disappearDecorationType, inplaces);
  }

  function update() {
    currentUsages = undefined;
    currentDocument = undefined;

    if (!Global.enabled) return clear();

    const document = window.activeTextEditor?.document;

    if (!document) return;

    // finds nothing in other languages, except in locale files
    currentDocument = document;
    currentUsages = KeyDetector.getUsages(document, CurrentFile.loader);
    refresh();
  }

  const throttledUpdate = throttle(() => update(), THROTTLE_DELAY);
  const throttledRefresh = throttle(() => {
    // annotations in locale files do not depend on the cursor
    if (currentUsages?.type === "code") refresh();
  }, THROTTLE_DELAY);

  const disposables: Disposable[] = [
    underlineDecorationType,
    disappearDecorationType,
    ...Object.values(gutterTypes),
  ];
  CurrentFile.loader.onDidChange(throttledUpdate, null, disposables);
  Global.reviews.onDidChange(throttledUpdate, null, disposables);
  window.onDidChangeActiveTextEditor(throttledUpdate, null, disposables);
  window.onDidChangeTextEditorSelection(throttledRefresh, null, disposables);
  Global.onDidChangeEnabled(throttledUpdate, null, disposables);
  workspace.onDidChangeConfiguration(
    (e) => {
      if (e.affectsConfiguration(EXT_NAMESPACE)) throttledUpdate();
    },
    null,
    disposables,
  );
  workspace.onDidChangeTextDocument(
    (e) => {
      if (e.document === window.activeTextEditor?.document) {
        currentDocument = undefined;
        throttledUpdate();
      }
    },
    null,
    disposables,
  );

  // hover
  const hoverProvider: HoverProvider = {
    provideHover(document, position) {
      if (document !== currentDocument || !currentUsages) return;

      const offset = document.offsetAt(position);
      const key = currentUsages.keys.find(
        (k) => k.start <= offset && k.end >= offset,
      );
      if (!key) return;

      const { namespace } = currentUsages;
      const markdown = createHover(
        namespace ? `${namespace}.${key.key}` : key.key,
        Config.annotationMaxLength,
        undefined,
        currentUsages.keys.indexOf(key),
      );
      if (!markdown) return;

      return new Hover(
        markdown,
        new Range(document.positionAt(key.start), document.positionAt(key.end)),
      );
    },
  };
  disposables.push(languages.registerHoverProvider("*", hoverProvider));

  update();

  return disposables;
};
