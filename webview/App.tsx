import { cn } from "cn";
import { useEffect } from "react";

import { EmptyState } from "./components/EmptyState";
import { KeyEditor } from "./components/KeyEditor";
import { Sidebar } from "./components/Sidebar";
import { Toolbar } from "./components/Toolbar";
import { getKeyList } from "./lib/keyList";
import { openStep, updateState, useEditorState } from "./lib/store";

const onKeyDown = (event: KeyboardEvent) => {
  if (event.altKey && (event.key === "ArrowDown" || event.key === "ArrowUp")) {
    event.preventDefault();
    openStep(event.key === "ArrowDown" ? 1 : -1);
  } else if ((event.metaKey || event.ctrlKey) && event.key === "f") {
    event.preventDefault();
    updateState({ isSidebarOpen: true });
    // the list may only show up after this
    requestAnimationFrame(() =>
      document.querySelector<HTMLElement>("input[type=search]")?.focus(),
    );
  }
};

export const App = () => {
  const state = useEditorState();
  const { isSidebarOpen, openKey, ready } = state;

  useEffect(() => {
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  if (!ready) return null;

  const list = getKeyList(state);

  return (
    <div className="flex h-screen flex-col select-none">
      <Toolbar list={list} />
      <div className="relative flex min-h-0 grow">
        {isSidebarOpen && <Sidebar list={list} />}
        <main
          className={cn(
            "min-w-0 grow overflow-y-auto",
            isSidebarOpen && "max-sm:invisible",
          )}
        >
          {openKey ? (
            <KeyEditor key={openKey.keypath} data={openKey} />
          ) : (
            <EmptyState />
          )}
        </main>
      </div>
    </div>
  );
};
