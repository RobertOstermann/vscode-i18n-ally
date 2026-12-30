import type {
  KeyInDocument,
  ReviewComment,
  ReviewData,
  TranslationCandidate,
} from "@/core/types";

/**
 * The messages between the extension and the editor webview. The webview
 * imports this file, so it may only hold types.
 */

export interface EditorConfig {
  debug: boolean;
  /** Whether the review system is enabled */
  review: boolean;
  locales: string[];
  /** Names of the flags in `res/flags`, in the order of `locales` */
  flags: string[];
  showFlags: boolean;
  sourceLanguage: string;
  displayLanguage: string;
  enabledFrameworks: string[] | undefined;
  ignoredLocales: string[];
  translateOverrideExisting: boolean;
  /** Whether a key can be translated when its source message is empty */
  translateWithoutSource: boolean;
  user: ReviewComment["user"];
  /** URI of the extension folder, for the images in `res` */
  extensionRoot?: string;
}

/** A key in the lists of the editor. */
export interface KeySummary {
  key: string;
  /** The message in the display language */
  value?: string;
  /** How many of the visible locales have no message */
  missing: number;
}

/** The keys in the document that is open next to the editor. */
export interface EditorContext {
  filepath?: string;
  keys?: (KeyInDocument & KeySummary)[];
}

/** The parts of a `LocaleRecord` that the editor uses. */
export interface EditorRecord {
  keypath: string;
  locale: string;
  value: string;
  /** Empty when the message is not in a file yet */
  filepath?: string;
  readonly?: boolean;
}

export interface LocaleReview {
  translation_candidate?: TranslationCandidate;
  comments?: ReviewComment[];
}

/** The message itself, or the translation that is suggested for it. */
export type EditTarget = "message" | "candidate";

export interface OpenKeyData {
  keypath: string;
  /** The locale to put the focus on */
  locale?: string;
  records: Record<string, EditorRecord>;
  reviews: Partial<ReviewData["reviews"][string]>;
  /** Which of the keys in the context it is, when it was opened from there */
  keyIndex?: number;
  /** What to edit in `locale`, it gets the cursor */
  editing?: EditTarget;
}

export interface RecordTarget {
  keypath: string;
  locale: string;
}

/** From the extension to the webview. */
export type HostMessage =
  | { type: "ready" }
  | { type: "config"; data: EditorConfig }
  | { type: "i18n"; data: Record<string, string> }
  | { type: "context"; data: EditorContext }
  /** All keys of the project */
  | { type: "keys"; data: KeySummary[] }
  /** The messages that are being translated */
  | { type: "translating"; data: RecordTarget[] }
  | { type: "route"; route: "open-key"; data: OpenKeyData };

export type NavigateKeyData = KeyInDocument & {
  filepath?: string;
  keyIndex: number;
};

/** From the webview to the extension. */
export type WebviewMessage =
  | { type: "ready" }
  | { type: "webview.refresh" }
  | { type: "open-builtin-settings" }
  | { type: "open-key"; keypath: string }
  | { type: "copy-key"; keypath: string }
  /** Opens the locale file at the message */
  | ({ type: "open-file" } & RecordTarget)
  | { type: "navigate-key"; data: NavigateKeyData }
  | { type: "edit"; data: RecordTarget & { value: string } }
  | { type: "rename-key"; keypath: string }
  | {
      type: "translate";
      data: { keypath: string; locale?: string; locales?: string[] };
    }
  | { type: "review.description"; keypath: string; description: string }
  | ({ type: "review.comment"; data: Partial<ReviewComment> } & RecordTarget)
  | ({
      type: "review.edit";
      data: Partial<ReviewComment> & { id: string };
    } & RecordTarget)
  | ({
      type: "review.resolve" | "review.apply-suggestion";
      commentId: string;
    } & RecordTarget)
  /** `text` is there when the user changed the translation */
  | ({ type: "translation.apply"; text?: string } & RecordTarget)
  | ({ type: "translation.discard" } & RecordTarget);
