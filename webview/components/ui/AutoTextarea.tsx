import { cn } from "cn";
import type { ComponentProps } from "react";
import { useLayoutEffect, useRef } from "react";

/** A textarea that is as high as its text. */
export const AutoTextarea = ({
  className,
  value,
  ...props
}: ComponentProps<"textarea">) => {
  const ref = useRef<HTMLTextAreaElement>(null);

  useLayoutEffect(() => {
    const textarea = ref.current;
    if (!textarea) return;
    textarea.style.height = "auto";
    textarea.style.height = `${textarea.scrollHeight}px`;
  }, [value]);

  return (
    <textarea
      ref={ref}
      rows={1}
      value={value}
      className={cn(
        "block w-full resize-none overflow-y-hidden bg-transparent px-1 py-0.5 text-foreground outline-none select-text placeholder:text-muted-foreground",
        className,
      )}
      {...props}
    />
  );
};
