import { Button } from "@astryxdesign/core/Button";
import { HStack } from "@astryxdesign/core/HStack";
import { Text } from "@astryxdesign/core/Text";
import type { AnimationMode, ProgressStore } from "../types/curriculum";
import { getThemeMeta } from "../lib/theme";
import { BrandLogo } from "./BrandLogo";
import { IconSearch, IconSettings, IconSpark } from "./Icons";

export type AppView =
  | "landing"
  | "campus"
  | "unit"
  | "glossary"
  | "mock-exam"
  | "review"
  | "references"
  | "settings";

interface TopBarProps {
  view: AppView;
  store: ProgressStore;
  hasEnteredCampus: boolean;
  onNavigate: (view: AppView) => void;
  onOpenSearch: () => void;
  onToggleMotion: () => void;
}

const NAV_ITEMS: ReadonlyArray<{ id: AppView; label: string }> = [
  { id: "campus", label: "Dersler" },
  { id: "glossary", label: "Sözlük" },
  { id: "mock-exam", label: "Deneme" },
  { id: "review", label: "Tekrar" },
  { id: "references", label: "Referans" },
];

export function TopBar({
  view,
  store,
  hasEnteredCampus,
  onNavigate,
  onOpenSearch,
  onToggleMotion,
}: TopBarProps) {
  const themeMeta = getThemeMeta(store.settings.themePreset);
  const motionMode: AnimationMode = store.settings.animationMode;
  const displayName =
    store.profile.mode === "guest"
      ? "Konuk"
      : [store.profile.firstName, store.profile.lastName]
          .filter(Boolean)
          .join(" ");

  return (
    <header className="bz-topbar">
      <HStack
        className="bz-container"
        hAlign="between"
        vAlign="center"
        gap={3}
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
            <HStack gap={1} vAlign="center" wrap="wrap">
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

        <HStack gap={1.5} vAlign="center" wrap="wrap">
          {hasEnteredCampus && view !== "landing" && (
            <Button
              label="Ara"
              size="sm"
              variant="secondary"
              icon={<IconSearch size={15} />}
              onClick={onOpenSearch}
              tooltip="Ders ve ünite ara (Ctrl+K)"
            />
          )}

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
            variant={view === "settings" ? "primary" : "secondary"}
            icon={<IconSettings size={15} />}
            onClick={() => onNavigate("settings")}
          />

          {hasEnteredCampus && view !== "landing" && (
            <Text
              type="supporting"
              color="secondary"
              style={{
                paddingInline: "6px",
                whiteSpace: "nowrap",
              }}
            >
              {displayName}
            </Text>
          )}
        </HStack>
      </HStack>
    </header>
  );
}
