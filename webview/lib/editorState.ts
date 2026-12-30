import type {
  EditorConfig,
  EditorContext,
  HostMessage,
  NavigateKeyData,
  OpenKeyData,
} from "@/protocol/messages";

export interface EditorState {
  ready: boolean;
  config: EditorConfig;
  /** The messages of the extension, in the language of VS Code */
  messages: Record<string, string>;
  /** The keys of the file that is open next to the editor */
  context: EditorContext;
  /** The key that is open */
  openKey?: OpenKeyData;
  /** The locale that has the focus */
  activeLocale: string;
  /** Position of the open key in `context.keys`, -1 when it is not one of them */
  keyIndex: number;
  /** The position the extension asked for, until the keys it is about are here */
  requestedKeyIndex?: number;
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
    user: {},
  },
  messages: {},
  context: {},
  activeLocale: "",
  keyIndex: 0,
};

/** Updates `keyIndex` after the open key or the keys of the file changed. */
const updateKeyIndex = (state: EditorState): EditorState => {
  const { context, keyIndex, openKey, requestedKeyIndex } = state;
  const keys = context.keys ?? [];
  if (!openKey || !keys.length) return state;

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
    case "route":
      return updateKeyIndex({
        ...state,
        openKey: message.data,
        activeLocale: message.data.locale || state.activeLocale,
        requestedKeyIndex: message.data.keyIndex,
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
