import type {
  EditorConfig,
  EditorContext,
  HostMessage,
  KeySummary,
  NavigateKeyData,
  OpenKeyData,
  RecordTarget,
} from "@/protocol/messages";

/** Which keys the list shows. */
export type KeyView = "file" | "all";

export interface EditorState {
  ready: boolean;
  config: EditorConfig;
  /** The messages of the extension, in the language of VS Code */
  messages: Record<string, string>;
  /** The keys of the file that is open next to the editor */
  context: EditorContext;
  /** Whether the message of `activeLocale` gets the cursor when it shows */
  isFocusRequested: boolean;
  /** The key that is open */
  openKey?: OpenKeyData;
  /** The locale that has the focus */
  activeLocale: string;
  /** Position of the open key in `context.keys`, -1 when it is not one of them */
  keyIndex: number;
  /** The position the extension asked for, until the keys it is about are here */
  requestedKeyIndex?: number;
  /** All keys of the project */
  allKeys: KeySummary[];
  /** The messages that are being translated */
  translating: RecordTarget[];
  /** The list the user picked, see `getView` */
  view?: KeyView;
  query: string;
  isMissingOnly: boolean;
  isSidebarOpen: boolean;
}

export const initialState: EditorState = {
  ready: false,
  config: {
    debug: false,
    review: false,
    locales: [],
    flags: [],
    showFlags: false,
    sourceLanguage: "en",
    displayLanguage: "en",
    enabledFrameworks: [],
    ignoredLocales: [],
    translateOverrideExisting: false,
    translateWithoutSource: false,
    user: {},
  },
  messages: {},
  context: {},
  activeLocale: "",
  isFocusRequested: false,
  keyIndex: -1,
  allKeys: [],
  translating: [],
  query: "",
  isMissingOnly: false,
  isSidebarOpen: true,
};

/** Updates `keyIndex` after the open key or the keys of the file changed. */
const updateKeyIndex = (state: EditorState): EditorState => {
  const { context, keyIndex, openKey, requestedKeyIndex } = state;
  const keys = context.keys ?? [];
  if (!openKey || !keys.length) return { ...state, keyIndex: -1 };

  const isOpenKey = (index: number | undefined): index is number =>
    index !== undefined && keys[index]?.key === openKey.keypath;

  if (isOpenKey(requestedKeyIndex))
    return {
      ...state,
      keyIndex: requestedKeyIndex,
      requestedKeyIndex: undefined,
    };

  // a file can use a key more than once, so stay where we are if that is right
  if (isOpenKey(keyIndex)) return state;

  return {
    ...state,
    keyIndex: keys.findIndex(({ key }) => key === openKey.keypath),
  };
};

/** The state after a message of the extension. */
export const reduceMessage = (
  state: EditorState,
  message: HostMessage,
): EditorState => {
  switch (message.type) {
    case "ready":
      return { ...state, ready: true };
    case "config":
      return { ...state, config: message.data };
    case "i18n":
      return { ...state, messages: message.data };
    case "context":
      return updateKeyIndex({ ...state, context: message.data });
    case "keys":
      return { ...state, allKeys: message.data };
    case "translating":
      return { ...state, translating: message.data };
    case "route":
      return updateKeyIndex({
        ...state,
        openKey: message.data,
        activeLocale: message.data.locale || state.activeLocale,
        requestedKeyIndex: message.data.keyIndex,
        // the same key is sent again when something about it changes
        isFocusRequested:
          !!message.data.isEditing ||
          (state.isFocusRequested &&
            state.openKey?.keypath === message.data.keypath),
      });
    default:
      return state;
  }
};

/** What to tell the extension to show the key at `index` in the open file. */
export const getNavigateData = (
  { context }: EditorState,
  index: number,
): NavigateKeyData | undefined => {
  const key = context.keys?.[index];
  return key && { filepath: context.filepath, keyIndex: index, ...key };
};
