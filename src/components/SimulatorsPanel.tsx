import { useMemo, useState } from "react";
import { Badge } from "@astryxdesign/core/Badge";
import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { Divider } from "@astryxdesign/core/Divider";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { SegmentedControl, SegmentedControlItem } from "@astryxdesign/core/SegmentedControl";
import { Selector } from "@astryxdesign/core/Selector";
import { Text } from "@astryxdesign/core/Text";
import { TextInput } from "@astryxdesign/core/TextInput";
import { VStack } from "@astryxdesign/core/VStack";
import type { FieldSlug } from "../types/curriculum";

/* ============================================================================
   1. Elektrik-Elektronik: Lojik Kapı + Seri/Paralel Direnç Çözücü
   ============================================================================ */
type GateType = "AND" | "OR" | "NOT" | "NAND" | "NOR" | "XOR";

function evalGate(gate: GateType, a: 0 | 1, b: 0 | 1): 0 | 1 {
  switch (gate) {
    case "AND":
      return (a & b) as 0 | 1;
    case "OR":
      return (a | b) as 0 | 1;
    case "NOT":
      return a === 1 ? 0 : 1;
    case "NAND":
      return (a & b) === 1 ? 0 : 1;
    case "NOR":
      return (a | b) === 1 ? 0 : 1;
    case "XOR":
      return (a ^ b) as 0 | 1;
  }
}

const GATE_FORMULAS: Record<GateType, string> = {
  AND: "Q = A · B",
  OR: "Q = A + B",
  NOT: "Q = Ā",
  NAND: "Q = (A · B)̄",
  NOR: "Q = (A + B)̄",
  XOR: "Q = A ⊕ B",
};

