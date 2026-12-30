import { useEditorState } from "./store";

/** Returns the messages of the extension, or the key when there is none. */
export const useTranslate = () => {
  const { messages } = useEditorState();
  return (key: string) => messages[key] ?? key;
};
