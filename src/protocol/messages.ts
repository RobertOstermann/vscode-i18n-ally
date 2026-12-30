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
  user: ReviewComment["user"];
  /** URI of the extension folder, for the images in `res` */
  extensionRoot?: string;
}

/** The keys in the document that is open next to the editor. */
export interface EditorContext {
  filepath?: string;
  keys?: (KeyInDocument & { value?: string })[];
}

/** The parts of a `LocaleRecord` that the editor uses. */
export interface EditorRecord {
  keypath: string;
  locale: string;
  value: string;
  readonly?: boolean;
}

export interface LocaleReview {
  translation_candidate?: TranslationCandidate;
  comments?: ReviewComment[];
}

export interface OpenKeyData {
  keypath: string;
  /** The locale to put the focus on */
  locale?: string;
  records: Record<string, EditorRecord>;
  reviews: Partial<ReviewData["reviews"][string]>;
  /** Which of the keys in the context it is, when it was opened from there */
  keyIndex?: number;
}

/** From the extension to the webview. */
export type HostMessage =
  | { type: "ready" }
  | { type: "config"; data: EditorConfig }
  | { type: "i18n"; data: Record<string, string> }
  | { type: "context"; data: EditorContext }
  | { type: "route"; route: "open-key"; data: OpenKeyData }
  /** Handled by the extension itself, see `EditorPanel` */
  | { type: "switch-to"; keypath: string };

export type NavigateKeyData = KeyInDocument & {
  filepath?: string;
  keyIndex: number;
};

interface RecordTarget {
  keypath: string;
  locale: string;
}

/** From the webview to the extension. */
export type WebviewMessage =
  | { type: "ready" }
  | { type: "webview.refresh" }
  | { type: "open-builtin-settings" }
  | { type: "open-search" }
  | { type: "navigate-key"; data: NavigateKeyData }
  | { type: "edit"; data: RecordTarget & { value: string } }
  | { type: "rename-key"; keypath: string }
  | {
      type: "translate";
      data: { keypath: string; locale?: string; locales?: string[] };
    }
  | { type: "review.description"; keypath: string }
  | ({ type: "review.comment"; data: Partial<ReviewComment> } & RecordTarget)
  | ({
      type: "review.edit";
      data: Partial<ReviewComment> & { id: string };
    } & RecordTarget)
  | ({
      type: "review.resolve" | "review.apply-suggestion";
      commentId: string;
    } & RecordTarget)
  | ({
      type: "translation.apply" | "translation.edit" | "translation.discard";
    } & RecordTarget);
