import { useEffect, useMemo, useState } from "react";
import { Badge } from "@astryxdesign/core/Badge";
import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { Selector } from "@astryxdesign/core/Selector";
import { Text } from "@astryxdesign/core/Text";
import { TextInput } from "@astryxdesign/core/TextInput";
import { VStack } from "@astryxdesign/core/VStack";
import {
  MTAL_FIELDS,
  type FieldSlug,
  type GlossaryEntry,
} from "../types/curriculum";
import { loadGlossary } from "../lib/data";
import {
  filterGlossaryEntries,
  getAvailableGlossaryLetters,
} from "../lib/glossary";
import { IconArrowRight, IconSearch } from "./Icons";

interface GlossaryViewProps {
  defaultField: FieldSlug;
  onOpenUnit: (unitId: string) => void;
}

const PAGE_SIZE = 60;

export function GlossaryView({ defaultField, onOpenUnit }: GlossaryViewProps) {
  const [entries, setEntries] = useState<GlossaryEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [fieldFilter, setFieldFilter] = useState<string>(defaultField);
  const [gradeFilter, setGradeFilter] = useState<string>("all");
  const [letter, setLetter] = useState<string>("ALL");
  const [limit, setLimit] = useState(PAGE_SIZE);

  useEffect(() => {
    let active = true;
    loadGlossary()
      .then((list) => {
        if (!active) return;
        setEntries(list);
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : "Sözlük yüklenemedi.");
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const fieldFiltered = useMemo(
    () =>
      filterGlossaryEntries(entries, {
        fieldSlug: fieldFilter,
        grade: gradeFilter === "all" ? "all" : Number(gradeFilter),
        includeCommon: true,
      }),
    [entries, fieldFilter, gradeFilter]
  );

  const letters = useMemo(
    () => getAvailableGlossaryLetters(fieldFiltered),
    [fieldFiltered]
  );

  const filtered = useMemo(
    () =>
      filterGlossaryEntries(fieldFiltered, {
        query,
        letter,
      }),
    [fieldFiltered, query, letter]
  );

  const visible = filtered.slice(0, limit);

  return (
    <main
      id="main-content"
      className="bz-container bz-panel-enter"
      style={{ paddingBlock: "28px 56px" }}
    >
      <VStack gap={4}>
        <VStack gap={1}>
          <Heading level={1}>Terim Sözlüğü</Heading>
          <Text color="secondary" hasTabularNumbers>
            {entries.length.toLocaleString("tr-TR")} mesleki kavram — Türkçe karakter
            duyarlı (İ/i, I/ı) anlık arama.
          </Text>
        </VStack>

        <Card padding={4}>
          <VStack gap={3}>
            <TextInput
              label="Kavram veya tanım ara"
              value={query}
              onChange={(v) => {
                setQuery(v);
                setLimit(PAGE_SIZE);
              }}
              placeholder="Örn. Ohm kanunu, triyaj, yevmiye, KDV, sterilizasyon..."
              startIcon={<IconSearch size={16} />}
              hasClear
            />

            <div className="bz-two-col">
              <Selector
                label="Bölüm filtresi"
                size="sm"
                value={fieldFilter}
                onChange={(val) => {
                  setFieldFilter(val ?? "all");
                  setLetter("ALL");
                  setLimit(PAGE_SIZE);
                }}
                options={[
                  { value: "all", label: "Tüm Bölümler" },
                  ...MTAL_FIELDS.filter((f) => f.slug !== "bilisim").map((f) => ({
                    value: f.slug,
                    label: f.name,
                  })),
                ]}
              />

              <Selector
                label="Sınıf filtresi"
                size="sm"
                value={gradeFilter}
                onChange={(val) => {
                  setGradeFilter(val ?? "all");
                  setLimit(PAGE_SIZE);
                }}
                options={[
                  { value: "all", label: "Tüm Sınıflar (9–12)" },
                  { value: "9", label: "9. Sınıf" },
                  { value: "10", label: "10. Sınıf" },
                  { value: "11", label: "11. Sınıf" },
                  { value: "12", label: "12. Sınıf" },
                ]}
              />
            </div>

            {letters.length > 0 && (
              <HStack gap={1} wrap="wrap">
                <Button
                  label="Tümü"
                  size="sm"
                  variant={letter === "ALL" ? "primary" : "ghost"}
                  onClick={() => {
                    setLetter("ALL");
                    setLimit(PAGE_SIZE);
                  }}
                />
                {letters.map((l) => (
                  <Button
                    key={l}
                    label={l}
                    size="sm"
                    variant={letter === l ? "primary" : "ghost"}
                    onClick={() => {
                      setLetter(l);
                      setLimit(PAGE_SIZE);
                    }}
                  />
                ))}
              </HStack>
            )}
          </VStack>
        </Card>

        {loading && (
          <Card padding={4}>
            <Text color="secondary">Terim sözlüğü yükleniyor...</Text>
          </Card>
        )}

        {error && <Banner status="error" title="Hata" description={error} />}

        {!loading && !error && (
          <VStack gap={2}>
            <Text type="supporting" color="secondary" hasTabularNumbers>
              {filtered.length.toLocaleString("tr-TR")} sonuç bulundu (gösterilen:{" "}
              {visible.length})
            </Text>

            {visible.length === 0 ? (
              <Card padding={4}>
                <Text color="secondary">
                  Aramanla eşleşen terim bulunamadı. Filtreleri genişletmeyi dene.
                </Text>
              </Card>
            ) : (
              <Card padding={0}>
                <VStack gap={0} className="bz-ledger" style={{ borderTop: 0 }}>
                  {visible.map((entry, idx) => (
                    <div
                      key={`${entry.unitId}-${entry.term}-${idx}`}
                      className="bz-ledger-row"
                      style={{ paddingInline: "18px", alignItems: "flex-start" }}
                    >
                      <VStack gap={1} style={{ flex: 1 }}>
                        <HStack gap={2} vAlign="center" wrap="wrap">
                          <Text weight="semibold">{entry.term}</Text>
                          <Badge
                            label={`${entry.grade}. Sınıf · ${entry.subject}`}
                            variant="neutral"
                          />
                        </HStack>
                        <Text
                          type="supporting"
                          color="secondary"
                          as="p"
                          style={{ margin: 0, lineHeight: 1.6 }}
                        >
                          {entry.definition}
                        </Text>
                      </VStack>

                      <Button
                        label="Üniteye Git"
                        size="sm"
                        variant="ghost"
                        icon={<IconArrowRight size={14} />}
                        onClick={() => onOpenUnit(entry.unitId)}
                      />
                    </div>
                  ))}
                </VStack>
              </Card>
            )}

            {visible.length < filtered.length && (
              <HStack hAlign="center" paddingBlock={2}>
                <Button
                  label={`Daha Fazla Göster (+${Math.min(PAGE_SIZE, filtered.length - visible.length)})`}
                  variant="secondary"
                  onClick={() => setLimit((l) => l + PAGE_SIZE)}
                />
              </HStack>
            )}
          </VStack>
        )}
      </VStack>
    </main>
  );
}
