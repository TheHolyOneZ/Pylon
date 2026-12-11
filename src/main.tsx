import React from "react";
import ReactDOM from "react-dom/client";
import "@fontsource-variable/instrument-sans/standard.css";
import "@fontsource-variable/saira/standard.css";
import "@fontsource-variable/jetbrains-mono";
import App from "./App";
import "./styles/globals.css";
import { initPlatform } from "./lib/path";
import { applyMotion, applyTheme } from "./lib/theme";
import { getHomeDir } from "./lib/tauri";
import { useFileStore } from "./stores/fileStore";
import { useSettingsStore } from "./stores/settingsStore";

document.addEventListener(
  "contextmenu",
  (e) => {
    const t = e.target as HTMLElement | null;
    if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA")) return;
    e.preventDefault();
  },
  true,
);

async function bootstrap() {
  await initPlatform();
  applyTheme(useSettingsStore.getState().theme);
  applyMotion(useSettingsStore.getState().motion);

  const fs = useFileStore.getState();
  const custom = useSettingsStore.getState().defaultLocalPath.trim();
  let start = custom || fs.localPath;
  if (!start || start === "/") {
    start = await getHomeDir().catch(() => "/");
  }
  fs.navigateLocal(start).then(() => {
    if (useFileStore.getState().localError) {
      getHomeDir().then((home) => useFileStore.getState().navigateLocal(home)).catch(() => {});
    }
  });

  ReactDOM.createRoot(document.getElementById("root")!).render(
    <React.StrictMode>
      <App />
    </React.StrictMode>,
  );
}

bootstrap();
