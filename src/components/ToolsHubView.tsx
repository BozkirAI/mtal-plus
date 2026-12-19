import { Suspense, lazy, useEffect, useMemo, useRef, useState } from "react";
import { Badge } from "@astryxdesign/core/Badge";
import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { Divider } from "@astryxdesign/core/Divider";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { SegmentedControl, SegmentedControlItem } from "@astryxdesign/core/SegmentedControl";
import { Selector } from "@astryxdesign/core/Selector";
import { Tab, TabList } from "@astryxdesign/core/TabList";
import { Text } from "@astryxdesign/core/Text";
import { TextInput } from "@astryxdesign/core/TextInput";
import { VStack } from "@astryxdesign/core/VStack";
import type {
  CurriculumIndex,
  FieldSlug,
  ProgressStore,
  StoredPdfMeta,
} from "../types/curriculum";
import { filterSubjectsByFieldBranchGrade, loadUnitById } from "../lib/data";
import {
  deleteStoredPdf,
  getPdfBlob,
  listStoredPdfs,
  savePdfFile,
} from "../lib/pdfDb";
import { calculateDailyStreak } from "../lib/storage";
import {
  IconArrowRight,
  IconCalculator,
  IconCalendar,
  IconChart,
  IconFile,
  IconPrinter,
  IconRefresh,
  IconSpark,
  IconTrash,
  IconUpload,
} from "./Icons";

type HubTab =
  | "sim"
  | "sprint"
  | "yazili"
  | "kartdeste"
  | "karne"
  | "takvim"
  | "hesaplayici"
  | "pdf";

const SimulatorsPanel = lazy(() =>
  import("./SimulatorsPanel").then((m) => ({ default: m.SimulatorsPanel }))
);
const WrittenExamBuilder = lazy(() =>
  import("./WrittenExamBuilder").then((m) => ({ default: m.WrittenExamBuilder }))
);
const CustomDeckPanel = lazy(() =>
  import("./CustomDeckPanel").then((m) => ({ default: m.CustomDeckPanel }))
);

interface ToolsHubViewProps {
  index: CurriculumIndex;
  store: ProgressStore;
  onOpenUnit: (unitId: string) => void;
}

/* ============================================================================
   1. 60-Second Rapid Sprint (inspired by bozkiredu-mtal SprintView)
   ============================================================================ */
interface SprintItem {
  prompt: string;
  options: string[];
  correctIndex: number;
  sourceLabel: string;
}

const SPRINT_BEST_KEY = "bozkiredu-sprint-best-v1";

function readSprintBest(): number {
  try {
    return Math.max(0, Number.parseInt(localStorage.getItem(SPRINT_BEST_KEY) ?? "0", 10) || 0);
  } catch {
    return 0;
  }
}

function writeSprintBest(score: number): void {
  try {
    localStorage.setItem(SPRINT_BEST_KEY, String(score));
  } catch {
    // ignore
  }
}