function ElektrikSimulator() {
  const [gate, setGate] = useState<GateType>("AND");
  const [inA, setInA] = useState<0 | 1>(1);
  const [inB, setInB] = useState<0 | 1>(0);

  const [topology, setTopology] = useState<"seri" | "paralel">("seri");
  const [volt, setVolt] = useState("12");
  const [r1, setR1] = useState("100");
  const [r2, setR2] = useState("220");
  const [r3, setR3] = useState("0");

  const outQ = evalGate(gate, inA, inB);
  const truthRows =
    gate === "NOT"
      ? ([
          [0, 0],
          [1, 0],
        ] as Array<[0 | 1, 0 | 1]>)
      : ([
          [0, 0],
          [0, 1],
          [1, 0],
          [1, 1],
        ] as Array<[0 | 1, 0 | 1]>);

  const vVal = Math.max(0, Number.parseFloat(volt) || 0);
  const resistors = [r1, r2, r3]
    .map((s) => Number.parseFloat(s))
    .filter((n) => Number.isFinite(n) && n > 0);

  const rEq = useMemo(() => {
    if (resistors.length === 0) return 0;
    if (topology === "seri") {
      return resistors.reduce((a, b) => a + b, 0);
    }
    const invSum = resistors.reduce((a, b) => a + 1 / b, 0);
    return invSum > 0 ? 1 / invSum : 0;
  }, [resistors, topology]);

  const totalCurrentMa = rEq > 0 ? (vVal / rEq) * 1000 : 0;
  const totalPowerMw = vVal * totalCurrentMa;

  return (
    <div className="bz-two-col">
      <Card padding={4} elevation="none">
        <VStack gap={3}>
          <HStack hAlign="between" vAlign="center" wrap="wrap" gap={2}>
            <Heading level={3}>Lojik Kapı Simülatörü</Heading>
            <Badge label={GATE_FORMULAS[gate]} variant="neutral" />
          </HStack>

          <SegmentedControl
            label="Kapı tipi"
            size="sm"
            value={gate}
            onChange={(v) => setGate(v as GateType)}
            layout="fill"
          >
            <SegmentedControlItem value="AND" label="AND" />
            <SegmentedControlItem value="OR" label="OR" />
            <SegmentedControlItem value="NOT" label="NOT" />
            <SegmentedControlItem value="NAND" label="NAND" />
            <SegmentedControlItem value="NOR" label="NOR" />
            <SegmentedControlItem value="XOR" label="XOR" />
          </SegmentedControl>

          <HStack gap={3} vAlign="center" hAlign="between" wrap="wrap">
            <HStack gap={2} vAlign="center">
              <Button
                label={`A = ${inA}`}
                size="sm"
                variant={inA === 1 ? "primary" : "secondary"}
                onClick={() => setInA((p) => (p === 1 ? 0 : 1))}
              />
              {gate !== "NOT" && (
                <Button
                  label={`B = ${inB}`}
                  size="sm"
                  variant={inB === 1 ? "primary" : "secondary"}
                  onClick={() => setInB((p) => (p === 1 ? 0 : 1))}
                />
              )}
            </HStack>

            <Badge
              label={`Çıkış Q = ${outQ} (${outQ === 1 ? "HIGH / +5V" : "LOW / 0V"})`}
              variant={outQ === 1 ? "success" : "neutral"}
            />
          </HStack>

          <div className="bz-table-wrap">
            <table className="bz-table">
              <thead>
                <tr>
                  <th>A</th>
                  {gate !== "NOT" && <th>B</th>}
                  <th>Çıkış (Q)</th>
                </tr>
              </thead>
              <tbody>
                {truthRows.map(([a, b], idx) => {
                  const active =
                    gate === "NOT" ? a === inA : a === inA && b === inB;
                  const q = evalGate(gate, a, b);
                  return (
                    <tr
                      key={idx}
                      style={{
                        background: active
                          ? "var(--color-accent-muted)"
                          : undefined,
                        fontWeight: active ? 700 : 400,
                      }}
                    >
                      <td className="bz-tabular">{a}</td>
                      {gate !== "NOT" && <td className="bz-tabular">{b}</td>}
                      <td className="bz-tabular">{q}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </VStack>
      </Card>

      <Card padding={4} elevation="none">
        <VStack gap={3}>
          <Heading level={3}>Seri / Paralel Direnç Devre Çözücü</Heading>
          <SegmentedControl
            label="Bağlantı türü"
            size="sm"
            value={topology}
            onChange={(v) => setTopology(v === "paralel" ? "paralel" : "seri")}
            layout="fill"
          >
            <SegmentedControlItem value="seri" label="Seri Bağlantı" />
            <SegmentedControlItem value="paralel" label="Paralel Bağlantı" />
          </SegmentedControl>

          <div className="bz-two-col">
            <TextInput label="Kaynak Gerilimi (V)" value={volt} onChange={setVolt} inputMode="decimal" />
            <TextInput label="R1 (Ω)" value={r1} onChange={setR1} inputMode="decimal" />
            <TextInput label="R2 (Ω)" value={r2} onChange={setR2} inputMode="decimal" />
            <TextInput label="R3 (Ω, opsiyonel)" value={r3} onChange={setR3} inputMode="decimal" />
          </div>

          <Divider />
          <VStack gap={1}>
            <Text size="lg" weight="bold" hasTabularNumbers>
              Eşdeğer Direnç (R_eş): {rEq.toFixed(2).replace(/\.00$/, "")} Ω
            </Text>
            <Text type="supporting" color="secondary" hasTabularNumbers>
              Devre Akımı (I): {totalCurrentMa.toFixed(2)} mA · Toplam Güç (P):{" "}
              {(totalPowerMw / 1000).toFixed(3)} W
            </Text>
            <Text type="supporting" color="secondary">
              {topology === "seri"
                ? "Seri devrede her dirençten aynı akım geçer, gerilim dirençlerle orantılı paylaşılır."
                : "Paralel devrede her kol aynı gerilimi alır, toplam eşdeğer direnç en küçük dirençten küçüktür."}
            </Text>
          </VStack>
        </VStack>
      </Card>
    </div>
  );
}

/* ============================================================================
   2. Sağlık Hizmetleri: Triyaj & Vital Bulgu Vaka Simülatörü
   ============================================================================ */
type TriageColor = "kirmizi" | "sari" | "yesil" | "siyah";

interface TriageCase {
  id: string;
  title: string;
  vitals: string;
  patientInfo: string;
  correctColor: TriageColor;
  interventions: string[];
  correctInterventionIndex: number;
  rationale: string;
}

const TRIAGE_CASES: readonly TriageCase[] = [
  {
    id: "t1",
    title: "Vaka 1 — Trafik Kazası / Göğüs Ağrısı & Hipoksi",
    patientInfo: "42 yaş, bilinci bulanık, solunum güçlüğü çekiyor.",
    vitals: "Nabız: 128/dk · KB: 80/50 mmHg · Solunum: 32/dk · SpO₂: %84 · Ateş: 36,4 °C",
    correctColor: "kirmizi",
    interventions: [
      "Hava yolu açıklığını sağla, yüksek akımlı oksijen başlat ve damar yolu aç",
      "Hastayı bekleme salonuna alıp 2 saat sonra yeniden değerlendir",
      "Ağızdan bol su içirip istirahat öner",
    ],
    correctInterventionIndex: 0,
    rationale:
      "SpO₂ <%90, solunum >30/dk ve hipotansiyon (80/50 mmHg) yaşamı tehdit eden şok/hipoksi tablosudur → Kırmızı Kod (Acil müdahale).",
  },
  {
    id: "t2",
    title: "Vaka 2 — Kapalı Ön Kol Kırığı (Stabil Vital)",
    patientInfo: "19 yaş, düşme sonrası sağ ön kolda ağrı ve şişlik, distal nabız palpabl.",
    vitals: "Nabız: 88/dk · KB: 118/75 mmHg · Solunum: 18/dk · SpO₂: %98 · Ateş: 36,7 °C",
    correctColor: "sari",
    interventions: [
      "Kardiyopulmoner resüsitasyon (KPR) başlat",
      "Atelle ekstremiteyi sabitle, soğuk uygulama ve ağrı kontrolü için öncelikli sıraya al",
      "Hiçbir şey yapmadan eve taburcu et",
    ],
    correctInterventionIndex: 1,
    rationale:
      "Hayati tehlike yok ancak kırık nedeniyle 10–30 dk içinde ortopedi ve ağrı yönetimi gerekir → Sarı Kod (Öncelikli).",
  },
  {
    id: "t3",
    title: "Vaka 3 — Hafif Yüzeyel Sıyrık ve Baş Ağrısı",
    patientInfo: "24 yaş, bilinci tamamen açık, yürüyebiliyor, dizde küçük yüzeyel abrazyon.",
    vitals: "Nabız: 76/dk · KB: 120/80 mmHg · Solunum: 16/dk · SpO₂: %99 · Ateş: 36,5 °C",
    correctColor: "yesil",
    interventions: [
      "Mavi kod vererek yoğun bakıma naklet",
      "Serum fizyolojik ile yara temizliği planlayıp ayaktan poliklinik sırasına yönlendir",
      "Acil entübasyon hazırlığı yap",
    ],
    correctInterventionIndex: 1,
    rationale:
      "Vital bulgular tamamen normal ve hasta mobilize → Yeşil Kod (Ayaktan, aciliyeti düşük).",
  },
  {
    id: "t4",
    title: "Vaka 4 — Yüksek Ateşli Nöbet Geçiren Çocuk",
    patientInfo: "4 yaş, 40,2 °C ateşle jeneralize tonik-klonik nöbet geçiriyor.",
    vitals: "Nabız: 152/dk · Solunum: 34/dk · SpO₂: %88 · Ateş: 40,2 °C",
    correctColor: "kirmizi",
    interventions: [
      "Yan yatış (recovery) pozisyonu ver, başı koru, oksijen ver ve acil hekim çağır",
      "Ağzına kaşık veya sert cisim yerleştir",
      "Soğuk su dolu küvete batır",
    ],
    correctInterventionIndex: 0,
    rationale:
      "Aktif nöbet ve SpO₂ düşüşü acil hava yolu ve ilaç müdahalesi gerektirir; ağza asla cisim konmaz → Kırmızı Kod.",
  },
];

const TRIAGE_LABELS: Record<TriageColor, string> = {
  kirmizi: "Kırmızı (Çok Acil)",
  sari: "Sarı (Öncelikli)",
  yesil: "Yeşil (Ayaktan / Bekleyebilir)",
  siyah: "Siyah (Ex / Kurtarılamaz)",
};

function SaglikSimulator() {
  const [caseIdx, setCaseIdx] = useState(0);
  const [pickedColor, setPickedColor] = useState<TriageColor | null>(null);
  const [pickedAction, setPickedAction] = useState<number | null>(null);
  const [checked, setChecked] = useState(false);

  const cur = TRIAGE_CASES[caseIdx];
  const colorOk = checked && pickedColor === cur.correctColor;
  const actionOk = checked && pickedAction === cur.correctInterventionIndex;

  const nextCase = () => {
    setCaseIdx((i) => (i + 1) % TRIAGE_CASES.length);
    setPickedColor(null);
    setPickedAction(null);
    setChecked(false);
  };

  return (
    <Card padding={5} elevation="none">
      <VStack gap={4}>
        <HStack hAlign="between" vAlign="center" wrap="wrap" gap={2}>
          <Heading level={3}>{cur.title}</Heading>
          <Badge label={`Vaka ${caseIdx + 1} / ${TRIAGE_CASES.length}`} variant="neutral" />
        </HStack>

        <div className="bz-flat-callout">
          <VStack gap={1}>
            <Text weight="semibold">{cur.patientInfo}</Text>
            <Text type="code" hasTabularNumbers>
              {cur.vitals}
            </Text>
          </VStack>
        </div>

        <VStack gap={1.5}>
          <Text type="label" weight="semibold">
            1. Triyaj Rengi Seçimi
          </Text>
          <div className="bz-two-col">
            {(["kirmizi", "sari", "yesil", "siyah"] as TriageColor[]).map((col) => {
              let state: "selected" | "correct" | "wrong" | undefined;
              if (checked) {
                if (col === cur.correctColor) state = "correct";
                else if (pickedColor === col) state = "wrong";
              } else if (pickedColor === col) {
                state = "selected";
              }
              return (
                <button
                  key={col}
                  type="button"
                  className="bz-option-btn"
                  disabled={checked}
                  data-state={state}
                  onClick={() => setPickedColor(col)}
                >
                  <span>{TRIAGE_LABELS[col]}</span>
                </button>
              );
            })}
          </div>
        </VStack>

        <VStack gap={1.5}>
          <Text type="label" weight="semibold">
            2. İlk Hemşirelik / Bakım Müdahalesi
          </Text>
          <VStack gap={1.5}>
            {cur.interventions.map((opt, idx) => {
              let state: "selected" | "correct" | "wrong" | undefined;
              if (checked) {
                if (idx === cur.correctInterventionIndex) state = "correct";
                else if (pickedAction === idx) state = "wrong";
              } else if (pickedAction === idx) {
                state = "selected";
              }
              return (
                <button
                  key={idx}
                  type="button"
                  className="bz-option-btn"
                  disabled={checked}
                  data-state={state}
                  onClick={() => setPickedAction(idx)}
                >
                  <span className="bz-option-key">{idx + 1}</span>
                  <span>{opt}</span>
                </button>
              );
            })}
          </VStack>
        </VStack>

        {checked && (
          <Banner
            status={colorOk && actionOk ? "success" : "warning"}
            title={
              colorOk && actionOk
                ? "Doğru Triyaj ve Doğru İlk Müdahale!"
                : `Beklenen: ${TRIAGE_LABELS[cur.correctColor]}`
            }
            description={cur.rationale}
          />
        )}

        <HStack gap={2} wrap="wrap">
          {!checked ? (
            <Button
              label="Vakayı Değerlendir"
              variant="primary"
              isDisabled={!pickedColor || pickedAction === null}
              onClick={() => setChecked(true)}
            />
          ) : (
            <Button
              label="Sonraki Triyaj Vakası"
              variant="primary"
              onClick={nextCase}
            />
          )}
        </HStack>
      </VStack>
    </Card>
  );
}

/* ============================================================================
   3. Muhasebe ve Finansman: Yevmiye & T-Cetveli Alıştırması
   ============================================================================ */
const TDHP_ACCOUNTS = [
  { value: "100", label: "100 Kasa" },
  { value: "102", label: "102 Bankalar" },
  { value: "120", label: "120 Alıcılar" },
  { value: "153", label: "153 Ticari Mallar" },
  { value: "191", label: "191 İndirilecek KDV" },
  { value: "320", label: "320 Satıcılar" },
  { value: "391", label: "391 Hesaplanan KDV" },
  { value: "600", label: "600 Yurtiçi Satışlar" },
  { value: "770", label: "770 Genel Yönetim Giderleri" },
];

interface AccountingLine {
  code: string;
  side: "borc" | "alacak";
  amount: number;
}

interface AccountingScenario {
  id: string;
  title: string;
  description: string;
  expected: AccountingLine[];
  hint: string;
}

const ACCOUNTING_SCENARIOS: readonly AccountingScenario[] = [
  {
    id: "m1",
    title: "Senaryo 1 — Peşin Ticari Mal Satışı (%20 KDV Hariç)",
    description:
      "İşletme KDV hariç 10.000 TL tutarındaki ticari malı %20 KDV dahil bedelini nakit (peşin) tahsil ederek satmıştır. Yevmiye kaydını oluşturun.",
    expected: [
      { code: "100", side: "borc", amount: 12000 },
      { code: "600", side: "alacak", amount: 10000 },
      { code: "391", side: "alacak", amount: 2000 },
    ],
    hint: "Kasaya para girdiği için 100 Kasa Borçlu (12.000 TL); 600 Yurtiçi Satışlar (10.000 TL) ve 391 Hesaplanan KDV (2.000 TL) Alacaklı olur.",
  },
  {
    id: "m2",
    title: "Senaryo 2 — Veresiye Ticari Mal Alışı (%20 KDV Hariç)",
    description:
      "İşletme KDV hariç 5.000 TL değerinde ticari malı %20 KDV'siyle birlikte tamamı veresiye (kredili) olarak satın almıştır.",
    expected: [
      { code: "153", side: "borc", amount: 5000 },
      { code: "191", side: "borc", amount: 1000 },
      { code: "320", side: "alacak", amount: 6000 },
    ],
    hint: "Stok girişi 153 Ticari Mallar Borçlu (5.000 TL), alış KDV'si 191 İndirilecek KDV Borçlu (1.000 TL); veresiye borç 320 Satıcılar Alacaklı (6.000 TL).",
  },
  {
    id: "m3",
    title: "Senaryo 3 — Bankadan Kasaya Nakit Çekilmesi",
    description:
      "İşletme bankadaki vadesiz mevduat hesabından 8.000 TL nakit çekerek işletme kasasına koymuştur.",
    expected: [
      { code: "100", side: "borc", amount: 8000 },
      { code: "102", side: "alacak", amount: 8000 },
    ],
    hint: "100 Kasa arttığı için Borçlu (8.000 TL), 102 Bankalar azaldığı için Alacaklı (8.000 TL).",
  },
  {
    id: "m4",
    title: "Senaryo 4 — Peşin Genel Yönetim Gideri Ödemesi",
    description:
      "İşletme 2.000 TL + %20 KDV tutarındaki büro elektrik giderini peşin ödemiştir.",
    expected: [
      { code: "770", side: "borc", amount: 2000 },
      { code: "191", side: "borc", amount: 400 },
      { code: "100", side: "alacak", amount: 2400 },
    ],
    hint: "Gider hesabı 770 (2.000 TL) ve 191 İndirilecek KDV (400 TL) Borçlu; nakit çıkış 100 Kasa Alacaklı (2.400 TL).",
  },
];

function MuhasebeSimulator() {
  const [scIdx, setScIdx] = useState(0);
  const [rows, setRows] = useState<Array<{ code: string; side: "borc" | "alacak"; amount: string }>>([
    { code: "100", side: "borc", amount: "12000" },
    { code: "600", side: "alacak", amount: "10000" },
  ]);
  const [checkResult, setCheckResult] = useState<{ ok: boolean; msg: string } | null>(null);

  const cur = ACCOUNTING_SCENARIOS[scIdx];

  const totalBorc = rows.reduce(
    (sum, r) => sum + (r.side === "borc" ? Number.parseFloat(r.amount) || 0 : 0),
    0
  );
  const totalAlacak = rows.reduce(
    (sum, r) => sum + (r.side === "alacak" ? Number.parseFloat(r.amount) || 0 : 0),
    0
  );
  const isBalanced = Math.abs(totalBorc - totalAlacak) < 0.01 && totalBorc > 0;

  const verifyEntry = () => {
    if (!isBalanced) {
      setCheckResult({
        ok: false,
        msg: `Borç (${totalBorc.toLocaleString("tr-TR")} TL) ile Alacak (${totalAlacak.toLocaleString("tr-TR")} TL) denk değil! Muhasebe temel denkliğini sağla.`,
      });
      return;
    }

    const normalizedUser = rows
      .filter((r) => (Number.parseFloat(r.amount) || 0) > 0)
      .map((r) => ({
        code: r.code,
        side: r.side,
        amount: Math.round(Number.parseFloat(r.amount) || 0),
      }));

    const allMatched =
      normalizedUser.length === cur.expected.length &&
      cur.expected.every((exp) =>
        normalizedUser.some(
          (u) =>
            u.code === exp.code &&
            u.side === exp.side &&
            Math.abs(u.amount - exp.amount) < 1
        )
      );

    if (allMatched) {
      setCheckResult({
        ok: true,
        msg: "Tebrikler! Borç/Alacak denkliği ve tüm TDHP hesap kodları birebir doğru.",
      });
    } else {
      setCheckResult({
        ok: false,
        msg: `Borç ve Alacak birbirine eşit ama hesap veya tutar eşleşmedi. İpucu: ${cur.hint}`,
      });
    }
  };

  const loadScenario = (nextIdx: number) => {
    setScIdx(nextIdx);
    setCheckResult(null);
    setRows([
      { code: "100", side: "borc", amount: "" },
      { code: "600", side: "alacak", amount: "" },
    ]);
  };

  return (
    <Card padding={5} elevation="none">
      <VStack gap={4}>
        <HStack hAlign="between" vAlign="center" wrap="wrap" gap={2}>
          <Heading level={3}>{cur.title}</Heading>
          <Badge label={`Senaryo ${scIdx + 1} / ${ACCOUNTING_SCENARIOS.length}`} variant="neutral" />
        </HStack>

        <div className="bz-flat-callout">
          <Text as="p" style={{ margin: 0, lineHeight: 1.55 }}>
            {cur.description}
          </Text>
        </div>

        <VStack gap={2}>
          {rows.map((row, idx) => (
            <HStack key={idx} gap={2} vAlign="end" wrap="wrap">
              <div style={{ flex: "1 1 210px" }}>
                <Selector
                  label={`Satır ${idx + 1} Hesap`}
                  size="sm"
                  value={row.code}
                  onChange={(v) => {
                    if (!v) return;
                    setRows((prev) =>
                      prev.map((r, i) => (i === idx ? { ...r, code: v } : r))
                    );
                    setCheckResult(null);
                  }}
                  options={TDHP_ACCOUNTS}
                />
              </div>

              <SegmentedControl
                label={`Satır ${idx + 1} Yön`}
                size="sm"
                value={row.side}
                onChange={(v) => {
                  setRows((prev) =>
                    prev.map((r, i) =>
                      i === idx ? { ...r, side: v === "alacak" ? "alacak" : "borc" } : r
                    )
                  );
                  setCheckResult(null);
                }}
              >
                <SegmentedControlItem value="borc" label="Borç" />
                <SegmentedControlItem value="alacak" label="Alacak" />
              </SegmentedControl>

              <div style={{ width: "135px" }}>
                <TextInput
                  label="Tutar (TL)"
                  size="sm"
                  value={row.amount}
                  inputMode="decimal"
                  onChange={(v) => {
                    setRows((prev) =>
                      prev.map((r, i) => (i === idx ? { ...r, amount: v } : r))
                    );
                    setCheckResult(null);
                  }}
                />
              </div>

              {rows.length > 2 && (
                <Button
                  label="Kaldır"
                  size="sm"
                  variant="ghost"
                  onClick={() =>
                    setRows((prev) => prev.filter((_, i) => i !== idx))
                  }
                />
              )}
            </HStack>
          ))}
        </VStack>

        <HStack hAlign="between" vAlign="center" wrap="wrap" gap={2}>
          <Button
            label="+ Yevmiye Satırı Ekle"
            size="sm"
            variant="secondary"
            onClick={() =>
              setRows((prev) => [...prev, { code: "391", side: "alacak", amount: "" }])
            }
          />

          <Text type="supporting" hasTabularNumbers weight="semibold">
            Toplam Borç: {totalBorc.toLocaleString("tr-TR")} ₺ · Toplam Alacak:{" "}
            {totalAlacak.toLocaleString("tr-TR")} ₺ ({isBalanced ? "Denk ✓" : "Denk Değil"})
          </Text>
        </HStack>

        {checkResult && (
          <Banner
            status={checkResult.ok ? "success" : "warning"}
            title={checkResult.ok ? "Yevmiye Doğru" : "Kontrol Et"}
            description={checkResult.msg}
          />
        )}

        <HStack gap={2} wrap="wrap">
          <Button
            label="Yevmiye Kaydını Kontrol Et"
            variant="primary"
            onClick={verifyEntry}
          />
          <Button
            label="Çözümü Göster"
            variant="secondary"
            onClick={() =>
              setRows(
                cur.expected.map((e) => ({
                  code: e.code,
                  side: e.side,
                  amount: String(e.amount),
                }))
              )
            }
          />
          <Button
            label="Sonraki Senaryo"
            variant="ghost"
            onClick={() => loadScenario((scIdx + 1) % ACCOUNTING_SCENARIOS.length)}
          />
        </HStack>
      </VStack>
    </Card>
  );
}

/* ============================================================================
   Main Simulator Panel
   ============================================================================ */
export function SimulatorsPanel({ defaultField }: { defaultField: FieldSlug }) {
  const [area, setArea] = useState<string>(
    defaultField === "saglik-hizmetleri"
      ? "saglik"
      : defaultField === "muhasebe-finansman"
        ? "muhasebe"
        : "elektrik"
  );

  return (
    <VStack gap={4}>
      <SegmentedControl
        label="Simülatör alanı"
        value={area}
        onChange={setArea}
      >
        <SegmentedControlItem value="elektrik" label="Elektrik: Lojik & Devre" />
        <SegmentedControlItem value="saglik" label="Sağlık: Triyaj & Vital" />
        <SegmentedControlItem value="muhasebe" label="Muhasebe: Yevmiye Defteri" />
      </SegmentedControl>

      {area === "elektrik" && <ElektrikSimulator />}
      {area === "saglik" && <SaglikSimulator />}
      {area === "muhasebe" && <MuhasebeSimulator />}
    </VStack>
  );
}
