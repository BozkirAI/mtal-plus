import { Button } from "@astryxdesign/core/Button";
import { HStack } from "@astryxdesign/core/HStack";
import type { AnimationMode, ProgressStore } from "../types/curriculum";
import { getThemeMeta } from "../lib/theme";
import { BrandLogo } from "./BrandLogo";
import { IconMoon, IconSearch, IconSettings, IconSpark, IconSun } from "./Icons";
import { PomodoroWidget } from "./PomodoroWidget";

export type AppView =
  | "landing"
  | "campus"
  | "unit"
  | "glossary"
  | "mock-exam"
  | "review"
  | "references"
  | "tools"
  | "settings";

interface TopBarProps {
  view: AppView;
  store: ProgressStore;
  hasEnteredCampus: boolean;
  onNavigate: (view: AppView) => void;
  onOpenSearch: () => void;
  onToggleMotion: () => void;
  onToggleQuickDark: () => void;
}

const NAV_ITEMS: ReadonlyArray<{ id: AppView; label: string }> = [
  { id: "campus", label: "Dersler" },
  { id: "glossary", label: "Sözlük" },
  { id: "mock-exam", label: "Deneme" },
  { id: "review", label: "Tekrar" },
  { id: "tools", label: "Atölye" },
  { id: "references", label: "Referans" },
];

export function TopBar({
  view,
  store,
  hasEnteredCampus,
  onNavigate,
  onOpenSearch,
  onToggleMotion,
  onToggleQuickDark,
}: TopBarProps) {
  const themeMeta = getThemeMeta(store.settings.themePreset);
  const motionMode: AnimationMode = store.settings.animationMode;

  return (
    <header className="bz-topbar">
      <HStack
        className="bz-container"
        hAlign="between"
        vAlign="center"
        gap={2}
        paddingBlock={2}
        wrap="wrap"
      >
        <button
          type="button"
          onClick={() => onNavigate(hasEnteredCampus ? "campus" : "landing")}
          aria-label="Bozkıredu MTAL+ ana sayfa"
          style={{
            background: "transparent",
            border: 0,
            padding: "4px 2px",
            cursor: "pointer",
            display: "inline-flex",
            alignItems: "center",
          }}
        >
          <BrandLogo mode={themeMeta.mode} height={22} />
        </button>

        {hasEnteredCampus && view !== "landing" && (
          <nav aria-label="Ana gezinme">
            <HStack gap={0.5} vAlign="center" wrap="wrap">
              {NAV_ITEMS.map((item) => {
                const isActive =
                  view === item.id ||
                  (item.id === "campus" && view === "unit");
                return (
                  <Button
                    key={item.id}
                    label={item.label}
                    size="sm"
                    variant={isActive ? "primary" : "ghost"}
                    onClick={() => onNavigate(item.id)}
                  />
                );
              })}
            </HStack>
          </nav>
        )}

        <HStack gap={1} vAlign="center" wrap="wrap">
          {hasEnteredCampus && view !== "landing" && (
            <>
              <PomodoroWidget />
              <Button
                label="Ara"
                size="sm"
                variant="ghost"
                isIconOnly
                icon={<IconSearch size={15} />}
                onClick={onOpenSearch}
                tooltip="Ders ve ünite ara (Ctrl+K)"
              />
            </>
          )}

          <Button
            label={themeMeta.mode === "dark" ? "Açık" : "Koyu"}
            size="sm"
            variant="ghost"
            isIconOnly
            icon={
              themeMeta.mode === "dark" ? (
                <IconSun size={15} />
              ) : (
                <IconMoon size={15} />
              )
            }
            onClick={onToggleQuickDark}
            tooltip="Siyah-Beyaz Açık / Koyu hızlı geçiş"
          />

          <Button
            label={motionMode === "animated" ? "Animasyonlu" : "Animasyonsuz"}
            size="sm"
            variant="ghost"
            icon={<IconSpark size={15} />}
            onClick={onToggleMotion}
            tooltip="Animasyonlu / Animasyonsuz mod değiştir"
          />

          <Button
            label="Ayarlar"
            size="sm"
            variant={view === "settings" ? "primary" : "ghost"}
            isIconOnly={hasEnteredCampus && view !== "landing"}
            icon={<IconSettings size={15} />}
            onClick={() => onNavigate("settings")}
            tooltip="Ayarlar, 10 tema ve .json yedekleme"
          />
        </HStack>
      </HStack>
    </header>
  );
}
