import type { ChangeEvent, KeyboardEvent } from "react";
import { useRef, useState } from "react";

/** Text that is not saved yet, and the saved text it was made from. */
interface Draft {
  text: string;
  base: string;
}

/**
 * The state of a text field that saves when it loses the focus. Escape goes
 * back to the saved text.
 */
export const useDraft = (saved: string, onSave: (text: string) => void) => {
  const [draft, setDraft] = useState<Draft>();
  const [isFocused, setIsFocused] = useState(false);
  const isDiscardedRef = useRef(false);

  // A draft is done when the file changed, unless the user is still typing
  const isDraft = draft && (isFocused || draft.base === saved);
  const value = isDraft ? draft.text : saved;

  return {
    isFocused,
    isChanged: value !== saved,
    fieldProps: {
      value,
      onFocus: () => {
        setIsFocused(true);
        setDraft(undefined);
      },
      onBlur: () => {
        setIsFocused(false);
        if (isDiscardedRef.current) {
          isDiscardedRef.current = false;
          setDraft(undefined);
        } else if (value !== saved) {
          setDraft({ text: value, base: saved });
          onSave(value);
        }
      },
      onChange: (event: ChangeEvent<HTMLTextAreaElement>) => {
        setDraft({ text: event.target.value, base: saved });
      },
      onKeyDown: (event: KeyboardEvent<HTMLTextAreaElement>) => {
        // while composing, Escape is for the input method
        if (event.key !== "Escape" || event.nativeEvent.isComposing) return;
        isDiscardedRef.current = true;
        event.currentTarget.blur();
      },
    },
  };
};
