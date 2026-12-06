import type { ExportedPdfEntry, StoredPdfMeta } from "../types/curriculum";

const DB_NAME = "mtal-kampus-pdfs-v1";
const STORE_NAME = "pdfs";
const DB_VERSION = 1;
export const MAX_PDF_BYTES = 20 * 1024 * 1024; // 20 MB limit per PDF

interface StoredPdfRecord extends StoredPdfMeta {
  blob: Blob;
}

function openPdfDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("IndexedDB bu ortamda desteklenmiyor."));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: "id" });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function isValidPdfBytes(bytes: Uint8Array): boolean {
  if (bytes.length < 5) return false;
  return (
    bytes[0] === 0x25 && // %
    bytes[1] === 0x50 && // P
    bytes[2] === 0x44 && // D
    bytes[3] === 0x46 && // F
    bytes[4] === 0x2d // -
  );
}

export async function listStoredPdfs(filter?: {
  grade?: number;
  fieldSlug?: string;
}): Promise<StoredPdfMeta[]> {
  const db = await openPdfDb();
  const records: StoredPdfRecord[] = await new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readonly");
    const req = tx.objectStore(STORE_NAME).getAll();
    req.onsuccess = () => resolve((req.result as StoredPdfRecord[]) ?? []);
    req.onerror = () => reject(req.error);
  });

  return records
    .map(({ blob: _blob, ...meta }) => meta)
    .filter((m) => {
      if (filter?.grade && m.grade !== filter.grade) return false;
      if (filter?.fieldSlug && m.fieldSlug !== filter.fieldSlug) return false;
      return true;
    })
    .sort((a, b) => b.addedAt - a.addedAt);
}

export async function savePdfFile(
  file: File,
  grade: number,
  subjectLabel: string,
  note: string,
  fieldSlug?: string
): Promise<StoredPdfMeta> {
  if (file.size <= 0) {
    throw new Error("Boş PDF dosyası eklenemez.");
  }
  if (file.size > MAX_PDF_BYTES) {
    throw new Error("PDF dosyası 20 MB sınırını aşıyor.");
  }

  const buffer = await file.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  if (!isValidPdfBytes(bytes)) {
    throw new Error("Geçerli bir PDF dosyası seçilmedi (%PDF- başlığı eksik).");
  }

  const safeBlob = new Blob([bytes], { type: "application/pdf" });
  const db = await openPdfDb();
  const id = `pdf-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

  const record: StoredPdfRecord = {
    id,
    name: file.name,
    size: safeBlob.size,
    grade,
    fieldSlug,
    subjectLabel: subjectLabel.trim() || "Genel Ders Notu",
    note: note.trim(),
    addedAt: Date.now(),
    blob: safeBlob,
  };

  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    tx.objectStore(STORE_NAME).put(record);
    tx.oncomplete = () => {
      const { blob: _blob, ...meta } = record;
      resolve(meta);
    };
    tx.onerror = () => reject(tx.error);
  });
}

export async function updatePdfMeta(
  id: string,
  patch: Partial<Pick<StoredPdfMeta, "grade" | "fieldSlug" | "subjectLabel" | "note">>
): Promise<void> {
  const db = await openPdfDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    const store = tx.objectStore(STORE_NAME);
    const getReq = store.get(id);
    getReq.onsuccess = () => {
      const rec = getReq.result as StoredPdfRecord | undefined;
      if (!rec) return;
      store.put({ ...rec, ...patch });
    };
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function getPdfBlob(id: string): Promise<Blob | null> {
  const db = await openPdfDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readonly");
    const req = tx.objectStore(STORE_NAME).get(id);
    req.onsuccess = () => {
      const rec = req.result as StoredPdfRecord | undefined;
      resolve(rec?.blob ?? null);
    };
    req.onerror = () => reject(req.error);
  });
}

export async function deleteStoredPdf(id: string): Promise<void> {
  const db = await openPdfDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    tx.objectStore(STORE_NAME).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function clearAllStoredPdfs(): Promise<void> {
  const db = await openPdfDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    tx.objectStore(STORE_NAME).clear();
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

function base64ToPdfBlob(base64: string): Blob | null {
  try {
    const binary = atob(base64);
    if (binary.length === 0 || binary.length > MAX_PDF_BYTES) return null;
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    if (!isValidPdfBytes(bytes)) return null;
    return new Blob([bytes], { type: "application/pdf" });
  } catch {
    return null;
  }
}

export async function exportPdfsAsEntries(): Promise<ExportedPdfEntry[]> {
  const db = await openPdfDb();
  const records: StoredPdfRecord[] = await new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readonly");
    const req = tx.objectStore(STORE_NAME).getAll();
    req.onsuccess = () => resolve((req.result as StoredPdfRecord[]) ?? []);
    req.onerror = () => reject(req.error);
  });

  const out: ExportedPdfEntry[] = [];
  for (const rec of records) {
    const buffer = await rec.blob.arrayBuffer();
    const dataBase64 = bytesToBase64(new Uint8Array(buffer));
    const { blob: _b, ...meta } = rec;
    out.push({ ...meta, dataBase64 });
  }
  return out;
}

export async function importPdfEntries(entries: ExportedPdfEntry[]): Promise<number> {
  if (!Array.isArray(entries) || entries.length === 0) return 0;
  const db = await openPdfDb();
  let count = 0;

  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    const store = tx.objectStore(STORE_NAME);
    for (const item of entries) {
      if (!item || typeof item.id !== "string" || typeof item.dataBase64 !== "string") {
        continue;
      }
      const blob = base64ToPdfBlob(item.dataBase64);
      if (!blob) continue;
      const record: StoredPdfRecord = {
        id: item.id,
        name: item.name || "Ders-Notu.pdf",
        size: blob.size,
        grade: Number(item.grade) || 9,
        fieldSlug: item.fieldSlug,
        subjectLabel: item.subjectLabel || "Genel Ders Notu",
        note: item.note || "",
        addedAt: Number(item.addedAt) || Date.now(),
        blob,
      };
      store.put(record);
      count += 1;
    }
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });

  return count;
}
