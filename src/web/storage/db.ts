import Dexie, { type Table } from 'dexie';
import type {
  AnalysisRecord,
  CaseRecord,
  GeneratedDocumentRecord,
  UploadedDoc,
} from '../types';

export class DevizahitelDB extends Dexie {
  cases!: Table<CaseRecord, string>;
  files!: Table<UploadedDoc, string>;
  analyses!: Table<AnalysisRecord, string>;
  documents!: Table<GeneratedDocumentRecord, string>;

  constructor() {
    super('DevizahitelCopilotDB');
    this.version(2).stores({
      cases: 'id, updatedAt, mode, status',
      files: 'id, caseId, uploadedAt',
      analyses: 'id, caseId, createdAt',
      documents: 'id, caseId, templateId, createdAt',
    });
  }
}

export const db = new DevizahitelDB();

export interface CaseBundleExport {
  schemaVersion: 2;
  exportedAt: string;
  caseRecord: CaseRecord;
  files: UploadedDoc[];
  analysis: AnalysisRecord | null;
  documents: GeneratedDocumentRecord[];
}

export async function createNewCase(
  title: string,
  mode: 'victim' | 'lawyer' = 'victim'
): Promise<CaseRecord> {
  const now = new Date().toISOString();
  const record: CaseRecord = {
    id: `case-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    title,
    createdAt: now,
    updatedAt: now,
    mode,
    status: 'draft',
    tags: [],
    customRedactions: [],
  };
  await db.cases.put(record);
  return record;
}

export async function listCases(): Promise<CaseRecord[]> {
  return db.cases.orderBy('updatedAt').reverse().toArray();
}

export async function saveCase(record: CaseRecord): Promise<void> {
  await db.cases.put({ ...record, updatedAt: new Date().toISOString() });
}

export async function deleteCase(caseId: string): Promise<void> {
  await db.transaction('rw', db.cases, db.files, db.analyses, db.documents, async () => {
    await db.files.where('caseId').equals(caseId).delete();
    await db.analyses.where('caseId').equals(caseId).delete();
    await db.documents.where('caseId').equals(caseId).delete();
    await db.cases.delete(caseId);
  });
}

export async function loadCaseData(caseId: string): Promise<{
  caseRecord: CaseRecord | undefined;
  files: UploadedDoc[];
  analysis: AnalysisRecord | null;
  documents: GeneratedDocumentRecord[];
}> {
  const [caseRecord, files, analyses, documents] = await Promise.all([
    db.cases.get(caseId),
    db.files.where('caseId').equals(caseId).toArray(),
    db.analyses.where('caseId').equals(caseId).toArray(),
    db.documents.where('caseId').equals(caseId).toArray(),
  ]);
  analyses.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return {
    caseRecord,
    files,
    analysis: analyses[0] ?? null,
    documents,
  };
}

export async function exportCaseBundle(caseId: string): Promise<CaseBundleExport> {
  const { caseRecord, files, analysis, documents } = await loadCaseData(caseId);
  if (!caseRecord) throw new Error('Az ügy nem található.');
  return {
    schemaVersion: 2,
    exportedAt: new Date().toISOString(),
    caseRecord,
    files,
    analysis,
    documents,
  };
}

export async function importCaseBundle(bundle: CaseBundleExport): Promise<CaseRecord> {
  if (!bundle || bundle.schemaVersion !== 2 || !bundle.caseRecord?.id) {
    throw new Error('Érvénytelen ügy-mentés (.json) formátum.');
  }
  const newCaseId = `case-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const now = new Date().toISOString();
  const importedCase: CaseRecord = {
    ...bundle.caseRecord,
    id: newCaseId,
    updatedAt: now,
  };

  await db.transaction('rw', db.cases, db.files, db.analyses, db.documents, async () => {
    await db.cases.put(importedCase);
    for (const f of bundle.files ?? []) {
      await db.files.put({ ...f, id: `doc-${Math.random().toString(36).slice(2, 9)}`, caseId: newCaseId });
    }
    if (bundle.analysis) {
      await db.analyses.put({
        ...bundle.analysis,
        id: `an-${Math.random().toString(36).slice(2, 9)}`,
        caseId: newCaseId,
      });
    }
    for (const d of bundle.documents ?? []) {
      await db.documents.put({ ...d, id: `gen-${Math.random().toString(36).slice(2, 9)}`, caseId: newCaseId });
    }
  });

  return importedCase;
}

/**
 * Wipe all local data (IndexedDB + localStorage) — essential for shared/public computers.
 */
export async function wipeAllLocalData(): Promise<void> {
  await db.transaction('rw', db.cases, db.files, db.analyses, db.documents, async () => {
    await db.cases.clear();
    await db.files.clear();
    await db.analyses.clear();
    await db.documents.clear();
  });
  if (typeof localStorage !== 'undefined') {
    localStorage.clear();
  }
}

/**
 * Inspect and delete cached WebGPU / WebLLM model weights from Cache API & OPFS.
 */
export async function getCachedModelInfo(): Promise<{ cacheNames: string[]; estimatedBytes: number }> {
  const cacheNames: string[] = [];
  let estimatedBytes = 0;

  if (typeof caches !== 'undefined') {
    const keys = await caches.keys();
    for (const k of keys) {
      if (/webllm|mlc|tvm|tesseract|onnx/i.test(k)) {
        cacheNames.push(k);
      }
    }
  }
  if (typeof navigator !== 'undefined' && navigator.storage?.estimate) {
    try {
      const est = await navigator.storage.estimate();
      estimatedBytes = est.usage ?? 0;
    } catch {
      // ignore
    }
  }
  return { cacheNames, estimatedBytes };
}

export async function deleteCachedAiModels(): Promise<number> {
  let deleted = 0;
  if (typeof caches !== 'undefined') {
    const keys = await caches.keys();
    for (const k of keys) {
      if (/webllm|mlc|tvm|onnx/i.test(k)) {
        await caches.delete(k);
        deleted++;
      }
    }
  }
  if (typeof navigator !== 'undefined' && navigator.storage?.getDirectory) {
    try {
      const root = await navigator.storage.getDirectory();
      // @ts-expect-error async iterator on FileSystemDirectoryHandle
      for await (const [name] of root.entries()) {
        if (/webllm|mlc|model|onnx/i.test(name)) {
          await root.removeEntry(name, { recursive: true });
          deleted++;
        }
      }
    } catch {
      // OPFS not available or empty
    }
  }
  return deleted;
}
