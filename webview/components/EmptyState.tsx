import { useTranslate } from "@webview/lib/useTranslate";
import { Languages } from "lucide-react";

/** Shows when no key is open. */
export const EmptyState = () => {
  const t = useTranslate();

  return (
    <div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center text-muted-foreground">
      <Languages className="size-10 opacity-40" strokeWidth={1.25} />
      <p>{t("editor.no_key")}</p>
    </div>
  );
};
