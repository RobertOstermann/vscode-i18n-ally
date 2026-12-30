import { formatMessage } from "./format";
import { useEditorState } from "./store";

/** Returns the messages of the extension, or the key when there is none. */
export const useTranslate = () => {
  const { messages } = useEditorState();
  return (key: string, ...args: (string | number)[]) =>
    formatMessage(messages[key] ?? key, args);
};
