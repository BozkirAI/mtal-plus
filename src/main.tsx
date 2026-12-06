import "./styles/app.css";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { applyAnimationMode, applyThemePreset } from "./lib/theme";
import { readStoreSync } from "./lib/storage";
import { registerServiceWorker } from "./lib/pwa";
import { App } from "./App";

export function bootstrapCampusInfrastructure(): void {
  const store = readStoreSync();
  applyThemePreset(store.settings.themePreset);
  applyAnimationMode(store.settings.animationMode);

  if (typeof window !== "undefined") {
    window.addEventListener("load", () => {
      void registerServiceWorker("./sw.js");
    });
  }
}

if (typeof window !== "undefined") {
  bootstrapCampusInfrastructure();
  const rootEl = document.getElementById("app");
  if (rootEl) {
    createRoot(rootEl).render(
      <StrictMode>
        <App />
      </StrictMode>
    );
  }
}
