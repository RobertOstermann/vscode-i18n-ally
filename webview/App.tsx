import { Button } from "@webview/components/ui/Button";
import { RefreshCw, Search, Settings } from "lucide-react";

import { KeyEditor } from "./components/KeyEditor";
import { useEditorState } from "./lib/store";
import { vscode } from "./lib/vscode";

const actionClass = "opacity-50 hover:opacity-100 [&_svg]:size-4.5";

export const App = () => {
  const { config, openKey, ready } = useEditorState();

  if (!ready) return <p className="p-3">Loading...</p>;

  return (
    <div className="pb-6 select-none">
      <div className="absolute top-0 right-0 z-10 flex p-3">
        <Button
          variant="ghost"
          size="icon"
          className={actionClass}
          onClick={() => vscode.postMessage({ type: "open-search" })}
        >
          <Search />
        </Button>
        {config.debug && (
          <Button
            variant="ghost"
            size="icon"
            className={actionClass}
            onClick={() => vscode.postMessage({ type: "webview.refresh" })}
          >
            <RefreshCw />
          </Button>
        )}
        <Button
          variant="ghost"
          size="icon"
          className={actionClass}
          onClick={() => vscode.postMessage({ type: "open-builtin-settings" })}
        >
          <Settings />
        </Button>
      </div>

      {openKey && <KeyEditor data={openKey} />}
    </div>
  );
};
