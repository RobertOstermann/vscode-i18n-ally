import { cn } from "cn";
import type { ComponentProps } from "react";
import { useImperativeHandle, useLayoutEffect, useRef } from "react";

const fitHeight = (textarea: HTMLTextAreaElement) => {
  textarea.style.height = "auto";
  // the border is not in the height of the content
  const border = textarea.offsetHeight - textarea.clientHeight;
  textarea.style.height = `${textarea.scrollHeight + border}px`;
};

/** A textarea that is as high as its text. */
export const AutoTextarea = ({
  className,
  ref: outerRef,
  value,
  ...props
}: ComponentProps<"textarea">) => {
  const ref = useRef<HTMLTextAreaElement>(null);
  useImperativeHandle(outerRef, () => ref.current!, []);

  useLayoutEffect(() => {
    if (ref.current) fitHeight(ref.current);
  }, [value]);

  // the text wraps at another place when the width changes
  useLayoutEffect(() => {
    const textarea = ref.current;
    if (!textarea) return;

    let width = textarea.clientWidth;
    const observer = new ResizeObserver(() => {
      if (textarea.clientWidth === width) return;
      width = textarea.clientWidth;
      fitHeight(textarea);
    });
    observer.observe(textarea);
    return () => observer.disconnect();
  }, []);

  return (
    <textarea
      ref={ref}
      rows={1}
      value={value}
      className={cn(
        "block w-full resize-none overflow-y-hidden rounded-md border border-input-border bg-input px-2.5 py-1.5 text-input-foreground outline-none select-text placeholder:text-muted-foreground placeholder:italic focus:border-ring read-only:border-transparent read-only:bg-transparent",
        className,
      )}
      {...props}
    />
  );
};
