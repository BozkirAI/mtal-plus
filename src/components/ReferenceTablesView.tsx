import { useEffect, useState } from "react";
import { Badge } from "@astryxdesign/core/Badge";
import { Banner } from "@astryxdesign/core/Banner";
import { Card } from "@astryxdesign/core/Card";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { SegmentedControl, SegmentedControlItem } from "@astryxdesign/core/SegmentedControl";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { toPublicUrl } from "../lib/data";

interface RefTable {
  id: string;
  field?: string;
  fieldName?: string;
  title: string;
  category?: string;
  columns: string[];
  rows: string[][];
  notes?: string[];
}

export function ReferenceTablesView() {
  const [tables, setTables] = useState<RefTable[]>([]);
  const [filter, setFilter] = useState<string>("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    Promise.all([
      fetch(toPublicUrl("data/extras/reference-tables.json")).then((r) =>
        r.ok ? r.json() : { tables: [] }
      ),
      fetch(toPublicUrl("data/extras/saglik-hizmetleri.json")).then((r) =>
        r.ok ? r.json() : { tables: [] }
      ),
    ])
      .then(([commonPack, saglikPack]) => {
        if (!active) return;
        const cTables: RefTable[] = Array.isArray(commonPack.tables)
          ? commonPack.tables
          : [];
        const sTables: RefTable[] = Array.isArray(saglikPack.tables)
          ? saglikPack.tables.map((t: RefTable) => ({
              ...t,
              field: t.field ?? "saglik-hizmetleri",
              fieldName: t.fieldName ?? "Sağlık Hizmetleri",
            }))
          : [];
        setTables([...cTables, ...sTables]);
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err instanceof Error ? err.message : "Referans tabloları yüklenemedi."
        );
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const visible =
    filter === "all" ? tables : tables.filter((t) => t.field === filter);

  return (
    <main
      id="main-content"
      className="bz-container bz-panel-enter"
      style={{ paddingBlock: "28px 56px" }}
    >
      <VStack gap={4}>
        <VStack gap={1}>
          <Heading level={1}>Çevrimdışı Cep Referans Tabloları</Heading>
          <Text color="secondary">
            Atölyede, klinikte ve sınav tekrarında hızlıca bakabileceğin özet
            tablolar (direnç renk kodları, İSG işaretleri, normal vital değerler,
            TDHP hesap planı ve daha fazlası).
          </Text>
        </VStack>

        <SegmentedControl
          label="Referans bölümü"
          size="sm"
          value={filter}
          onChange={setFilter}
        >
          <SegmentedControlItem value="all" label={`Tümü (${tables.length})`} />
          <SegmentedControlItem value="elektrik-elektronik" label="Elektrik-Elektronik" />
          <SegmentedControlItem value="saglik-hizmetleri" label="Sağlık" />
          <SegmentedControlItem value="muhasebe-finansman" label="Muhasebe" />
          <SegmentedControlItem value="ortak" label="Ortak / İSG" />
        </SegmentedControl>

        {loading && (
          <Card padding={4}>
            <Text color="secondary">Tablolar yükleniyor...</Text>
          </Card>
        )}

        {error && <Banner status="error" title="Hata" description={error} />}

        {!loading &&
          visible.map((t) => (
            <Card key={t.id} padding={4}>
              <VStack gap={3}>
                <HStack hAlign="between" vAlign="center" wrap="wrap" gap={2}>
                  <Heading level={2}>{t.title}</Heading>
                  <HStack gap={1.5}>
                    {t.category && <Badge label={t.category} variant="neutral" />}
                    {t.fieldName && <Badge label={t.fieldName} variant="info" />}
                  </HStack>
                </HStack>

                <div className="bz-table-wrap">
                  <table className="bz-table">
                    <thead>
                      <tr>
                        {t.columns.map((col, cIdx) => (
                          <th key={cIdx} scope="col">
                            {col}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {t.rows.map((row, rIdx) => (
                        <tr key={rIdx}>
                          {row.map((cell, cellIdx) => (
                            <td key={cellIdx}>{cell}</td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {t.notes && t.notes.length > 0 && (
                  <ul
                    style={{
                      margin: 0,
                      paddingLeft: "18px",
                      fontSize: "0.88rem",
                      color: "var(--color-text-secondary)",
                      lineHeight: 1.55,
                    }}
                  >
                    {t.notes.map((n, nIdx) => (
                      <li key={nIdx}>{n}</li>
                    ))}
                  </ul>
                )}
              </VStack>
            </Card>
          ))}
      </VStack>
    </main>
  );
}
