import { IDBFactory } from "fake-indexeddb";
import "fake-indexeddb/auto";
import type { RawUnit } from "../src/types/curriculum";

let cachedNativeBlobCtor: typeof Blob | null = null;

function blobSurvivesStructuredClone(): boolean {
  try {
    const sample = new Blob([new Uint8Array([1, 2, 3])], { type: "application/pdf" });
    const cloned = structuredClone(sample);
    return (
      cloned != null &&
      typeof cloned.size === "number" &&
      cloned.size === 3 &&
      typeof cloned.arrayBuffer === "function"
    );
  } catch {
    return false;
  }
}

async function ensureSpecBlobAndFile(): Promise<void> {
  if (blobSurvivesStructuredClone()) {
    return;
  }
  if (!cachedNativeBlobCtor) {
    try {
      const modName = ["node", "buffer"].join(":");
      const mod = (await import(/* @vite-ignore */ modName)) as {
        Blob?: typeof Blob;
      };
      if (mod.Blob) {
        cachedNativeBlobCtor = mod.Blob;
      }
    } catch {
      // ignore
    }
  }
  if (cachedNativeBlobCtor) {
    Object.defineProperty(globalThis, "Blob", {
      value: cachedNativeBlobCtor,
      configurable: true,
      writable: true,
    });
    if (typeof window !== "undefined") {
      Object.defineProperty(window, "Blob", {
        value: cachedNativeBlobCtor,
        configurable: true,
        writable: true,
      });
    }
  }
}

function ensureWorkingLocalStorage(): Storage {
  const existing = globalThis.localStorage;
  if (
    existing &&
    typeof existing.getItem === "function" &&
    typeof existing.setItem === "function" &&
    typeof existing.removeItem === "function" &&
    typeof existing.clear === "function"
  ) {
    return existing;
  }

  const map = new Map<string, string>();
  const memoryStorage: Storage = {
    get length() {
      return map.size;
    },
    clear() {
      map.clear();
    },
    getItem(key: string) {
      return map.has(key) ? (map.get(key) ?? null) : null;
    },
    key(index: number) {
      return Array.from(map.keys())[index] ?? null;
    },
    removeItem(key: string) {
      map.delete(key);
    },
    setItem(key: string, value: string) {
      map.set(String(key), String(value));
    },
  };

  Object.defineProperty(globalThis, "localStorage", {
    value: memoryStorage,
    configurable: true,
    writable: true,
  });
  if (typeof window !== "undefined") {
    Object.defineProperty(window, "localStorage", {
      value: memoryStorage,
      configurable: true,
      writable: true,
    });
  }
  return memoryStorage;
}

ensureWorkingLocalStorage();

export const HYBRID_DB_NAME = "mtal-kampus-db-v1";
export const PDF_DB_NAME = "mtal-kampus-pdfs-v1";

export function flushAsync(ms = 25): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function resetAllTestStorage(): Promise<void> {
  await ensureSpecBlobAndFile();
  ensureWorkingLocalStorage().clear();
  document.documentElement.removeAttribute("data-motion");
  document.documentElement.removeAttribute("data-animations");
  document.documentElement.removeAttribute("data-theme");
  document.documentElement.removeAttribute("data-preset");
  const freshIdb = new IDBFactory();
  Object.defineProperty(globalThis, "indexedDB", {
    value: freshIdb,
    configurable: true,
    writable: true,
  });
  if (typeof window !== "undefined") {
    Object.defineProperty(window, "indexedDB", {
      value: freshIdb,
      configurable: true,
      writable: true,
    });
  }
}

export function mockMatchMedia(matchesMap: Record<string, boolean>): void {
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    configurable: true,
    value: (query: string) => ({
      matches: Boolean(matchesMap[query]),
      media: query,
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => false,
    }),
  });
}

export function createSamplePdfFile(name = "ders-notu.pdf", extraText = "MTAL"): File {
  const content = `%PDF-1.4\n% ${extraText}\n1 0 obj\n<< /Type /Catalog >>\nendobj\n%%EOF`;
  const bytes = new TextEncoder().encode(content);
  const file = new File([bytes], name, { type: "application/pdf" });
  if (typeof file.arrayBuffer !== "function") {
    Object.defineProperty(file, "arrayBuffer", {
      value: async () => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
    });
  }
  return file;
}

