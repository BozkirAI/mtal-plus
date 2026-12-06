import { useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@astryxdesign/core/Button";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { Text } from "@astryxdesign/core/Text";
import { TextInput } from "@astryxdesign/core/TextInput";
import { VStack } from "@astryxdesign/core/VStack";
import type { CurriculumIndex } from "../types/curriculum";
import { normalizeTurkish } from "../lib/data";
import { IconArrowRight, IconSearch } from "./Icons";

interface CommandSearchModalProps {
  isOpen: boolean;
  index: CurriculumIndex | null;
  onClose: () => void;
  onSelectUnit: (unitId: string) => void;
}

export function CommandSearchModal({
  isOpen,
  index,
  onClose,
  onSelectUnit,
}: CommandSearchModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [query, setQuery] = useState("");

  useEffect(() => {
    const el = dialogRef.current;
    if (!el) return;
    if (isOpen && !el.open) {
      el.showModal();
    } else if (!isOpen && el.open) {
      el.close();
    }
  }, [isOpen]);

  const results = useMemo(() => {
    if (!index) return [];
    const q = normalizeTurkish(query);
    if (!q) return index.units.slice(0, 12);
    return index.units
      .filter((u) => u.searchText.includes(q))
      .slice(0, 20);
  }, [index, query]);

  return (
    <dialog
      ref={dialogRef}
      className="bz-dialog"
      aria-labelledby="search-dialog-title"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        const el = dialogRef.current;
        if (!el) return;
        const r = el.getBoundingClientRect();
        const outside =
          e.clientX < r.left ||
          e.clientX > r.right ||
          e.clientY < r.top ||
          e.clientY > r.bottom;
        if (outside) onClose();
      }}
    >
      <VStack gap={3} padding={4}>
        <HStack hAlign="between" vAlign="center">
          <Heading level={1} id="search-dialog-title" style={{ fontSize: "1.1rem" }}>
            Ders ve Ünite Ara
          </Heading>
          <Button label="Kapat" size="sm" variant="ghost" onClick={onClose} />
        </HStack>

        <TextInput
          label="Ders veya ünite adı"
          isLabelHidden
          value={query}
          onChange={setQuery}
          placeholder="Örn. Ohm, ilk yardım, yevmiye, PLC, mesleki gelişim..."
          startIcon={<IconSearch size={16} />}
          hasAutoFocus={isOpen}
          hasClear
        />

        <VStack
          gap={0}
          className="bz-ledger"
          style={{ maxHeight: "52dvh", overflowY: "auto" }}
        >
          {results.length === 0 ? (
            <Text
              type="supporting"
              color="secondary"
              style={{ padding: "16px 4px" }}
            >
              Eşleşen ders veya ünite bulunamadı.
            </Text>
          ) : (
            results.map((u) => (
              <button
                key={u.id}
                type="button"
                className="bz-ledger-row-btn"
                onClick={() => {
                  onSelectUnit(u.id);
                  onClose();
                  setQuery("");
                }}
              >
                <VStack gap={0.5}>
                  <Text weight="medium">
                    Ünite {u.unitNumber}: {u.title}
                  </Text>
                  <Text type="supporting" color="secondary">
                    {u.grade}. Sınıf · {u.fieldName} · {u.subjectName}
                  </Text>
                </VStack>
                <IconArrowRight size={15} />
              </button>
            ))
          )}
        </VStack>
      </VStack>
    </dialog>
  );
}
