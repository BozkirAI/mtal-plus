import { useRef, useState } from "react";
import { Badge } from "@astryxdesign/core/Badge";
import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { Divider } from "@astryxdesign/core/Divider";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { Text } from "@astryxdesign/core/Text";
import { TextInput } from "@astryxdesign/core/TextInput";
import { VStack } from "@astryxdesign/core/VStack";
import { IconDownload, IconTrash, IconUpload } from "./Icons";

export interface CustomFlashcard {
  id: string;
  front: string;
  back: string;
  tag?: string;
  createdAt: number;
}

const CUSTOM_DECK_STORAGE_KEY = "bozkiredu-custom-deck-v1";

function loadCustomDeck(): CustomFlashcard[] {
  try {
    const raw = localStorage.getItem(CUSTOM_DECK_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter(
          (c): c is CustomFlashcard =>
            Boolean(c && typeof c.front === "string" && typeof c.back === "string")
        )
      : [];
  } catch {
    return [];
  }
}

function saveCustomDeck(cards: CustomFlashcard[]): void {
  try {
    localStorage.setItem(CUSTOM_DECK_STORAGE_KEY, JSON.stringify(cards));
  } catch {
    // ignore storage errors
  }
}

export function CustomDeckPanel() {
  const [cards, setCards] = useState<CustomFlashcard[]>(() => loadCustomDeck());
  const [front, setFront] = useState("");
  const [back, setBack] = useState("");
  const [tag, setTag] = useState("");
  const [studyMode, setStudyMode] = useState(false);
  const [cursor, setCursor] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [status, setStatus] = useState<{ type: "success" | "error" | "info"; text: string } | null>(
    null
  );
  const fileRef = useRef<HTMLInputElement>(null);

  const addCard = (e: React.FormEvent) => {
    e.preventDefault();
    const f = front.trim();
    const b = back.trim();
    if (!f || !b) return;
    const next: CustomFlashcard[] = [
      {
        id: `cc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        front: f,
        back: b,
        tag: tag.trim() || undefined,
        createdAt: Date.now(),
      },
      ...cards,
    ];
    setCards(next);
    saveCustomDeck(next);
    setFront("");
    setBack("");
    setTag("");
    setStatus({ type: "success", text: "Yeni kart kişisel destene eklendi." });
  };

  const removeCard = (id: string) => {
    const next = cards.filter((c) => c.id !== id);
    setCards(next);
    saveCustomDeck(next);
    if (cursor >= next.length) setCursor(0);
  };

  const exportDeck = () => {
    const payload = {
      schema: "bozkiredu-custom-deck-v1",
      exportedAt: new Date().toISOString(),
      cards,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: "application/json;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `bozkiredu-kart-destem-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    setStatus({ type: "success", text: "Kart desten paylaşılabilir .json olarak indirildi." });
  };

  const importDeck = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text()) as { cards?: unknown };
      const list = Array.isArray(parsed) ? parsed : parsed.cards;
      if (!Array.isArray(list)) {
        throw new Error("Geçerli bir Bozkıredu kart destesi (.json) değil.");
      }
      const valid = list
        .filter(
          (c): c is { front: string; back: string; tag?: string } =>
            Boolean(c && typeof c.front === "string" && typeof c.back === "string")
        )
        .map((c, idx) => ({
          id: `imp-${Date.now()}-${idx}`,
          front: c.front.trim(),
          back: c.back.trim(),
          tag: typeof c.tag === "string" && c.tag.trim() ? c.tag.trim() : undefined,
          createdAt: Date.now(),
        }));
      const merged = [...valid, ...cards];
      setCards(merged);
      saveCustomDeck(merged);
      setStatus({ type: "success", text: `${valid.length} kart destene içe aktarıldı.` });
    } catch (err) {
      setStatus({
        type: "error",
        text: err instanceof Error ? err.message : "Deste dosyası okunamadı.",
      });
    } finally {
      e.target.value = "";
    }
  };

  const activeCard = cards.length > 0 ? cards[cursor % cards.length] : null;

  return (
    <VStack gap={4}>
      <Card padding={5} elevation="none">
        <form onSubmit={addCard}>
          <VStack gap={3}>
            <HStack hAlign="between" vAlign="center" wrap="wrap" gap={2}>
              <VStack gap={0.5}>
                <Heading level={2}>Kişisel Kart Destem (Sınav Notları)</Heading>
                <Text type="supporting" color="secondary">
                  Hocanın &quot;sınavda çıkar&quot; dediği notları kendi kartların olarak ekle ve
                  .json dosyasıyla arkadaşlarınla paylaş.
                </Text>
              </VStack>
              <Badge label={`${cards.length} kart`} variant="neutral" />
            </HStack>

            <div className="bz-two-col">
              <TextInput
                label="Ön Yüz (Soru / Kavram)"
                value={front}
                onChange={setFront}
                placeholder="Örn. Ohm Kanunu formülü nedir?"
              />
              <TextInput
                label="Arka Yüz (Cevap / Açıklama)"
                value={back}
                onChange={setBack}
                placeholder="Örn. V = I · R (Gerilim = Akım × Direnç)"
              />
            </div>

            <HStack gap={2} vAlign="end" wrap="wrap">
              <div style={{ flex: "1 1 220px" }}>
                <TextInput
                  label="Ders / Etiket (isteğe bağlı)"
                  value={tag}
                  onChange={setTag}
                  placeholder="Örn. 10. Sınıf Yazılı"
                />
              </div>
              <Button
                type="submit"
                label="Karta Ekle"
                variant="primary"
                isDisabled={!front.trim() || !back.trim()}
              />
            </HStack>

            <Divider />

            <HStack hAlign="between" vAlign="center" wrap="wrap" gap={2}>
              <HStack gap={2} wrap="wrap">
                {cards.length > 0 && (
                  <Button
                    label={studyMode ? "Kart Listesine Dön" : "3D Kartlarla Çalış"}
                    size="sm"
                    variant="primary"
                    onClick={() => {
                      setStudyMode((s) => !s);
                      setFlipped(false);
                    }}
                  />
                )}
                <Button
                  label="Deste .json İndir"
                  size="sm"
                  variant="secondary"
                  isDisabled={cards.length === 0}
                  icon={<IconDownload size={14} />}
                  onClick={exportDeck}
                />
                <input
                  ref={fileRef}
                  type="file"
                  accept="application/json,.json"
                  onChange={importDeck}
                  style={{ display: "none" }}
                />
                <Button
                  label="Deste .json Yükle"
                  size="sm"
                  variant="secondary"
                  icon={<IconUpload size={14} />}
                  onClick={() => fileRef.current?.click()}
                />
              </HStack>
            </HStack>

            {status && <Banner status={status.type} title={status.text} />}
          </VStack>
        </form>
      </Card>

      {studyMode && activeCard && (
        <VStack gap={3}>
          <HStack hAlign="between" vAlign="center">
            <Text type="supporting" color="secondary" hasTabularNumbers>
              Kart {(cursor % cards.length) + 1} / {cards.length}
            </Text>
          </HStack>
          <button
            type="button"
            className="bz-flashcard-stage"
            onClick={() => setFlipped((f) => !f)}
            aria-pressed={flipped}
            aria-label={flipped ? "Soruyu göster" : "Cevabı çevir"}
          >
            <div className="bz-flashcard-inner" data-flipped={String(flipped)}>
              <div className="bz-flashcard-face bz-flashcard-front">
                <HStack gap={1.5}>
                  <Badge label="Soru" variant="neutral" />
                  {activeCard.tag && <Badge label={activeCard.tag} variant="neutral" />}
                </HStack>
                <Text size="lg" weight="semibold" style={{ maxWidth: "56ch" }}>
                  {activeCard.front}
                </Text>
                <Text type="supporting" color="secondary">
                  Cevabı görmek için tıkla
                </Text>
              </div>
              <div className="bz-flashcard-face bz-flashcard-back">
                <Badge label="Cevap" variant="success" />
                <Text size="lg" style={{ maxWidth: "56ch" }}>
                  {activeCard.back}
                </Text>
              </div>
            </div>
          </button>
          <HStack hAlign="between">
            <Button
              label="Önceki"
              size="sm"
              variant="secondary"
              onClick={() => {
                setFlipped(false);
                setCursor((c) => (c - 1 + cards.length) % cards.length);
              }}
            />
            <Button
              label="Sonraki Kart"
              size="sm"
              variant="primary"
              onClick={() => {
                setFlipped(false);
                setCursor((c) => (c + 1) % cards.length);
              }}
            />
          </HStack>
        </VStack>
      )}

      {!studyMode && cards.length > 0 && (
        <div className="bz-ledger">
          {cards.map((c) => (
            <div key={c.id} className="bz-ledger-row">
              <VStack gap={0.5}>
                <HStack gap={2} vAlign="center" wrap="wrap">
                  <Text weight="semibold">{c.front}</Text>
                  {c.tag && <Badge label={c.tag} variant="neutral" />}
                </HStack>
                <Text type="supporting" color="secondary">
                  {c.back}
                </Text>
              </VStack>
              <Button
                label="Sil"
                size="sm"
                variant="ghost"
                icon={<IconTrash size={14} />}
                onClick={() => removeCard(c.id)}
              />
            </div>
          ))}
        </div>
      )}
    </VStack>
  );
}
