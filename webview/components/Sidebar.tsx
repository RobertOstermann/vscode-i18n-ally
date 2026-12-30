import { Badge } from "@webview/components/ui/Badge";
import { Button } from "@webview/components/ui/Button";
import { IconButton } from "@webview/components/ui/IconButton";
import type { KeyView } from "@webview/lib/editorState";
import type { KeyList } from "@webview/lib/keyList";
import { openItem, updateState, useEditorState } from "@webview/lib/store";
import { useTranslate } from "@webview/lib/useTranslate";
import { cn } from "cn";
import { ListFilter, Search } from "lucide-react";
import type { PointerEvent } from "react";
import { useEffect, useRef, useState } from "react";

const MIN_WIDTH = 160;
/** A project can have more keys than a page can show at once. */
const PAGE_SIZE = 200;

/** The keys of the open file, or of the project. */
export const Sidebar = ({ list }: { list: KeyList }) => {
  const t = useTranslate();
  const { allKeys, context, isMissingOnly, query } = useEditorState();
  const [width, setWidth] = useState(280);
  const [limit, setLimit] = useState(PAGE_SIZE);
  const listRef = useRef<HTMLDivElement>(null);

  const { items, position, view } = list;
  const visible = items.slice(0, Math.max(limit, position + 1));
  const openId = items[position]?.id;
  const fileKeys = context.keys?.length ?? 0;

  useEffect(() => {
    if (openId === undefined) return;
    listRef.current
      ?.querySelector("[aria-current=true]")
      ?.scrollIntoView({ block: "nearest" });
  }, [openId, view]);

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
    const maxWidth = window.innerWidth * 0.6;
    setWidth(Math.min(Math.max(MIN_WIDTH, event.clientX), maxWidth));
  };

  const views: { id: KeyView; label: string; count: number }[] = [
    { id: "file", label: t("editor.this_file"), count: fileKeys },
    { id: "all", label: t("editor.all_keys"), count: allKeys.length },
  ];

  return (
    <aside
      className="relative flex shrink-0 flex-col border-r bg-background max-sm:absolute max-sm:inset-0 max-sm:z-10 max-sm:w-full!"
      style={{ width }}
    >
      <div className="space-y-2 p-2">
        <div className="flex items-center gap-1">
          <label className="relative min-w-0 grow">
            <Search className="pointer-events-none absolute top-1/2 left-2 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <input
              type="search"
              className="h-7 w-full rounded-md border border-input-border bg-input pr-1.5 pl-7 text-xs text-input-foreground outline-none placeholder:text-muted-foreground focus:border-ring"
              aria-label={t("editor.search")}
              placeholder={t("editor.search")}
              value={query}
              onChange={(event) => {
                setLimit(PAGE_SIZE);
                updateState({ query: event.target.value });
              }}
              onKeyDown={(event) => {
                const [first] = items;
                if (event.key === "Enter" && first) openItem(first);
              }}
            />
          </label>
          <IconButton
            label={t("editor.only_missing")}
            aria-pressed={isMissingOnly}
            onClick={() => updateState({ isMissingOnly: !isMissingOnly })}
          >
            <ListFilter />
          </IconButton>
        </div>

        {fileKeys > 0 && (
          <div className="flex rounded-md bg-muted p-0.5">
            {views.map(({ count, id, label }) => (
              <button
                key={id}
                type="button"
                aria-pressed={view === id}
                className={cn(
                  "min-w-0 grow truncate rounded-sm px-1.5 py-1 text-xs text-muted-foreground outline-none hover:text-foreground focus-visible:ring-1 focus-visible:ring-ring",
                  view === id && "bg-background font-medium text-foreground",
                )}
                onClick={() => {
                  setLimit(PAGE_SIZE);
                  updateState({ view: id });
                }}
              >
                {label} <span className="tabular-nums opacity-60">{count}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      <div ref={listRef} className="min-h-0 grow overflow-y-auto px-2 pb-2">
        {visible.map((item) => {
          const isOpen = item.id === openId;
          return (
            <button
              key={item.id}
              type="button"
              aria-current={isOpen}
              title={item.key}
              className={cn(
                "flex w-full items-center gap-2 rounded-md border border-transparent px-2 py-1.5 text-left text-xs outline-none hover:bg-accent focus-visible:border-ring",
                isOpen &&
                  "border-selected-border bg-selected text-selected-foreground hover:bg-selected",
              )}
              onClick={() => openItem(item)}
            >
              <span className="min-w-0 grow">
                <span className="block truncate font-mono">{item.key}</span>
                <span
                  className={cn(
                    "block truncate opacity-70",
                    !item.value && "italic",
                  )}
                >
                  {item.value || t("editor.empty")}
                </span>
              </span>
              {item.missing > 0 && (
                <Badge
                  variant={isOpen ? "outline" : "warning"}
                  className={cn("tabular-nums", isOpen && "text-inherit")}
                  title={t("editor.missing_count", item.missing)}
                >
                  {item.missing}
                </Badge>
              )}
            </button>
          );
        })}
        {items.length > visible.length && (
          <Button
            variant="ghost"
            size="sm"
            className="w-full"
            onClick={() => setLimit(visible.length + PAGE_SIZE)}
          >
            {t("editor.show_more")}
          </Button>
        )}
        {!items.length && (
          <p className="p-4 text-center text-xs text-muted-foreground">
            {t("editor.no_results")}
          </p>
        )}
      </div>

      <div
        className="group absolute inset-y-0 -right-1.5 cursor-ew-resize touch-none px-1.5 max-sm:hidden"
        onPointerDown={(event) =>
          event.currentTarget.setPointerCapture(event.pointerId)
        }
        onPointerMove={onPointerMove}
      >
        <div className="h-full w-px bg-ring opacity-0 transition-opacity group-hover:opacity-100" />
      </div>
    </aside>
  );
};
