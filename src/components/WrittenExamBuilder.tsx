import { useMemo, useState } from "react";
import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { Divider } from "@astryxdesign/core/Divider";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { Selector } from "@astryxdesign/core/Selector";
import { Switch } from "@astryxdesign/core/Switch";
import { Text } from "@astryxdesign/core/Text";
import { TextInput } from "@astryxdesign/core/TextInput";
import { VStack } from "@astryxdesign/core/VStack";
import type {
  CurriculumIndex,
  FieldSlug,
  FillBlankQuestion,
  ProgressStore,
  QuickCheckQuestion,
  TrueFalseQuestion,
} from "../types/curriculum";
import { filterSubjectsByFieldBranchGrade, loadUnitById } from "../lib/data";
import { IconPrinter, IconRefresh } from "./Icons";

interface GeneratedExam {
  title: string;
  subjectName: string;
  unitLabels: string[];
  trueFalse: Array<TrueFalseQuestion & { unitNum: number }>;
  fillBlanks: Array<FillBlankQuestion & { unitNum: number }>;
  mcq: Array<QuickCheckQuestion & { unitNum: number }>;
}

function sampleRandom<T>(arr: T[], count: number): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy.slice(0, Math.min(count, copy.length));
}

export function WrittenExamBuilder({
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

  const [subjectKey, setSubjectKey] = useState(subjects[0]?.key ?? "");
  const activeSubject =
    subjects.find((s) => s.key === subjectKey) ?? subjects[0];

  const [selectedUnits, setSelectedUnits] = useState<string[]>(() =>
    activeSubject ? activeSubject.units.slice(0, 2).map((u) => u.id) : []
  );
  const [schoolHeader, setSchoolHeader] = useState(
    `${store.selectedGrade}. Sınıf Mesleki ve Teknik Anadolu Lisesi — 1. Dönem Yazılı Sınavı`
  );
  const [includeAnswers, setIncludeAnswers] = useState(true);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [exam, setExam] = useState<GeneratedExam | null>(null);

  const toggleUnit = (uid: string) => {
    setSelectedUnits((prev) =>
      prev.includes(uid) ? prev.filter((id) => id !== uid) : [...prev, uid].slice(-4)
    );
  };

  const buildPaper = async () => {
    if (!activeSubject || selectedUnits.length === 0) return;
    setLoading(true);
    setErr(null);
    try {
      const units = await Promise.all(selectedUnits.map((id) => loadUnitById(id)));
      const tfPool = units.flatMap((u) =>
        u.trueFalse.map((t) => ({ ...t, unitNum: u.unitNumber }))
      );
      const fbPool = units.flatMap((u) =>
        u.fillBlanks.map((f) => ({ ...f, unitNum: u.unitNumber }))
      );
      const mcqPool = units.flatMap((u) =>
        u.quickCheck.map((q) => ({ ...q, unitNum: u.unitNumber }))
      );

      setExam({
        title: schoolHeader.trim() || `${activeSubject.subjectName} Yazılı Kâğıdı`,
        subjectName: activeSubject.subjectName,
        unitLabels: units.map((u) => `Ü${u.unitNumber}: ${u.title}`),
        trueFalse: sampleRandom(tfPool, 5),
        fillBlanks: sampleRandom(fbPool, 5),
        mcq: sampleRandom(mcqPool, 10),
      });
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Yazılı kâğıdı oluşturulamadı.");
    } finally {
      setLoading(false);
    }
  };

  const letters = ["A", "B", "C", "D"];

  return (
    <VStack gap={4}>
      <Card padding={5} elevation="none" className="bz-no-print">
        <VStack gap={3}>
          <Heading level={2}>Yazılı Kâğıdı Üretici (A4 PDF + Cevap Anahtarı)</Heading>
          <Text type="supporting" color="secondary">
            Hem öğretmenler hem sınav tekrarı yapan öğrenciler için seçilen 1–4 üniteden karma
            (5 D/Y + 5 Boşluk Doldurma + 10 Test = 100 puan) A4 yazılı kâğıdı ve ayrı cevap
            anahtarı oluşturur.
          </Text>

          <Selector
            label="Ders"
            value={activeSubject?.key ?? null}
            onChange={(val) => {
              if (!val) return;
              setSubjectKey(val);
              const found = subjects.find((s) => s.key === val);
              setSelectedUnits(found ? found.units.slice(0, 2).map((u) => u.id) : []);
              setExam(null);
            }}
            options={subjects.map((s) => ({
              value: s.key,
              label: `${s.subjectName} (${s.units.length} ünite)`,
            }))}
          />

          <TextInput
            label="Sınav Başlığı (Üst Bilgi)"
            value={schoolHeader}
            onChange={setSchoolHeader}
          />

          {activeSubject && (
            <VStack gap={1.5}>
              <Text type="label" weight="semibold">
                Dahil Edilecek Üniteler (en fazla 4)
              </Text>
              <div className="bz-theme-pills">
                {activeSubject.units.map((u) => {
                  const active = selectedUnits.includes(u.id);
                  return (
                    <button
                      key={u.id}
                      type="button"
                      className="bz-theme-pill"
                      aria-pressed={active}
                      onClick={() => toggleUnit(u.id)}
                    >
                      Ü{u.unitNumber}: {u.title}
                    </button>
                  );
                })}
              </div>
            </VStack>
          )}

          <Switch
            label="Çıktıda Cevap Anahtarını Dahil Et (Ayrı sayfada)"
            value={includeAnswers}
            onChange={setIncludeAnswers}
          />

          {err && <Banner status="error" title="Hata" description={err} />}

          <HStack gap={2} wrap="wrap">
            <Button
              label={exam ? "Soruları Yeniden Karıştır" : "A4 Yazılı Kâğıdı Oluştur"}
              variant="primary"
              isLoading={loading}
              isDisabled={!activeSubject || selectedUnits.length === 0}
              icon={<IconRefresh size={15} />}
              onClick={buildPaper}
            />
            {exam && (
              <Button
                label="Yazdır / PDF Kaydet"
                variant="secondary"
                icon={<IconPrinter size={15} />}
                onClick={() => window.print()}
              />
            )}
          </HStack>
        </VStack>
      </Card>

      {exam && (
        <Card padding={6} elevation="none">
          <VStack gap={4}>
            <VStack gap={1} style={{ borderBottom: "2px solid var(--color-border-emphasized)", paddingBottom: "12px" }}>
              <Heading level={2}>{exam.title}</Heading>
              <Text weight="semibold">
                Ders: {exam.subjectName} · Süre: 40 Dakika · Toplam: 100 Puan
              </Text>
              <Text type="supporting" color="secondary">
                Kapsam: {exam.unitLabels.join(" · ")}
              </Text>
              <Text type="supporting" color="secondary">
                Adı Soyadı: ............................................   Sınıf/No: ..................   Aldığı Puan: ........
              </Text>
            </VStack>

            {exam.trueFalse.length > 0 && (
              <VStack gap={2}>
                <Heading level={3}>Bölüm A — Doğru / Yanlış (5 × 4 = 20 Puan)</Heading>
                {exam.trueFalse.map((t, i) => (
                  <Text key={i} as="p" style={{ margin: 0 }}>
                    (   ) {i + 1}. {t.statement}
                  </Text>
                ))}
              </VStack>
            )}

            <Divider />

            {exam.fillBlanks.length > 0 && (
              <VStack gap={2}>
                <Heading level={3}>Bölüm B — Boşluk Doldurma (5 × 6 = 30 Puan)</Heading>
                {exam.fillBlanks.map((f, i) => (
                  <Text key={i} as="p" style={{ margin: 0 }}>
                    {i + 1}. {f.prompt}
                  </Text>
                ))}
              </VStack>
            )}

            <Divider />

            {exam.mcq.length > 0 && (
              <VStack gap={3}>
                <Heading level={3}>Bölüm C — Çoktan Seçmeli Sorular (10 × 5 = 50 Puan)</Heading>
                {exam.mcq.map((q, i) => (
                  <VStack key={i} gap={0.5} style={{ breakInside: "avoid" }}>
                    <Text weight="medium" as="p" style={{ margin: 0 }}>
                      {i + 1}. {q.question}
                    </Text>
                    <Text type="supporting" color="secondary" as="p" style={{ margin: 0 }}>
                      {q.options.map((opt, oi) => `${letters[oi]}) ${opt}`).join("   ·   ")}
                    </Text>
                  </VStack>
                ))}
              </VStack>
            )}

            {includeAnswers && (
              <>
                <Divider />
                <VStack gap={2} style={{ breakBefore: "page" }}>
                  <Heading level={3}>Cevap Anahtarı — {exam.subjectName}</Heading>
                  <Text type="supporting">
                    <strong>Bölüm A (D/Y):</strong>{" "}
                    {exam.trueFalse
                      .map((t, i) => `${i + 1}-${t.isTrue ? "D" : "Y"}`)
                      .join(" · ")}
                  </Text>
                  <Text type="supporting">
                    <strong>Bölüm B (Boşluk):</strong>{" "}
                    {exam.fillBlanks.map((f, i) => `${i + 1}-${f.answer}`).join(" · ")}
                  </Text>
                  <Text type="supporting">
                    <strong>Bölüm C (Test):</strong>{" "}
                    {exam.mcq
                      .map((q, i) => `${i + 1}-${letters[q.correctIndex]}`)
                      .join(" · ")}
                  </Text>
                </VStack>
              </>
            )}
          </VStack>
        </Card>
      )}
    </VStack>
  );
}