function SprintTool({
  index,
  store,
}: {
  index: CurriculumIndex;
  store: ProgressStore;
}) {
  const activeField: FieldSlug =
    store.selectedField === "bilisim" || store.selectedField === "ortak"
      ? "elektrik-elektronik"
      : store.selectedField;

  const subjects = useMemo(
    () =>
      filterSubjectsByFieldBranchGrade(
        index,
        activeField,
        store.selectedGrade,
        store.selectedBranch
      ),
    [index, activeField, store.selectedGrade, store.selectedBranch]
  );

  const [phase, setPhase] = useState<"idle" | "loading" | "running" | "done">("idle");
  const [pool, setPool] = useState<SprintItem[]>([]);
  const [cursor, setCursor] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(60);
  const [score, setScore] = useState(0);
  const [answered, setAnswered] = useState(0);
  const [combo, setCombo] = useState(0);
  const [bestCombo, setBestCombo] = useState(0);
  const [bestRecord, setBestRecord] = useState<number>(() => readSprintBest());
  const [lastPick, setLastPick] = useState<{ idx: number; ok: boolean } | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (phase !== "running") return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setPhase("done");
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [phase]);

  useEffect(() => {
    if (phase === "done" && score > bestRecord) {
      setBestRecord(score);
      writeSprintBest(score);
    }
  }, [phase, score, bestRecord]);

  const startSprint = async () => {
    setPhase("loading");
    setErr(null);
    try {
      const unitIds = subjects
        .flatMap((s) => s.units.map((u) => u.id))
        .slice(0, 10);
      const loaded = await Promise.all(unitIds.map((id) => loadUnitById(id)));
      const items: SprintItem[] = [];
      for (const u of loaded) {
        for (const q of u.quickCheck) {
          items.push({
            prompt: q.question,
            options: q.options,
            correctIndex: q.correctIndex,
            sourceLabel: `${u.subject} · Ü${u.unitNumber}`,
          });
        }
        for (const tf of u.trueFalse) {
          items.push({
            prompt: tf.statement,
            options: ["Doğru", "Yanlış"],
            correctIndex: tf.isTrue ? 0 : 1,
            sourceLabel: `${u.subject} · Ü${u.unitNumber} (D/Y)`,
          });
        }
      }
      if (items.length === 0) {
        setErr("Seçili sınıf için soru bulunamadı.");
        setPhase("idle");
        return;
      }
      // Fisher-Yates shuffle
      for (let i = items.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [items[i], items[j]] = [items[j], items[i]];
      }
      setPool(items);
      setCursor(0);
      setSecondsLeft(60);
      setScore(0);
      setAnswered(0);
      setCombo(0);
      setBestCombo(0);
      setLastPick(null);
      setPhase("running");
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Sprint başlatılamadı.");
      setPhase("idle");
    }
  };

  const handleAnswer = (optIdx: number) => {
    if (phase !== "running" || lastPick) return;
    const item = pool[cursor % pool.length];
    const ok = optIdx === item.correctIndex;
    setLastPick({ idx: optIdx, ok });
    setAnswered((a) => a + 1);
    if (ok) {
      const nextCombo = combo + 1;
      setCombo(nextCombo);
      setBestCombo((b) => Math.max(b, nextCombo));
      setScore((s) => s + (nextCombo >= 3 ? 2 : 1));
    } else {
      setCombo(0);
    }
    window.setTimeout(() => {
      setLastPick(null);
      setCursor((c) => c + 1);
    }, 260);
  };

  if (phase === "idle" || phase === "loading") {
    return (
      <Card padding={5} elevation="none">
        <VStack gap={3}>
          <HStack hAlign="between" vAlign="center" wrap="wrap" gap={2}>
            <VStack gap={0.5}>
              <Heading level={2}>60 Saniye Hızlı Sprint</Heading>
              <Text color="secondary">
                {store.selectedGrade}. sınıf derslerinden karışık D/Y ve çoktan seçmeli
                sorularla hızını ölç. 3 üst üste doğru yanıt +2 puan kazandırır.
              </Text>
            </VStack>
            <Badge label={`Rekor: ${bestRecord} puan`} variant="neutral" />
          </HStack>

          {err && <Banner status="error" title="Hata" description={err} />}

          <HStack>
            <Button
              label="60 Saniye Sprinti Başlat"
              variant="primary"
              isLoading={phase === "loading"}
              icon={<IconSpark size={15} />}
              onClick={startSprint}
            />
          </HStack>
        </VStack>
      </Card>
    );
  }

  if (phase === "done") {
    return (
      <Card padding={5} elevation="none">
        <VStack gap={3}>
          <Heading level={2}>Süre Doldu!</Heading>
          <HStack gap={4} wrap="wrap">
            <VStack gap={0}>
              <Text type="supporting" color="secondary">Toplam Puan</Text>
              <Text size="lg" weight="bold" hasTabularNumbers>{score}</Text>
            </VStack>
            <VStack gap={0}>
              <Text type="supporting" color="secondary">Yanıtlanan</Text>
              <Text size="lg" weight="bold" hasTabularNumbers>{answered} soru</Text>
            </VStack>
            <VStack gap={0}>
              <Text type="supporting" color="secondary">En İyi Seri</Text>
              <Text size="lg" weight="bold" hasTabularNumbers>{bestCombo}x</Text>
            </VStack>
            <VStack gap={0}>
              <Text type="supporting" color="secondary">Kişisel Rekor</Text>
              <Text size="lg" weight="bold" hasTabularNumbers>{Math.max(score, bestRecord)}</Text>
            </VStack>
          </HStack>
          <HStack gap={2}>
            <Button
              label="Tekrar Yarış"
              variant="primary"
              icon={<IconRefresh size={15} />}
              onClick={startSprint}
            />
            <Button
              label="Kapat"
              variant="secondary"
              onClick={() => setPhase("idle")}
            />
          </HStack>
        </VStack>
      </Card>
    );
  }

  const current = pool[cursor % pool.length];
  const letters = ["A", "B", "C", "D"];

  return (
    <Card padding={5} elevation="none">
      <VStack gap={4}>
        <HStack hAlign="between" vAlign="center" wrap="wrap" gap={2}>
          <HStack gap={2} vAlign="center">
            <Text
              weight="bold"
              hasTabularNumbers
              style={{ fontFamily: '"JetBrains Mono", monospace', fontSize: "1.2rem" }}
            >
              {secondsLeft} sn
            </Text>
            <Badge label={`Puan: ${score}`} variant="neutral" />
            {combo >= 2 && <Badge label={`${combo}x Seri`} variant="success" />}
          </HStack>
          <Button
            label="Bitir"
            size="sm"
            variant="ghost"
            onClick={() => setPhase("done")}
          />
        </HStack>

        <div key={cursor} className="bz-card-slide">
          <VStack gap={3}>
            <Text type="supporting" color="secondary">
              {current.sourceLabel}
            </Text>
            <Text size="lg" weight="semibold" as="p" style={{ margin: 0, lineHeight: 1.5 }}>
              {current.prompt}
            </Text>
            <VStack gap={1.5}>
              {current.options.map((opt, idx) => {
                let state: "correct" | "wrong" | undefined;
                if (lastPick) {
                  if (idx === current.correctIndex) state = "correct";
                  else if (idx === lastPick.idx && !lastPick.ok) state = "wrong";
                }
                return (
                  <button
                    key={idx}
                    type="button"
                    className="bz-option-btn"
                    data-state={state}
                    onClick={() => handleAnswer(idx)}
                  >
                    <span className="bz-option-key">
                      {current.options.length === 2 ? (idx === 0 ? "D" : "Y") : letters[idx]}
                    </span>
                    <span>{opt}</span>
                  </button>
                );
              })}
            </VStack>
          </VStack>
        </div>
      </VStack>
    </Card>
  );
}

