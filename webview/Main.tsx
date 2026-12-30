import { App } from "@webview/App";
import { connect } from "@webview/lib/store";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

connect();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
