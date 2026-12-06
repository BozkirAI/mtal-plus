import { applyAnimationMode, applyThemePreset } from "./lib/theme";
import { readStoreSync } from "./lib/storage";
import { registerServiceWorker } from "./lib/pwa";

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
}