/* ============================================================================
   2. Academic Report Card & 14-Day Activity Bar Chart (from bozkiredu-mtal)
   ============================================================================ */
function ReportCardTool({
  index,
  store,
  onOpenUnit,
}: {
  index: CurriculumIndex;
  store: ProgressStore;
  onOpenUnit: (unitId: string) => void;
}) {
  const activeField: FieldSlug =
    store.selectedField === "bilisim" || store.selectedField === "ortak"
      ? "elektrik-elektronik"
      : store.selectedField;

  const subjects = useMemo(
    () =>
      filterSubjectsByFieldBranchGrade(
        index,
        activeField,
        store.selectedGrade,
        store.selectedBranch
      ),
    [index, activeField, store.selectedGrade, store.selectedBranch]
  );

  const streak = useMemo(
    () => calculateDailyStreak(store.dailyActivity),
    [store.dailyActivity]
  );

  const days14 = useMemo(() => {
    const out: Array<{ key: string; label: string; count: number }> = [];
    const today = new Date();
    for (let i = 13; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
      out.push({
        key,
        label: String(d.getDate()),
        count: store.dailyActivity[key] ?? 0,
      });
    }
    return out;
  }, [store.dailyActivity]);

  const maxDay = Math.max(1, ...days14.map((d) => d.count));

  const totals = useMemo(() => {
    let studiedUnits = 0;
    let totalQuiz = 0;
    let quizCount = 0;
    let masteredCards = 0;
    for (const p of Object.values(store.units)) {
      if (
        p.understoodCards.length > 0 ||
        p.masteredFlashcards.length > 0 ||
        p.quizBestScore !== undefined
      ) {
        studiedUnits += 1;
      }
      if (p.quizBestScore !== undefined) {
        totalQuiz += p.quizBestScore;
        quizCount += 1;
      }
      masteredCards += p.masteredFlashcards.length;
    }
    return {
      studiedUnits,
      avgQuiz: quizCount > 0 ? Math.round(totalQuiz / quizCount) : 0,
      masteredCards,
    };
  }, [store.units]);

  return (
    <VStack gap={4}>
      <Card padding={5} elevation="none">
        <VStack gap={4}>
          <HStack hAlign="between" vAlign="center" wrap="wrap" gap={2}>
            <VStack gap={0.5}>
              <Heading level={2}>Çalışma Karnesi</Heading>
              <Text type="supporting" color="secondary">
                Son 14 günlük çalışma ritmin ve {store.selectedGrade}. sınıf ders özetin.
              </Text>
            </VStack>
            <Button
              label="Karneyi Yazdır"
              size="sm"
              variant="secondary"
              icon={<IconPrinter size={15} />}
              onClick={() => window.print()}
            />
          </HStack>

          <HStack gap={5} wrap="wrap">
            <VStack gap={0}>
              <Text type="supporting" color="secondary">Çalışma Serisi</Text>
              <Text size="lg" weight="bold" hasTabularNumbers>{streak} gün</Text>
            </VStack>
            <VStack gap={0}>
              <Text type="supporting" color="secondary">Çalışılan Ünite</Text>
              <Text size="lg" weight="bold" hasTabularNumbers>{totals.studiedUnits}</Text>
            </VStack>
            <VStack gap={0}>
              <Text type="supporting" color="secondary">Ortalama Test</Text>
              <Text size="lg" weight="bold" hasTabularNumbers>%{totals.avgQuiz}</Text>
            </VStack>
            <VStack gap={0}>
              <Text type="supporting" color="secondary">Hakim Bilgi Kartı</Text>
              <Text size="lg" weight="bold" hasTabularNumbers>{totals.masteredCards}</Text>
            </VStack>
          </HStack>

          <Divider />

          <VStack gap={1.5}>
            <Text type="label" weight="semibold">
              Son 14 Gün Etkinlik Grafiği
            </Text>
            <div className="bz-bar-chart" role="img" aria-label="Son 14 günlük çalışma grafiği">
              {days14.map((d) => {
                const ratio = d.count === 0 ? 0.05 : Math.max(0.14, d.count / maxDay);
                return (
                  <div
                    key={d.key}
                    className="bz-bar-col"
                    title={`${d.key}: ${d.count} etkinlik`}
                  >
                    <div
                      className="bz-bar-fill"
                      style={{
                        height: `${Math.round(ratio * 72)}px`,
                        opacity: d.count === 0 ? 0.18 : 1,
                      }}
                    />
                    <Text size="xsm" color="secondary" hasTabularNumbers>
                      {d.label}
                    </Text>
                  </div>
                );
              })}
            </div>
          </VStack>
        </VStack>
      </Card>

      <div className="bz-table-wrap">
        <table className="bz-table">
          <thead>
            <tr>
              <th>Ders ({store.selectedGrade}. Sınıf)</th>
              <th>İlerleme</th>
              <th>En İyi Test Ort.</th>
              <th>İlk Ünite</th>
            </tr>
          </thead>
          <tbody>
            {subjects.map((s) => {
              let done = 0;
              let qSum = 0;
              let qCnt = 0;
              for (const u of s.units) {
                const p = store.units[u.id];
                if (
                  p &&
                  (p.understoodCards.length > 0 ||
                    p.masteredFlashcards.length > 0 ||
                    p.quizBestScore !== undefined)
                ) {
                  done += 1;
                }
                if (p?.quizBestScore !== undefined) {
                  qSum += p.quizBestScore;
                  qCnt += 1;
                }
              }
              return (
                <tr key={s.key}>
                  <td>
                    <Text weight="medium">{s.subjectName}</Text>
                  </td>
                  <td className="bz-tabular">
                    {done}/{s.units.length} ünite
                  </td>
                  <td className="bz-tabular">
                    {qCnt > 0 ? `%${Math.round(qSum / qCnt)}` : "—"}
                  </td>
                  <td>
                    {s.units[0] && (
                      <Button
                        label="Aç"
                        size="sm"
                        variant="ghost"
                        icon={<IconArrowRight size={14} />}
                        onClick={() => onOpenUnit(s.units[0].id)}
                      />
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </VStack>
  );
}

/* ============================================================================
   3. Exam Schedule & Countdown (from bozkiredu-mtal ExamScheduleView)
   ============================================================================ */
interface ExamEntry {
  id: string;
  title: string;
  date: string;
  note?: string;
}

const EXAMS_STORAGE_KEY = "bozkiredu-exam-schedule-v1";

function loadExams(): ExamEntry[] {
  try {
    const raw = localStorage.getItem(EXAMS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveExams(list: ExamEntry[]): void {
  try {
    localStorage.setItem(EXAMS_STORAGE_KEY, JSON.stringify(list));
  } catch {
    // ignore
  }
}

function daysUntil(dateIso: string): number {
  const now = new Date();
  const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const [y, m, d] = dateIso.split("-").map(Number);
  if (!y || !m || !d) return 0;
  const target = new Date(y, m - 1, d).getTime();
  return Math.round((target - startToday) / 86_400_000);
}

function ExamScheduleTool() {
  const [exams, setExams] = useState<ExamEntry[]>(() => loadExams());
  const [title, setTitle] = useState("");
  const [date, setDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 7);
    return d.toISOString().slice(0, 10);
  });
  const [note, setNote] = useState("");

  const addExam = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = title.trim();
    if (!clean || !date) return;
    const next: ExamEntry[] = [
      ...exams,
      {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        title: clean,
        date,
        note: note.trim() || undefined,
      },
    ].sort((a, b) => a.date.localeCompare(b.date));
    setExams(next);
    saveExams(next);
    setTitle("");
    setNote("");
  };

  const removeExam = (id: string) => {
    const next = exams.filter((x) => x.id !== id);
    setExams(next);
    saveExams(next);
  };

  return (
    <VStack gap={4}>
      <Card padding={5} elevation="none">
        <form onSubmit={addExam}>
          <VStack gap={3}>
            <Heading level={2}>Sınav Takvimi Ekle</Heading>
            <div className="bz-two-col">
              <TextInput
                label="Ders / Sınav Adı"
                value={title}
                onChange={setTitle}
                placeholder="Örn. Elektrik Esasları 1. Yazılı"
              />
              <VStack gap={1}>
                <Text type="label" weight="medium">
                  Sınav Tarihi
                </Text>
                <input
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  style={{
                    height: "38px",
                    padding: "0 10px",
                    borderRadius: "var(--radius-element, 6px)",
                    border: "1px solid var(--color-border-control)",
                    background: "var(--color-background-surface)",
                    color: "var(--color-text-primary)",
                    fontFamily: "inherit",
                  }}
                />
              </VStack>
            </div>
            <TextInput
              label="Kapsam Notu (isteğe bağlı)"
              value={note}
              onChange={setNote}
              placeholder="Örn. Ünite 1 ve Ünite 2 + Ohm Kanunu"
            />
            <HStack>
              <Button
                type="submit"
                label="Sınavı Takvime Ekle"
                variant="primary"
                isDisabled={!title.trim()}
              />
            </HStack>
          </VStack>
        </form>
      </Card>

      {exams.length === 0 ? (
        <Card padding={5} elevation="none">
          <Text color="secondary">
            Henüz kayıtlı sınav tarihi yok. Yaklaşan yazılılarını ekleyerek geri sayımı takip
            edebilirsin (yalnızca bu cihazda saklanır).
          </Text>
        </Card>
      ) : (
        <div className="bz-ledger">
          {exams.map((ex) => {
            const diff = daysUntil(ex.date);
            const badgeText =
              diff < 0
                ? `${Math.abs(diff)} gün önce`
                : diff === 0
                  ? "Bugün"
                  : `${diff} gün kaldı`;
            return (
              <div key={ex.id} className="bz-ledger-row">
                <VStack gap={0.5}>
                  <Text weight="semibold">{ex.title}</Text>
                  <Text type="supporting" color="secondary">
                    {ex.date}
                    {ex.note ? ` · ${ex.note}` : ""}
                  </Text>
                </VStack>
                <HStack gap={2} vAlign="center">
                  <Badge
                    label={badgeText}
                    variant={diff >= 0 && diff <= 3 ? "warning" : "neutral"}
                  />
                  <Button
                    label="Sil"
                    size="sm"
                    variant="ghost"
                    icon={<IconTrash size={14} />}
                    onClick={() => removeExam(ex.id)}
                  />
                </HStack>
              </div>
            );
          })}
        </div>
      )}
    </VStack>
  );
}

/* ============================================================================
   4. Cross-Field MTAL Vocational Calculator (Elektrik, Sağlık, Muhasebe)
   ============================================================================ */
const RESISTOR_COLORS: ReadonlyArray<{
  value: string;
  label: string;
  digit: number;
  mult: number;
}> = [
  { value: "0", label: "Siyah (0)", digit: 0, mult: 1 },
  { value: "1", label: "Kahverengi (1)", digit: 1, mult: 10 },
  { value: "2", label: "Kırmızı (2)", digit: 2, mult: 100 },
  { value: "3", label: "Turuncu (3)", digit: 3, mult: 1_000 },
  { value: "4", label: "Sarı (4)", digit: 4, mult: 10_000 },
  { value: "5", label: "Yeşil (5)", digit: 5, mult: 100_000 },
  { value: "6", label: "Mavi (6)", digit: 6, mult: 1_000_000 },
  { value: "7", label: "Mor (7)", digit: 7, mult: 10_000_000 },
  { value: "8", label: "Gri (8)", digit: 8, mult: 100_000_000 },
  { value: "9", label: "Beyaz (9)", digit: 9, mult: 1_000_000_000 },
];

function formatOhms(ohms: number): string {
  if (ohms >= 1_000_000) return `${(ohms / 1_000_000).toFixed(2).replace(/\.00$/, "")} MΩ`;
  if (ohms >= 1_000) return `${(ohms / 1_000).toFixed(2).replace(/\.00$/, "")} kΩ`;
  return `${ohms} Ω`;
}

function VocationalCalculatorTool({ defaultField }: { defaultField: FieldSlug }) {
  const [calcArea, setCalcArea] = useState<string>(
    defaultField === "saglik-hizmetleri"
      ? "saglik"
      : defaultField === "muhasebe-finansman"
        ? "muhasebe"
        : "elektrik"
  );

  // Elektrik: Ohm & 4-Band Resistor
  const [voltage, setVoltage] = useState("12");
  const [resistance, setResistance] = useState("220");
  const [band1, setBand1] = useState("1"); // Kahve
  const [band2, setBand2] = useState("0"); // Siyah
  const [band3, setBand3] = useState("2"); // Kırmızı (x100 -> 1k)
  const [tol, setTol] = useState("±%5 (Altın)");

  // Sağlık: BMI + IV Drip Rate
  const [weightKg, setWeightKg] = useState("65");
  const [heightCm, setHeightCm] = useState("170");
  const [ivVolume, setIvVolume] = useState("500");
  const [ivHours, setIvHours] = useState("4");
  const [dropFactor, setDropFactor] = useState("20");

  // Muhasebe: KDV
  const [amount, setAmount] = useState("1000");
  const [kdvRate, setKdvRate] = useState("20");
  const [kdvMode, setKdvMode] = useState("haric");

  const vNum = Number.parseFloat(voltage) || 0;
  const rNum = Number.parseFloat(resistance) || 0;
  const currentA = rNum > 0 ? vNum / rNum : 0;
  const powerW = vNum * currentA;

  const b1 = RESISTOR_COLORS.find((c) => c.value === band1) ?? RESISTOR_COLORS[1];
  const b2 = RESISTOR_COLORS.find((c) => c.value === band2) ?? RESISTOR_COLORS[0];
  const b3 = RESISTOR_COLORS.find((c) => c.value === band3) ?? RESISTOR_COLORS[2];
  const resistorOhms = (b1.digit * 10 + b2.digit) * b3.mult;

  const wNum = Number.parseFloat(weightKg) || 0;
  const hM = (Number.parseFloat(heightCm) || 0) / 100;
  const bmi = hM > 0 ? wNum / (hM * hM) : 0;
  const bmiLabel =
    bmi === 0
      ? "—"
      : bmi < 18.5
        ? "Zayıf"
        : bmi < 25
          ? "Normal"
          : bmi < 30
            ? "Fazla Kilolu"
            : "Obez";

  const vol = Number.parseFloat(ivVolume) || 0;
  const hrs = Number.parseFloat(ivHours) || 0;
  const df = Number.parseFloat(dropFactor) || 20;
  const dropsPerMin = hrs > 0 ? Math.round((vol * df) / (hrs * 60)) : 0;

  const amt = Number.parseFloat(amount) || 0;
  const rate = (Number.parseFloat(kdvRate) || 0) / 100;
  const netAmt = kdvMode === "haric" ? amt : rate > 0 ? amt / (1 + rate) : amt;
  const kdvAmt = kdvMode === "haric" ? amt * rate : amt - netAmt;
  const grossAmt = kdvMode === "haric" ? amt + kdvAmt : amt;

  return (
    <VStack gap={4}>
      <SegmentedControl
        label="Mesleki hesaplayıcı alanı"
        value={calcArea}
        onChange={setCalcArea}
      >
        <SegmentedControlItem value="elektrik" label="Elektrik-Elektronik" />
        <SegmentedControlItem value="saglik" label="Sağlık Hizmetleri" />
        <SegmentedControlItem value="muhasebe" label="Muhasebe ve Finansman" />
      </SegmentedControl>

      {calcArea === "elektrik" && (
        <div className="bz-two-col">
          <Card padding={4} elevation="none">
            <VStack gap={3}>
              <Heading level={3}>Ohm Kanunu &amp; Güç</Heading>
              <TextInput
                label="Gerilim (V)"
                value={voltage}
                onChange={setVoltage}
                inputMode="decimal"
              />
              <TextInput
                label="Direnç (Ω)"
                value={resistance}
                onChange={setResistance}
                inputMode="decimal"
              />
              <Divider />
              <Text weight="semibold" hasTabularNumbers>
                Akım (I = V/R): {(currentA * 1000).toFixed(2)} mA ({currentA.toFixed(4)} A)
              </Text>
              <Text type="supporting" color="secondary" hasTabularNumbers>
                Güç (P = V·I): {powerW.toFixed(3)} W
              </Text>
            </VStack>
          </Card>

          <Card padding={4} elevation="none">
            <VStack gap={3}>
              <Heading level={3}>4-Bant Direnç Renk Kodu</Heading>
              <Selector
                label="1. Bant"
                size="sm"
                value={band1}
                onChange={(v) => v && setBand1(v)}
                options={RESISTOR_COLORS.map((c) => ({ value: c.value, label: c.label }))}
              />
              <Selector
                label="2. Bant"
                size="sm"
                value={band2}
                onChange={(v) => v && setBand2(v)}
                options={RESISTOR_COLORS.map((c) => ({ value: c.value, label: c.label }))}
              />
              <Selector
                label="3. Bant (Çarpan)"
                size="sm"
                value={band3}
                onChange={(v) => v && setBand3(v)}
                options={RESISTOR_COLORS.slice(0, 8).map((c) => ({
                  value: c.value,
                  label: `${c.label.split(" ")[0]} (×${c.mult.toLocaleString("tr-TR")})`,
                }))}
              />
              <Selector
                label="Tolerans"
                size="sm"
                value={tol}
                onChange={(v) => v && setTol(v)}
                options={[
                  { value: "±%1 (Kahverengi)", label: "±%1 (Kahverengi)" },
                  { value: "±%5 (Altın)", label: "±%5 (Altın)" },
                  { value: "±%10 (Gümüş)", label: "±%10 (Gümüş)" },
                ]}
              />
              <Divider />
              <Text size="lg" weight="bold" hasTabularNumbers>
                {formatOhms(resistorOhms)} {tol}
              </Text>
            </VStack>
          </Card>
        </div>
      )}

      {calcArea === "saglik" && (
        <div className="bz-two-col">
          <Card padding={4} elevation="none">
            <VStack gap={3}>
              <Heading level={3}>Vücut Kitle İndeksi (VKİ)</Heading>
              <TextInput
                label="Kilo (kg)"
                value={weightKg}
                onChange={setWeightKg}
                inputMode="decimal"
              />
              <TextInput
                label="Boy (cm)"
                value={heightCm}
                onChange={setHeightCm}
                inputMode="decimal"
              />
              <Divider />
              <Text size="lg" weight="bold" hasTabularNumbers>
                VKİ: {bmi.toFixed(1)} kg/m² ({bmiLabel})
              </Text>
            </VStack>
          </Card>

          <Card padding={4} elevation="none">
            <VStack gap={3}>
              <Heading level={3}>Serum Akış Hızı (Damla/Dk)</Heading>
              <TextInput
                label="Toplam Sıvı (mL)"
                value={ivVolume}
                onChange={setIvVolume}
                inputMode="decimal"
              />
              <TextInput
                label="Süre (Saat)"
                value={ivHours}
                onChange={setIvHours}
                inputMode="decimal"
              />
              <SegmentedControl
                label="Damla faktörü"
                size="sm"
                value={dropFactor}
                onChange={setDropFactor}
                layout="fill"
              >
                <SegmentedControlItem value="20" label="Makro (20)" />
                <SegmentedControlItem value="60" label="Mikro (60)" />
              </SegmentedControl>
              <Divider />
              <Text size="lg" weight="bold" hasTabularNumbers>
                {dropsPerMin} damla / dakika
              </Text>
            </VStack>
          </Card>
        </div>
      )}

      {calcArea === "muhasebe" && (
        <Card padding={5} elevation="none">
          <VStack gap={3}>
            <Heading level={3}>KDV Hesaplayıcı (TDHP 191 / 391)</Heading>
            <div className="bz-two-col">
              <TextInput
                label="Tutar (TL)"
                value={amount}
                onChange={setAmount}
                inputMode="decimal"
              />
              <VStack gap={1.5}>
                <Text type="label" weight="medium">KDV Oranı</Text>
                <SegmentedControl
                  label="KDV oranı"
                  size="sm"
                  value={kdvRate}
                  onChange={setKdvRate}
                  layout="fill"
                >
                  <SegmentedControlItem value="1" label="%1" />
                  <SegmentedControlItem value="10" label="%10" />
                  <SegmentedControlItem value="20" label="%20" />
                </SegmentedControl>
              </VStack>
            </div>
            <SegmentedControl
              label="Hesaplama türü"
              size="sm"
              value={kdvMode}
              onChange={setKdvMode}
            >
              <SegmentedControlItem value="haric" label="KDV Hariç Tutardan" />
              <SegmentedControlItem value="dahil" label="KDV Dahil Tutardan" />
            </SegmentedControl>
            <Divider />
            <HStack gap={5} wrap="wrap">
              <VStack gap={0}>
                <Text type="supporting" color="secondary">Matrah (KDV Hariç)</Text>
                <Text size="lg" weight="bold" hasTabularNumbers>
                  {netAmt.toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ₺
                </Text>
              </VStack>
              <VStack gap={0}>
                <Text type="supporting" color="secondary">KDV Tutarı (%{kdvRate})</Text>
                <Text size="lg" weight="bold" hasTabularNumbers>
                  {kdvAmt.toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ₺
                </Text>
              </VStack>
              <VStack gap={0}>
                <Text type="supporting" color="secondary">Genel Toplam (KDV Dahil)</Text>
                <Text size="lg" weight="bold" hasTabularNumbers>
                  {grossAmt.toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ₺
                </Text>
              </VStack>
            </HStack>
          </VStack>
        </Card>
      )}

      <div className="bz-flat-callout">
        <Text type="supporting" color="secondary" as="p" style={{ margin: 0, lineHeight: 1.55 }}>
          {calcArea === "saglik"
            ? "Eğitim Uyarısı: VKİ ve serum damla/dk hesaplayıcıları yalnızca ders çalışması içindir; tıbbi tanı, tedavi veya klinik karar yerine geçmez."
            : calcArea === "elektrik"
              ? "Eğitim Uyarısı: Ohm kanunu ve direnç değerleri teorik eğitim amaçlıdır; yetkili gözetim ve İSG önlemleri olmadan fiilî tesisat uygulaması yapılmamalıdır."
              : "Eğitim Uyarısı: KDV oranları ve vergi hesaplamaları eğitim amaçlıdır; güncel mevzuata göre değişebilir ve mali müşavirlik hizmeti yerine geçmez."}
        </Text>
      </div>
    </VStack>
  );
}

/* ============================================================================
   5. Personal Offline PDF Library (wires src/lib/pdfDb.ts IndexedDB store)
   ============================================================================ */
function PdfLibraryTool({
  grade,
  fieldSlug,
}: {
  grade: number;
  fieldSlug: FieldSlug;
}) {
  const [pdfs, setPdfs] = useState<StoredPdfMeta[]>([]);
  const [status, setStatus] = useState<{ type: "info" | "error" | "success"; text: string } | null>(
    null
  );
  const inputRef = useRef<HTMLInputElement>(null);

  const reload = async () => {
    try {
      const list = await listStoredPdfs();
      setPdfs(list);
    } catch {
      setPdfs([]);
    }
  };

  useEffect(() => {
    void reload();
  }, []);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      await savePdfFile(file, grade, "Ders Notu", "", fieldSlug);
      await reload();
      setStatus({ type: "success", text: `${file.name} cihazına çevrimdışı kaydedildi.` });
    } catch (err) {
      setStatus({
        type: "error",
        text: err instanceof Error ? err.message : "PDF kaydedilemedi.",
      });
    } finally {
      e.target.value = "";
    }
  };

  const openPdf = async (id: string) => {
    const blob = await getPdfBlob(id);
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    window.open(url, "_blank", "noopener");
  };

  const removePdf = async (id: string) => {
    await deleteStoredPdf(id);
    await reload();
    setStatus({ type: "info", text: "PDF kaydı cihazdan silindi." });
  };

  const totalMb = (
    pdfs.reduce((sum, p) => sum + p.size, 0) /
    (1024 * 1024)
  ).toFixed(2);

  return (
    <VStack gap={4}>
      <Card padding={5} elevation="none">
        <VStack gap={3}>
          <HStack hAlign="between" vAlign="center" wrap="wrap" gap={2}>
            <VStack gap={0.5}>
              <Heading level={2}>Çevrimdışı PDF Kitaplığım</Heading>
              <Text type="supporting" color="secondary">
                Ders notlarını veya kendi PDF dosyalarını tarayıcının IndexedDB deposunda
                (sunucuya göndermeden, 0 KB dış veri çıkışıyla) sakla. Toplam: {totalMb} MB.
              </Text>
            </VStack>
            <div>
              <input
                ref={inputRef}
                type="file"
                accept="application/pdf,.pdf"
                onChange={handleUpload}
                style={{ display: "none" }}
              />
              <Button
                label="PDF Ekle"
                variant="primary"
                size="sm"
                icon={<IconUpload size={15} />}
                onClick={() => inputRef.current?.click()}
              />
            </div>
          </HStack>

          {status && (
            <Banner status={status.type} title={status.text} />
          )}
        </VStack>
      </Card>

      {pdfs.length === 0 ? (
        <Card padding={5} elevation="none">
          <Text color="secondary">
            Henüz yüklenmiş PDF yok. Yüklediğin dosyalar Ayarlar&apos;dan alacağın .json yedek
            paketine otomatik dahil edilir.
          </Text>
        </Card>
      ) : (
        <div className="bz-ledger">
          {pdfs.map((pdf) => (
            <div key={pdf.id} className="bz-ledger-row">
              <VStack gap={0.5}>
                <Text weight="medium">{pdf.name}</Text>
                <Text type="supporting" color="secondary" hasTabularNumbers>
                  {(pdf.size / (1024 * 1024)).toFixed(2)} MB ·{" "}
                  {new Date(pdf.addedAt).toLocaleDateString("tr-TR")}
                </Text>
              </VStack>
              <HStack gap={2}>
                <Button
                  label="Aç"
                  size="sm"
                  variant="secondary"
                  onClick={() => openPdf(pdf.id)}
                />
                <Button
                  label="Sil"
                  size="sm"
                  variant="ghost"
                  icon={<IconTrash size={14} />}
                  onClick={() => removePdf(pdf.id)}
                />
              </HStack>
            </div>
          ))}
        </div>
      )}
    </VStack>
  );
}

/* ============================================================================
   Main Tools Hub ("Atölye") View
   ============================================================================ */
export function ToolsHubView({ index, store, onOpenUnit }: ToolsHubViewProps) {
  const [tab, setTab] = useState<HubTab>("sim");

  return (
    <main
      id="main-content"
      className="bz-container-narrow bz-panel-enter"
      style={{ paddingBlock: "28px 56px" }}
    >
      <VStack gap={4}>
        <VStack gap={1}>
          <Heading level={1}>Çalışma Atölyesi</Heading>
          <Text color="secondary">
            Bölüm simülatörleri, 60sn sprint, A4 yazılı kâğıdı üretici, kişisel kart destesi,
            karne, sınav takvimi, mesleki hesaplayıcı ve PDF kitaplığı.
          </Text>
        </VStack>

        <TabList
          value={tab}
          onChange={(v) => setTab(v as HubTab)}
          hasDivider
          size="sm"
        >
          <Tab value="sim" label="Simülatörler" />
          <Tab value="sprint" label="60sn Sprint" icon={<IconSpark size={14} />} />
          <Tab value="yazili" label="Yazılı Kâğıdı" icon={<IconPrinter size={14} />} />
          <Tab value="kartdeste" label="Kart Destem" />
          <Tab value="karne" label="Karne & Grafik" icon={<IconChart size={14} />} />
          <Tab value="takvim" label="Sınav Takvimi" icon={<IconCalendar size={14} />} />
          <Tab value="hesaplayici" label="Hesaplayıcı" icon={<IconCalculator size={14} />} />
          <Tab value="pdf" label="PDF Kitaplığı" icon={<IconFile size={14} />} />
        </TabList>

        <Suspense fallback={<Card padding={4}><Text color="secondary">Modül yükleniyor...</Text></Card>}>
          <div key={tab} className="bz-tab-enter">
            {tab === "sim" && <SimulatorsPanel defaultField={store.selectedField} />}
            {tab === "sprint" && <SprintTool index={index} store={store} />}
            {tab === "yazili" && <WrittenExamBuilder index={index} store={store} />}
            {tab === "kartdeste" && <CustomDeckPanel />}
            {tab === "karne" && (
              <ReportCardTool index={index} store={store} onOpenUnit={onOpenUnit} />
            )}
            {tab === "takvim" && <ExamScheduleTool />}
            {tab === "hesaplayici" && (
              <VocationalCalculatorTool defaultField={store.selectedField} />
            )}
            {tab === "pdf" && (
              <PdfLibraryTool
                grade={store.selectedGrade}
                fieldSlug={store.selectedField}
              />
            )}
          </div>
        </Suspense>
      </VStack>
    </main>
  );
}
