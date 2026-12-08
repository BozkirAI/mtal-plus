import { useMemo } from "react";
import { Badge } from "@astryxdesign/core/Badge";
import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import type { CurriculumIndex, ProgressStore } from "../types/curriculum";
import { IconArrowRight } from "./Icons";

interface ReviewBoxViewProps {
  index: CurriculumIndex;
  store: ProgressStore;
  onOpenUnit: (unitId: string) => void;
}

export function ReviewBoxView({
  index,
  store,
  onOpenUnit,
}: ReviewBoxViewProps) {
  const now = Date.now();

  const items = useMemo(() => {
    const wrongUnits: Array<{ unitId: string; count: number; title: string; subject: string }> = [];
    const dueCardUnits: Array<{ unitId: string; count: number; title: string; subject: string }> = [];
    const bookmarkedUnits: Array<{ unitId: string; count: number; title: string; subject: string }> = [];

    const weakUnits: Array<{
      unitId: string;
      score: number;
      reason: string;
      title: string;
      subject: string;
    }> = [];

    for (const [unitId, prog] of Object.entries(store.units)) {
      const ref = index.unitsById.get(unitId);
      if (!ref) continue;

      const wrongCount = prog.quizWrongIndices?.length ?? 0;
      const reviews = prog.flashcardReviews ?? {};
      const reviewVals = Object.values(reviews);
      const dueCount = reviewVals.filter((r) => r.nextReviewAt <= now).length;
      const box1Count = reviewVals.filter((r) => r.box <= 1).length;
      const lowQuizPenalty =
        prog.quizBestScore !== undefined && prog.quizBestScore < 70
          ? Math.round((70 - prog.quizBestScore) / 10)
          : 0;

      const priorityScore = wrongCount * 3 + box1Count * 2 + dueCount + lowQuizPenalty;
      if (priorityScore > 0) {
        const parts: string[] = [];
        if (wrongCount > 0) parts.push(`${wrongCount} yanlış soru`);
        if (box1Count > 0) parts.push(`${box1Count} Kutu-1 kartı`);
        else if (dueCount > 0) parts.push(`${dueCount} tekrar kartı`);
        if (prog.quizBestScore !== undefined && prog.quizBestScore < 70) {
          parts.push(`test %${prog.quizBestScore}`);
        }
        weakUnits.push({
          unitId,
          score: priorityScore,
          reason: parts.join(" · "),
          title: `Ünite ${ref.unitNumber}: ${ref.title}`,
          subject: ref.subjectName,
        });
      }

      if (wrongCount > 0) {
        wrongUnits.push({
          unitId,
          count: wrongCount,
          title: `Ünite ${ref.unitNumber}: ${ref.title}`,
          subject: ref.subjectName,
        });
      }

      if (dueCount > 0) {
        dueCardUnits.push({
          unitId,
          count: dueCount,
          title: `Ünite ${ref.unitNumber}: ${ref.title}`,
          subject: ref.subjectName,
        });
      }

      const bmCount = prog.bookmarkedCards?.length ?? 0;
      if (bmCount > 0) {
        bookmarkedUnits.push({
          unitId,
          count: bmCount,
          title: `Ünite ${ref.unitNumber}: ${ref.title}`,
          subject: ref.subjectName,
        });
      }
    }

    weakUnits.sort((a, b) => b.score - a.score);

    return {
      weakUnits: weakUnits.slice(0, 3),
      wrongUnits,
      dueCardUnits,
      bookmarkedUnits,
    };
  }, [index, store.units, now]);

  const totalPending =
    items.wrongUnits.length +
    items.dueCardUnits.length +
    items.bookmarkedUnits.length;

  return (
    <main
      id="main-content"
      className="bz-container-narrow bz-panel-enter"
      style={{ paddingBlock: "28px 56px" }}
    >
      <VStack gap={5}>
        <VStack gap={1}>
          <Heading level={1}>Tekrar Kutusu</Heading>
          <Text color="secondary">
            Testlerde yanlış yaptığın sorular, Leitner tekrar zamanı gelen bilgi
            kartları ve yer imi koyduğun konular burada toplanır.
          </Text>
        </VStack>

        {totalPending === 0 && (
          <Card padding={5}>
            <VStack gap={1.5}>
              <Heading level={2}>Tekrar kutun şu an boş</Heading>
              <Text color="secondary">
                Ünitelerde bilgi kartlarını çalışıp test çözdüğünde tekrar etmen gereken
                maddeler otomatik olarak burada görünecek.
              </Text>
            </VStack>
          </Card>
        )}

        {items.weakUnits.length > 0 && (
          <VStack gap={2}>
            <Heading level={2}>
              Zayıf Nokta Analizi — Sınavdan Önce Tekrar Etmen Gereken Öncelikli Üniteler
            </Heading>
            <Card padding={0} elevation="none">
              <VStack gap={0} className="bz-ledger" style={{ borderTop: 0 }}>
                {items.weakUnits.map((w, idx) => (
                  <div
                    key={w.unitId}
                    className="bz-ledger-row"
                    style={{ paddingInline: "18px" }}
                  >
                    <VStack gap={0.5}>
                      <Text weight="semibold">
                        {idx + 1}. {w.title}
                      </Text>
                      <Text type="supporting" color="secondary">
                        {w.subject} · {w.reason}
                      </Text>
                    </VStack>
                    <Button
                      label="Hemen Tekrar Et"
                      size="sm"
                      variant="primary"
                      icon={<IconArrowRight size={14} />}
                      onClick={() => onOpenUnit(w.unitId)}
                    />
                  </div>
                ))}
              </VStack>
            </Card>
          </VStack>
        )}

        {items.wrongUnits.length > 0 && (
          <VStack gap={2}>
            <Heading level={2}>Yanlış Yapılan Test Soruları</Heading>
            <Card padding={0}>
              <VStack gap={0} className="bz-ledger" style={{ borderTop: 0 }}>
                {items.wrongUnits.map((u) => (
                  <div
                    key={u.unitId}
                    className="bz-ledger-row"
                    style={{ paddingInline: "18px" }}
                  >
                    <VStack gap={0.5}>
                      <Text weight="medium">{u.title}</Text>
                      <Text type="supporting" color="secondary">
                        {u.subject}
                      </Text>
                    </VStack>
                    <HStack gap={2} vAlign="center">
                      <Badge label={`${u.count} yanlış`} variant="warning" />
                      <Button
                        label="Tekrar Çöz"
                        size="sm"
                        variant="secondary"
                        icon={<IconArrowRight size={14} />}
                        onClick={() => onOpenUnit(u.unitId)}
                      />
                    </HStack>
                  </div>
                ))}
              </VStack>
            </Card>
          </VStack>
        )}

        {items.dueCardUnits.length > 0 && (
          <VStack gap={2}>
            <Heading level={2}>Leitner Tekrar Zamanı Gelen Kartlar</Heading>
            <Card padding={0}>
              <VStack gap={0} className="bz-ledger" style={{ borderTop: 0 }}>
                {items.dueCardUnits.map((u) => (
                  <div
                    key={u.unitId}
                    className="bz-ledger-row"
                    style={{ paddingInline: "18px" }}
                  >
                    <VStack gap={0.5}>
                      <Text weight="medium">{u.title}</Text>
                      <Text type="supporting" color="secondary">
                        {u.subject}
                      </Text>
                    </VStack>
                    <HStack gap={2} vAlign="center">
                      <Badge label={`${u.count} kart`} variant="info" />
                      <Button
                        label="Kartları Aç"
                        size="sm"
                        variant="secondary"
                        icon={<IconArrowRight size={14} />}
                        onClick={() => onOpenUnit(u.unitId)}
                      />
                    </HStack>
                  </div>
                ))}
              </VStack>
            </Card>
          </VStack>
        )}

        {items.bookmarkedUnits.length > 0 && (
          <VStack gap={2}>
            <Heading level={2}>Yer İmli Konu Kartları</Heading>
            <Card padding={0}>
              <VStack gap={0} className="bz-ledger" style={{ borderTop: 0 }}>
                {items.bookmarkedUnits.map((u) => (
                  <div
                    key={u.unitId}
                    className="bz-ledger-row"
                    style={{ paddingInline: "18px" }}
                  >
                    <VStack gap={0.5}>
                      <Text weight="medium">{u.title}</Text>
                      <Text type="supporting" color="secondary">
                        {u.subject}
                      </Text>
                    </VStack>
                    <HStack gap={2} vAlign="center">
                      <Badge label={`${u.count} yer imi`} variant="neutral" />
                      <Button
                        label="Aç"
                        size="sm"
                        variant="ghost"
                        icon={<IconArrowRight size={14} />}
                        onClick={() => onOpenUnit(u.unitId)}
                      />
                    </HStack>
                  </div>
                ))}
              </VStack>
            </Card>
          </VStack>
        )}
      </VStack>
    </main>
  );
}
