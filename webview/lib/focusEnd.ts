/** Puts the cursor behind the text. */
export const focusEnd = (textarea?: HTMLTextAreaElement | null) => {
  textarea?.focus();
  textarea?.setSelectionRange(textarea.value.length, textarea.value.length);
};
