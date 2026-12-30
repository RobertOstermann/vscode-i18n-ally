import { goToKey } from "@webview/lib/store";
import { useTranslate } from "@webview/lib/useTranslate";
import { cn } from "cn";
import type { PointerEvent } from "react";
import { useState } from "react";

import type { EditorContext } from "@/protocol/messages";

const MIN_WIDTH = 100;

/** The keys of the file that is open next to the editor. */
export const Sidebar = ({
  keyIndex,
  keys,
}: {
  keyIndex: number;
  keys: NonNullable<EditorContext["keys"]>;
}) => {
  const t = useTranslate();
  const [width, setWidth] = useState(150);

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
    const maxWidth = window.innerWidth * 0.6;
    setWidth(Math.min(Math.max(MIN_WIDTH, event.clientX), maxWidth));
  };

  return (
    <div className="relative shrink-0" style={{ width }}>
      <div className="flex flex-col gap-1.5 p-3">
        {keys.map(({ key, start, value }, index) => (
          <button
            key={`${key}-${start}`}
            type="button"
            className={cn(
              "rounded-md bg-foreground/8 p-1.5 text-left text-xs opacity-50 outline-none hover:opacity-80 focus-visible:ring-1 focus-visible:ring-ring",
              index === keyIndex && "cursor-default opacity-100",
            )}
            onClick={() => goToKey(index)}
          >
            <div className="truncate font-mono">{key}</div>
            <div className={cn("truncate", !value && "opacity-50")}>
              {value || t("editor.empty")}
            </div>
          </button>
        ))}
      </div>
      <div
        className="group absolute inset-y-0 -right-1.5 cursor-ew-resize touch-none px-1.5"
        onPointerDown={(event) =>
          event.currentTarget.setPointerCapture(event.pointerId)
        }
        onPointerMove={onPointerMove}
      >
        <div className="h-full w-px bg-foreground opacity-0 transition-opacity group-hover:opacity-50" />
      </div>
    </div>
  );
};
