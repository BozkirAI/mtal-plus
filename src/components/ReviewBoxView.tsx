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

    for (const [unitId, prog] of Object.entries(store.units)) {
      const ref = index.unitsById.get(unitId);
      if (!ref) continue;

      const wrongCount = prog.quizWrongIndices?.length ?? 0;
      if (wrongCount > 0) {
        wrongUnits.push({
          unitId,
          count: wrongCount,
          title: `Ünite ${ref.unitNumber}: ${ref.title}`,
          subject: ref.subjectName,
        });
      }

      const reviews = prog.flashcardReviews ?? {};
      const dueCount = Object.values(reviews).filter(
        (r) => r.nextReviewAt <= now
      ).length;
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

    return { wrongUnits, dueCardUnits, bookmarkedUnits };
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
