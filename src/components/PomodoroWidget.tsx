import { useEffect, useRef, useState } from "react";
import { Button } from "@astryxdesign/core/Button";
import { Divider } from "@astryxdesign/core/Divider";
import { HStack } from "@astryxdesign/core/HStack";
import { SegmentedControl, SegmentedControlItem } from "@astryxdesign/core/SegmentedControl";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { ambientAudio, type AmbientMode } from "../lib/ambientAudio";
import { IconClock, IconRefresh, IconVolume, IconVolumeOff } from "./Icons";

const POMODORO_COUNT_KEY = "bozkiredu-pomodoro-sessions-v1";

const PRESETS: ReadonlyArray<{ id: string; label: string; minutes: number }> = [
  { id: "25", label: "25 dk", minutes: 25 },
  { id: "50", label: "50 dk", minutes: 50 },
  { id: "5", label: "5 dk", minutes: 5 },
  { id: "15", label: "15 dk", minutes: 15 },
];

function readSessionCount(): number {
  try {
    const raw = localStorage.getItem(POMODORO_COUNT_KEY);
    return raw ? Math.max(0, Number.parseInt(raw, 10) || 0) : 0;
  } catch {
    return 0;
  }
}

function writeSessionCount(count: number): void {
  try {
    localStorage.setItem(POMODORO_COUNT_KEY, String(count));
  } catch {
    // ignore storage errors
  }
}

function formatClock(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function PomodoroWidget() {
  const [open, setOpen] = useState(false);
  const [presetId, setPresetId] = useState("25");
  const [secondsLeft, setSecondsLeft] = useState(25 * 60);
  const [running, setRunning] = useState(false);
  const [sessions, setSessions] = useState<number>(() => readSessionCount());
  const [ambient, setAmbient] = useState<AmbientMode>("off");
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setRunning(false);
          ambientAudio.playChime();
          setSessions((s) => {
            const next = s + 1;
            writeSessionCount(next);
            return next;
          });
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [running]);

  useEffect(() => {
    if (!open) return;
    const onOutside = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("mousedown", onOutside);
    window.addEventListener("keydown", onEsc);
    return () => {
      window.removeEventListener("mousedown", onOutside);
      window.removeEventListener("keydown", onEsc);
    };
  }, [open]);

  useEffect(() => {
    return () => {
      ambientAudio.stop();
    };
  }, []);

  const selectPreset = (val: string) => {
    const found = PRESETS.find((p) => p.id === val) ?? PRESETS[0];
    setPresetId(found.id);
    setRunning(false);
    setSecondsLeft(found.minutes * 60);
  };

  const resetTimer = () => {
    const found = PRESETS.find((p) => p.id === presetId) ?? PRESETS[0];
    setRunning(false);
    setSecondsLeft(found.minutes * 60);
  };

  const changeAmbient = (val: string) => {
    const next: AmbientMode =
      val === "brown" || val === "rain" ? val : "off";
    setAmbient(ambientAudio.start(next));
  };

  const totalSec =
    (PRESETS.find((p) => p.id === presetId)?.minutes ?? 25) * 60;
  const pct = totalSec > 0 ? Math.round(((totalSec - secondsLeft) / totalSec) * 100) : 0;

  return (
    <div ref={wrapRef} className="bz-pomodoro-wrap">
      <Button
        label={running ? formatClock(secondsLeft) : "Odak"}
        size="sm"
        variant={running || open ? "primary" : "ghost"}
        icon={<IconClock size={15} />}
        onClick={() => setOpen((v) => !v)}
        tooltip="Pomodoro zamanlayıcı ve odak sesi"
      />

      {open && (
        <div
          className="bz-pomodoro-pop"
          role="dialog"
          aria-label="Pomodoro odak zamanlayıcı"
        >
          <VStack gap={3}>
            <HStack hAlign="between" vAlign="center">
              <Text weight="semibold">Odak Zamanlayıcı</Text>
              <Text type="supporting" color="secondary" hasTabularNumbers>
                {sessions} oturum
              </Text>
            </HStack>

            <SegmentedControl
              label="Süre seçimi"
              size="sm"
              value={presetId}
              onChange={selectPreset}
              layout="fill"
            >
              {PRESETS.map((p) => (
                <SegmentedControlItem key={p.id} value={p.id} label={p.label} />
              ))}
            </SegmentedControl>

            <VStack gap={1} hAlign="center" style={{ paddingBlock: "6px" }}>
              <Text
                weight="bold"
                hasTabularNumbers
                style={{
                  fontFamily: '"JetBrains Mono", monospace',
                  fontSize: "2.1rem",
                  lineHeight: 1.1,
                  letterSpacing: "-0.02em",
                }}
              >
                {formatClock(secondsLeft)}
              </Text>
              <div
                style={{
                  width: "100%",
                  height: "4px",
                  borderRadius: "999px",
                  background: "var(--color-track)",
                  overflow: "hidden",
                }}
              >
                <div
                  style={{
                    width: "100%",
                    height: "100%",
                    background: "var(--color-accent)",
                    transformOrigin: "left",
                    transform: `scaleX(${Math.max(0, Math.min(1, pct / 100))})`,
                    transition: "transform 300ms var(--app-ease)",
                  }}
                />
              </div>
            </VStack>

            <HStack gap={2}>
              <Button
                label={running ? "Duraklat" : "Başlat"}
                variant="primary"
                size="sm"
                width="100%"
                onClick={() => {
                  if (secondsLeft === 0) resetTimer();
                  setRunning((r) => !r);
                }}
              />
              <Button
                label="Sıfırla"
                variant="secondary"
                size="sm"
                icon={<IconRefresh size={14} />}
                onClick={resetTimer}
              />
            </HStack>

            <Divider />

            <VStack gap={1.5}>
              <HStack gap={1.5} vAlign="center">
                {ambient === "off" ? (
                  <IconVolumeOff size={14} />
                ) : (
                  <IconVolume size={14} />
                )}
                <Text type="supporting" color="secondary">
                  Çevrimdışı Odak Sesi
                </Text>
              </HStack>
              <SegmentedControl
                label="Odak sesi"
                size="sm"
                value={ambient}
                onChange={changeAmbient}
                layout="fill"
              >
                <SegmentedControlItem value="off" label="Kapalı" />
                <SegmentedControlItem value="brown" label="Derin" />
                <SegmentedControlItem value="rain" label="Yağmur" />
              </SegmentedControl>
            </VStack>
          </VStack>
        </div>
      )}
    </div>
  );
}
