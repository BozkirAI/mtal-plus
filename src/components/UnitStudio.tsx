import { useEffect, useRef, useState } from "react";
import { Badge } from "@astryxdesign/core/Badge";
import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { Divider } from "@astryxdesign/core/Divider";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { SegmentedControl, SegmentedControlItem } from "@astryxdesign/core/SegmentedControl";
import { Tab, TabList } from "@astryxdesign/core/TabList";
import { Text } from "@astryxdesign/core/Text";
import { TextArea } from "@astryxdesign/core/TextArea";
import { VStack } from "@astryxdesign/core/VStack";
import type {
  FlatUnitRef,
  ManifestUnitMeta,
  NormalizedUnit,
  ReadingScale,
  UnitProgress,
} from "../types/curriculum";
import { loadUnitById } from "../lib/data";
import { QrCodeSvg } from "./QrCodeSvg";
import {
  CaseStudiesPanel,
  FillBlanksPanel,
  FlashcardsPanel,
  MatchingPanel,
  OrderingPanel,
  QuizPanel,
  TrueFalsePanel,
} from "./UnitActivities";
import {
  IconArrowLeft,
  IconArrowRight,
  IconBookmark,
  IconCheck,
  IconPrinter,
} from "./Icons";

type StudioTab =
  | "konu"
  | "kartlar"
  | "dy"
  | "bosluk"
  | "eslestirme"
  | "siralama"
  | "vaka"
  | "test";

interface UnitStudioProps {
  unitRef: FlatUnitRef;
  siblingUnits?: ManifestUnitMeta[];
  unitsProgress?: Record<string, UnitProgress>;
  progress?: UnitProgress;
  readingScale: ReadingScale;
  onBack: () => void;
  onOpenUnit: (unitId: string) => void;
  onChangeReadingScale: (scale: ReadingScale) => void;
  onToggleUnderstood: (unitId: string, cardIndex: number) => void;
  onToggleBookmark: (unitId: string, cardIndex: number) => void;
  onSaveNote: (unitId: string, cardIndex: number, note: string) => void;
  onRecordFlashcard: (unitId: string, cardIndex: number, knewIt: boolean) => void;
  onRecordActivity: (
    unitId: string,
    kind: "matching" | "trueFalse" | "fillBlank" | "ordering" | "caseStudy",
    score: number
  ) => void;
  onRecordQuiz: (unitId: string, scorePercent: number, wrongIndices: number[]) => void;
}