export function createSampleUnit(overrides: Partial<RawUnit> = {}): RawUnit {
  return {
    id: "9-elektrik-elektronik-temel-elektrik-u1",
    grade: 9,
    field: "elektrik-elektronik",
    fieldName: "Elektrik-Elektronik Teknolojisi",
    subject: "Temel Elektrik-Elektronik Atölyesi",
    subjectSlug: "temel-elektrik-atolyesi",
    unitNumber: 1,
    title: "İş Sağlığı, Güvenliği ve Temel Ölçme",
    estimatedMinutes: 25,
    summaryCards: [
      {
        heading: "Ohm Kanunu",
        coreIdea:
          "Bir iletkenden geçen akım, uçları arasındaki gerilimle doğru, dirençle ters orantılıdır (I = V / R).",
        bulletPoints: [
          "Gerilim (V) birimi Volt (V) ile ölçülür.",
          "Akım (I) birimi Amper (A) ile ölçülür.",
          "Direnç (R) birimi Ohm (Ω) ile ölçülür.",
        ],
        examTip: "Üçgen yöntemini hatırla: V üstte, I ve R alttadır.",
        commonMistake: "kΩ değerini Ω'a çevirmeden hesaplama yapmak.",
        commonMistakes: ["Ampermetreyi devreye paralel bağlamak."],
        realWorldExample: "12 V aküye bağlı 4 Ω'luk bir lamba devresinden 3 A akım geçer.",
        textDiagram: "+---[ R = 4 Ω ]---+\n(+) 12 V   I = 3 A",
      },
    ],
    glossaryTerms: [
      {
        term: "İletkenlik",
        definition: "Bir maddenin elektrik akımını geçirme yeteneği.",
        note: "Birimi Siemens (S).",
      },
      {
        term: "Işık Şiddeti",
        definition: "Bir ışık kaynağının belirli yönde yaydığı ışık miktarı.",
        note: "Birimi Kandela (cd).",
      },
    ],
    flashcards: [
      {
        front: "V = 24 V ve R = 6 Ω ise akım kaç Amperdir?",
        back: "4 Amper (I = 24 / 6 = 4 A)",
        hint: "I = V / R",
        tag: "Hesaplama",
      },
      {
        front: "Direnç hangi ölçü aletiyle ölçülür?",
        back: "Ohmmetre / Multimetre",
        tag: "Ölçme",
      },
    ],
    trueFalse: [
      {
        statement: "Ampermetre devreye paralel bağlanır.",
        isTrue: false,
        explanation: "Ampermetre akım ölçtüğü için devreye seri bağlanır.",
      },
      {
        statement: "Voltmetre devreye paralel bağlanır.",
        isTrue: true,
        explanation: "Gerilim iki nokta arasındaki potansiyel farktır; paralel ölçülür.",
      },
    ],
    fillBlanks: [
      {
        prompt: "Elektrik akımının SI birimi ____ olarak adlandırılır.",
        answer: "Amper",
        acceptableAnswers: ["amper", "A"],
        hint: "A harfi ile gösterilir.",
        explanation: "Akım şiddetinin SI birimi Amperdir.",
      },
      {
        prompt: "İki nokta arasındaki elektriksel potansiyel farkına ____ denir.",
        answer: "Gerilim",
        acceptableAnswers: ["voltaj"],
        explanation: "Potansiyel farkı gerilim olarak adlandırılır.",
      },
    ],
    matchingPairs: [
      { left: "Gerilim (V)", right: "Voltmetre (Paralel)", hint: "Volt" },
      { left: "Akım (I)", right: "Ampermetre (Seri)", hint: "Amper" },
      { left: "Direnç (R)", right: "Ohmmetre (Enerjisiz)", hint: "Ohm" },
    ],
    quickCheck: [
      {
        question: "12 V gerilim altında 2 A akım çeken bir direncin değeri kaç Ω'dur?",
        options: ["4 Ω", "6 Ω", "10 Ω", "24 Ω"],
        correctIndex: 1,
        explanation: "R = V / I = 12 / 2 = 6 Ω bulunur.",
      },
      {
        question: "Aşağıdakilerden hangisi elektrik akımının birimidir?",
        options: ["Volt", "Watt", "Amper", "Ohm"],
        correctIndex: 2,
        explanation: "Akım birimi Amperdir.",
      },
    ],
    ordering: [
      {
        prompt: "Multimetre ile direnç ölçüm adımlarını doğru sıraya diziniz.",
        items: [
          "Devrenin enerjisini tamamen kes.",
          "Probları COM ve Ω/V yuvalarına tak.",
          "Seçici anahtarı Ohm (Ω) kademesine getir.",
          "Probları elemanın iki ucuna değdir.",
        ],
        explanation: "Enerjili devrede direnç ölçümü ölçü aletine zarar verir.",
      },
    ],
    caseStudies: [
      {
        title: "Atölyede Yanık Sigorta Vakası",
        scenario:
          "Bir öğrenci 24 V güç kaynağında paralel bağlı iki direnci ölçerken ampermetreyi kaynağa paralel bağlamıştır.",
        question: "Bu durumda devrede ilk olarak ne gerçekleşmesi beklenir?",
        options: [
          "Gerilim iki katına çıkar",
          "Ampermetre iç sigortası atar veya kısa devre oluşur",
          "Direnç sıfıra düşer",
          "Hiçbir değişiklik olmaz",
        ],
        correctIndex: 1,
        explanation: "Ampermetrenin iç direnci çok küçüktür; paralel bağlanırsa aşırı akım çeker.",
      },
    ],
    ...overrides,
  };
}