export function UnitStudio({
  unitRef,
  siblingUnits = [],
  unitsProgress = {},
  progress,
  readingScale,
  onBack,
  onOpenUnit,
  onChangeReadingScale,
  onToggleUnderstood,
  onToggleBookmark,
  onSaveNote,
  onRecordFlashcard,
  onRecordActivity,
  onRecordQuiz,
}: UnitStudioProps) {
  const [unit, setUnit] = useState<NormalizedUnit | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<StudioTab>("konu");
  const [openNoteCard, setOpenNoteCard] = useState<number | null>(null);
  const [boardMode, setBoardMode] = useState(false);
  const [qrOpen, setQrOpen] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const qrDialogRef = useRef<HTMLDialogElement>(null);

  const shareUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/?unite=${encodeURIComponent(unitRef.id)}`
      : `https://plus.bozkiredu.org/?unite=${encodeURIComponent(unitRef.id)}`;

  useEffect(() => {
    const el = qrDialogRef.current;
    if (!el) return;
    if (qrOpen && !el.open) {
      el.showModal();
    } else if (!qrOpen && el.open) {
      el.close();
    }
  }, [qrOpen]);

  useEffect(() => {
    if (!boardMode) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setBoardMode(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [boardMode]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    setTab("konu");
    setOpenNoteCard(null);

    loadUnitById(unitRef.id)
      .then((loaded) => {
        if (!active) return;
        setUnit(loaded);
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : "Ünite yüklenemedi.");
        setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [unitRef]);

  return (
    <main
      id="main-content"
      className="bz-container-narrow bz-panel-enter"
      data-reading-scale={readingScale}
      data-board-mode={boardMode ? "true" : undefined}
      style={{ paddingBlock: "24px 64px" }}
    >
      <VStack gap={4}>
        {/* Breadcrumb + controls */}
        <HStack hAlign="between" vAlign="center" wrap="wrap" gap={2} className="bz-no-print">
          <Button
            label={boardMode ? "Normal Görünüm" : "Derslere Dön"}
            size="sm"
            variant="ghost"
            icon={<IconArrowLeft size={15} />}
            onClick={() => (boardMode ? setBoardMode(false) : onBack())}
          />

          <HStack gap={2} vAlign="center" wrap="wrap">
            <SegmentedControl
              label="Yazı boyutu"
              size="sm"
              value={readingScale}
              onChange={(v) => onChangeReadingScale(v as ReadingScale)}
            >
              <SegmentedControlItem value="sm" label="Küçük" />
              <SegmentedControlItem value="md" label="Orta" />
              <SegmentedControlItem value="lg" label="Büyük" />
            </SegmentedControl>

            <Button
              label={boardMode ? "Tahtadan Çık" : "Tahta Modu"}
              size="sm"
              variant={boardMode ? "primary" : "secondary"}
              onClick={() => setBoardMode((b) => !b)}
              tooltip="Akıllı tahta ve projeksiyon için büyük sunum modu (Esc ile çık)"
            />

            <Button
              label="QR Paylaş"
              size="sm"
              variant="secondary"
              onClick={() => {
                setCopiedLink(false);
                setQrOpen(true);
              }}
              tooltip="Sınıfta öğrencilerin taratması için ünite QR kodu"
            />

            <Button
              label="Yazdır"
              size="sm"
              variant="secondary"
              icon={<IconPrinter size={15} />}
              onClick={() => window.print()}
            />
          </HStack>
        </HStack>

        {/* Offline QR Code classroom share modal */}
        <dialog
          ref={qrDialogRef}
          className="bz-dialog bz-no-print"
          aria-labelledby="qr-dialog-title"
          onCancel={(e) => {
            e.preventDefault();
            setQrOpen(false);
          }}
          onClick={(e) => {
            const el = qrDialogRef.current;
            if (!el) return;
            const r = el.getBoundingClientRect();
            if (
              e.clientX < r.left ||
              e.clientX > r.right ||
              e.clientY < r.top ||
              e.clientY > r.bottom
            ) {
              setQrOpen(false);
            }
          }}
        >
          <VStack gap={3} padding={5} hAlign="center" style={{ textAlign: "center" }}>
            <HStack hAlign="between" vAlign="center" style={{ width: "100%" }}>
              <Heading level={2} id="qr-dialog-title" style={{ fontSize: "1.1rem" }}>
                Ünite QR Bağlantısı
              </Heading>
              <Button label="Kapat" size="sm" variant="ghost" onClick={() => setQrOpen(false)} />
            </HStack>

            <QrCodeSvg value={shareUrl} size={210} label={`Ünite ${unitRef.unitNumber} QR kodu`} />

            <Text weight="semibold">
              {unitRef.subjectName} — Ünite {unitRef.unitNumber}: {unitRef.title}
            </Text>
            <Text type="supporting" color="secondary">
              Akıllı tahtadan okutan öğrenciler doğrudan bu ünitenin konu ve testlerine açılır.
            </Text>
            <Text type="code" color="secondary" style={{ wordBreak: "break-all" }}>
              {shareUrl}
            </Text>
            <Button
              label={copiedLink ? "Bağlantı Kopyalandı ✓" : "Bağlantıyı Kopyala"}
              variant="primary"
              size="sm"
              onClick={() => {
                void navigator.clipboard?.writeText(shareUrl);
                setCopiedLink(true);
              }}
            />
          </VStack>
        </dialog>

        {/* Unit Header */}
        <VStack gap={1.5}>
          <Text type="supporting" color="secondary">
            {unitRef.grade}. Sınıf · {unitRef.fieldName} · {unitRef.subjectName}
          </Text>
          <Heading level={1}>
            Ünite {unitRef.unitNumber}: {unitRef.title}
          </Heading>
          {unit?.sourceBook && (
            <Text type="supporting" color="secondary">
              Referans Öğretim Programı: {unit.sourceBook.title}
              {unit.sourceBook.editionYear ? ` (${unit.sourceBook.editionYear})` : ""}
              {unit.sourceBook.pages ? ` · s. ${unit.sourceBook.pages}` : ""} · ~
              {unit.estimatedMinutes} dk
            </Text>
          )}
        </VStack>

        {/* Direct 1-click sibling unit switcher strip */}
        {siblingUnits.length > 1 && (
          <nav
            aria-label="Bu dersin üniteleri"
            className="bz-theme-pills bz-no-print"
          >
            {siblingUnits.map((su) => {
              const isCurrent = su.id === unitRef.id;
              const p = unitsProgress[su.id];
              const studied =
                (p?.understoodCards.length ?? 0) > 0 ||
                (p?.masteredFlashcards.length ?? 0) > 0 ||
                p?.quizBestScore !== undefined;
              return (
                <button
                  key={su.id}
                  type="button"
                  className="bz-theme-pill"
                  aria-pressed={isCurrent}
                  onClick={() => {
                    if (!isCurrent) onOpenUnit(su.id);
                  }}
                  title={`Ünite ${su.unitNumber}: ${su.title}`}
                  style={{ padding: "4px 10px", fontSize: "0.8rem" }}
                >
                  <span style={{ fontFamily: '"JetBrains Mono", monospace' }}>
                    Ü{su.unitNumber}
                  </span>
                  {studied && <IconCheck size={12} />}
                </button>
              );
            })}
          </nav>
        )}

        {loading && (
          <Card padding={5}>
            <Text color="secondary">Ünite içeriği yükleniyor...</Text>
          </Card>
        )}

        {error && (
          <Banner
            status="error"
            title="Ünite yüklenemedi"
            description={error}
          />
        )}

        {!loading && unit && (
          <>
            <div className="bz-no-print">
              <TabList
                value={tab}
                onChange={(v) => setTab(v as StudioTab)}
                hasDivider
                size="sm"
              >
                <Tab
                  value="konu"
                  label={`Konu (${unit.summaryCards.length})`}
                />
                <Tab
                  value="kartlar"
                  label={`Kartlar (${unit.flashcards.length})`}
                />
                <Tab
                  value="dy"
                  label={`D/Y (${unit.trueFalse.length})`}
                />
                <Tab
                  value="bosluk"
                  label={`Boşluk (${unit.fillBlanks.length})`}
                />
                <Tab
                  value="eslestirme"
                  label={`Eşleştirme (${unit.matchingPairs.length})`}
                />
                <Tab
                  value="siralama"
                  label={`Sıralama (${unit.ordering.length})`}
                />
                <Tab
                  value="vaka"
                  label={`Vaka (${unit.caseStudies.length})`}
                />
                <Tab
                  value="test"
                  label={`Test (${unit.quickCheck.length})`}
                />
              </TabList>
            </div>

            <div key={`${unit.id}-${tab}`} className="bz-tab-enter">
              {tab === "konu" && (
              <VStack gap={4}>
                {unit.summaryCards.map((card) => {
                  const understood = Boolean(
                    progress?.understoodCards.includes(card.index)
                  );
                  const bookmarked = Boolean(
                    progress?.bookmarkedCards?.includes(card.index)
                  );
                  const note = progress?.cardNotes?.[card.index] ?? "";
                  const isNoteOpen = openNoteCard === card.index || note.length > 0;
                  const paragraphs = card.detailedExplanation
                    ? card.detailedExplanation
                        .split(/\n{2,}/)
                        .map((p) => p.trim())
                        .filter(Boolean)
                    : [];

                  return (
                    <Card key={card.index} padding={5}>
                      <VStack gap={3}>
                        <HStack hAlign="between" vAlign="start" gap={2} wrap="wrap">
                          <Heading level={2}>
                            {card.index + 1}. {card.heading}
                          </Heading>
                          <HStack gap={1.5} className="bz-no-print">
                            <Button
                              label={understood ? "Anladım" : "Anladım İşaretle"}
                              size="sm"
                              variant={understood ? "primary" : "secondary"}
                              icon={<IconCheck size={14} />}
                              onClick={() => onToggleUnderstood(unit.id, card.index)}
                            />
                            <Button
                              label={bookmarked ? "İşaretli" : "Yer İmi"}
                              size="sm"
                              variant={bookmarked ? "secondary" : "ghost"}
                              icon={<IconBookmark size={14} />}
                              onClick={() => onToggleBookmark(unit.id, card.index)}
                            />
                          </HStack>
                        </HStack>

                        <Text weight="semibold" as="p" style={{ margin: 0, lineHeight: 1.6 }}>
                          {card.coreIdea}
                        </Text>

                        {paragraphs.length > 0 && (
                          <div className="bz-prose">
                            {paragraphs.map((para, pIdx) => (
                              <p key={pIdx}>{para}</p>
                            ))}
                          </div>
                        )}

                        {card.bulletPoints.length > 0 && (
                          <VStack gap={1}>
                            <Text type="label" weight="semibold">
                              Önemli Noktalar
                            </Text>
                            <ul
                              style={{
                                margin: 0,
                                paddingLeft: "20px",
                                lineHeight: 1.65,
                              }}
                            >
                              {card.bulletPoints.map((bp, bIdx) => (
                                <li key={bIdx} style={{ marginBottom: "4px" }}>
                                  {bp}
                                </li>
                              ))}
                            </ul>
                          </VStack>
                        )}

                        {card.textDiagram && (
                          <VStack gap={1}>
                            <Text type="label" weight="semibold">
                              Şema / Tablo
                            </Text>
                            <pre className="bz-code-block">{card.textDiagram}</pre>
                          </VStack>
                        )}

                        {card.codeExample && (
                          <VStack gap={1}>
                            <Text type="label" weight="semibold">
                              Örnek Uygulama / Kod
                            </Text>
                            <pre className="bz-code-block">{card.codeExample}</pre>
                          </VStack>
                        )}

                        {card.realWorldExample && (
                          <Card padding={3} variant="muted">
                            <VStack gap={0.5}>
                              <Text type="label" weight="semibold">
                                Uygulamalı Örnek
                              </Text>
                              <Text as="p" style={{ margin: 0, lineHeight: 1.6 }}>
                                {card.realWorldExample}
                              </Text>
                            </VStack>
                          </Card>
                        )}

                        <div className="bz-two-col">
                          <Card padding={3} variant="muted">
                            <VStack gap={0.5}>
                              <Text type="label" weight="semibold" color="accent">
                                Sınav / Uygulama İpucu
                              </Text>
                              <Text type="supporting" as="p" style={{ margin: 0, lineHeight: 1.55 }}>
                                {card.examTip}
                              </Text>
                            </VStack>
                          </Card>

                          {card.mistakes.length > 0 && (
                            <Card padding={3} variant="muted">
                              <VStack gap={0.5}>
                                <Text type="label" weight="semibold">
                                  Sık Yapılan Hatalar
                                </Text>
                                <ul
                                  style={{
                                    margin: 0,
                                    paddingLeft: "18px",
                                    fontSize: "0.88rem",
                                    lineHeight: 1.55,
                                  }}
                                >
                                  {card.mistakes.map((m, mIdx) => (
                                    <li key={mIdx}>{m}</li>
                                  ))}
                                </ul>
                              </VStack>
                            </Card>
                          )}
                        </div>

                        {/* Personal Note (local only) */}
                        <div className="bz-no-print">
                          {isNoteOpen ? (
                            <TextArea
                              label="Kişisel Notun (yalnızca bu cihazda saklanır)"
                              value={note}
                              rows={2}
                              placeholder="Bu konu hakkında kendi notunu yaz..."
                              onChange={(val) => onSaveNote(unit.id, card.index, val)}
                            />
                          ) : (
                            <Button
                              label="Kişisel Not Ekle"
                              size="sm"
                              variant="ghost"
                              onClick={() => setOpenNoteCard(card.index)}
                            />
                          )}
                        </div>
                      </VStack>
                    </Card>
                  );
                })}

                {/* Unit Glossary Terms */}
                {unit.glossaryTerms.length > 0 && (
                  <Card padding={4}>
                    <VStack gap={3}>
                      <HStack hAlign="between" vAlign="center">
                        <Heading level={2}>Ünite Terim Sözlüğü</Heading>
                        <Badge
                          label={`${unit.glossaryTerms.length} terim`}
                          variant="neutral"
                        />
                      </HStack>
                      <VStack gap={0} className="bz-ledger">
                        {unit.glossaryTerms.map((g, idx) => (
                          <div key={idx} className="bz-ledger-row">
                            <VStack gap={0.5}>
                              <Text weight="semibold">{g.term}</Text>
                              <Text type="supporting" color="secondary">
                                {g.definition}
                                {g.note ? ` — ${g.note}` : ""}
                              </Text>
                            </VStack>
                          </div>
                        ))}
                      </VStack>
                    </VStack>
                  </Card>
                )}
              </VStack>
            )}

            {tab === "kartlar" && (
              <FlashcardsPanel
                key={`${unit.id}-fc`}
                unit={unit}
                progress={progress}
                onRecordFlashcard={(cIdx, knew) =>
                  onRecordFlashcard(unit.id, cIdx, knew)
                }
              />
            )}

            {tab === "dy" && (
              <TrueFalsePanel
                key={`${unit.id}-tf`}
                unit={unit}
                progress={progress}
                onRecordActivity={(k, s) => onRecordActivity(unit.id, k, s)}
              />
            )}

            {tab === "bosluk" && (
              <FillBlanksPanel
                key={`${unit.id}-fb`}
                unit={unit}
                progress={progress}
                onRecordActivity={(k, s) => onRecordActivity(unit.id, k, s)}
              />
            )}

            {tab === "eslestirme" && (
              <MatchingPanel
                key={`${unit.id}-mp`}
                unit={unit}
                progress={progress}
                onRecordActivity={(k, s) => onRecordActivity(unit.id, k, s)}
              />
            )}

            {tab === "siralama" && (
              <OrderingPanel
                key={`${unit.id}-ord`}
                unit={unit}
                onRecordActivity={(k, s) => onRecordActivity(unit.id, k, s)}
              />
            )}

            {tab === "vaka" && (
              <CaseStudiesPanel
                key={`${unit.id}-cs`}
                unit={unit}
                progress={progress}
                onRecordActivity={(k, s) => onRecordActivity(unit.id, k, s)}
              />
            )}

            {tab === "test" && (
              <QuizPanel
                key={`${unit.id}-qz`}
                unit={unit}
                progress={progress}
                onRecordQuiz={(score, wrongs) =>
                  onRecordQuiz(unit.id, score, wrongs)
                }
              />
            )}
            </div>

            <Divider />

            <Text type="supporting" color="secondary" as="p" className="bz-no-print" style={{ margin: 0 }}>
              {unit.field === "saglik-hizmetleri"
                ? "Eğitim Notu: Bu ünitedeki ilk yardım ve klinik bakım bilgileri yalnızca ders tekrarı amaçlıdır; tıbbi tanı veya müdahale yerine geçmez."
                : unit.field === "elektrik-elektronik"
                  ? "Eğitim Notu: Devre ve tesisat uygulamaları yetkili atölye öğretmeni gözetimi ve İSG önlemleri olmadan enerji altında uygulanmamalıdır."
                  : unit.field === "muhasebe-finansman"
                    ? "Eğitim Notu: Vergi, oran ve beyanname örnekleri eğitim amaçlıdır; yürürlükteki güncel mevzuata göre değişiklik gösterebilir."
                    : "Eğitim Notu: İçerikler MEB öğretim programları referans alınarak bağımsız ve ücretsiz hazırlanmıştır."}
            </Text>

            {/* Previous / Next Unit navigation */}
            <HStack hAlign="between" vAlign="center" wrap="wrap" gap={2} className="bz-no-print">
              {unitRef.prevUnitId ? (
                <Button
                  label="Önceki Ünite"
                  variant="secondary"
                  icon={<IconArrowLeft size={15} />}
                  onClick={() => onOpenUnit(unitRef.prevUnitId!)}
                />
              ) : (
                <span />
              )}

              {unitRef.nextUnitId && (
                <Button
                  label="Sonraki Ünite"
                  variant="primary"
                  icon={<IconArrowRight size={15} />}
                  onClick={() => onOpenUnit(unitRef.nextUnitId!)}
                />
              )}
            </HStack>
          </>
        )}
      </VStack>
    </main>
  );
}
