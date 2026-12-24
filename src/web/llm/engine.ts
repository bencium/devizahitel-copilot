import type { AnalysisRecord, DeviceCapabilities, UploadedDoc } from '../types';
import { ChunkExtractionSchema, type ChunkExtraction } from './schema';
import {
  buildDocumentChunks,
  makeExtractedField,
  runDeterministicAnalysis,
} from './deterministic';

export const WEBGPU_MODEL_IDS = [
  'gemma-4-E2B-it-q4f16_1-MLC',
  'Ministral-3-3B-Instruct-2512-BF16-q4f16_1-MLC',
] as const;

export type WebGpuModelId = (typeof WEBGPU_MODEL_IDS)[number];

export interface EngineProgress {
  stage: 'loading-model' | 'analyzing-chunk' | 'done';
  percent: number;
  message: string;
}

const CACHED_MODELS_STORAGE_KEY = 'dh_cached_models';

// Singleton WebLLM engine kept alive across wizard -> analysis so we NEVER re-download or loop
let activeEngine: {
  modelId: string;
  engine: import('@mlc-ai/web-llm').MLCEngineInterface;
  worker?: Worker;
} | null = null;

function readStoredCachedModels(): string[] {
  try {
    const raw = localStorage.getItem(CACHED_MODELS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

function writeStoredCachedModels(ids: string[]): void {
  try {
    localStorage.setItem(CACHED_MODELS_STORAGE_KEY, JSON.stringify(Array.from(new Set(ids))));
  } catch {
    // ignore storage quota errors
  }
}

export function markModelCachedLocally(modelId: string): string[] {
  const next = Array.from(new Set([...readStoredCachedModels(), modelId]));
  writeStoredCachedModels(next);
  return next;
}

/**
 * Inspect real browser Cache API / WebLLM cache to find which candidate models are ALREADY downloaded.
 * Fast path: skips importing the 6 MB @mlc-ai/web-llm bundle if no webllm cache exists yet.
 */
export async function checkCachedWebGpuModels(forceImport = false): Promise<string[]> {
  if (typeof window === 'undefined') return [];

  let hasWebllmCache = false;
  if (typeof caches !== 'undefined') {
    try {
      const keys = await caches.keys();
      hasWebllmCache = keys.some((k) => /webllm|mlc|tvm/i.test(k));
    } catch {
      hasWebllmCache = false;
    }
  }

  const stored = readStoredCachedModels();
  if (!hasWebllmCache && !forceImport && stored.length === 0) {
    return [];
  }

  try {
    const webllm = await import('@mlc-ai/web-llm');
    const found: string[] = [];
    for (const modelId of WEBGPU_MODEL_IDS) {
      try {
        const cached = await webllm.hasModelInCache(modelId);
        if (cached) found.push(modelId);
      } catch {
        // model not in cache
      }
    }
    writeStoredCachedModels(found);
    return found;
  } catch {
    return stored;
  }
}

/**
 * Cleanly delete all cached WebLLM / MLC model weights from Cache API & unload active worker.
 */
export async function deleteAllCachedWebGpuModels(): Promise<number> {
  if (activeEngine) {
    try {
      await activeEngine.engine.unload();
    } catch {
      // ignore
    }
    activeEngine.worker?.terminate();
    activeEngine = null;
  }

  let deleted = 0;
  try {
    const webllm = await import('@mlc-ai/web-llm');
    for (const modelId of WEBGPU_MODEL_IDS) {
      try {
        await webllm.deleteModelAllInfoInCache(modelId);
        deleted++;
      } catch {
        // ignore if not present
      }
    }
  } catch {
    // fallback to raw Cache API wipe below
  }

  if (typeof caches !== 'undefined') {
    try {
      const keys = await caches.keys();
      for (const k of keys) {
        if (/webllm|mlc|tvm|onnx/i.test(k)) {
          await caches.delete(k);
          deleted++;
        }
      }
    } catch {
      // ignore
    }
  }

  writeStoredCachedModels([]);
  return deleted;
}

/**
 * Get or initialize a singleton WebLLM engine running inside a dedicated Web Worker
 * (prevents main-thread UI freeze and tab crash/reload loops).
 */
async function getOrCreateWebGpuEngine(
  modelId: string,
  onProgress?: (percent: number, text: string) => void
): Promise<import('@mlc-ai/web-llm').MLCEngineInterface> {
  if (activeEngine && activeEngine.modelId === modelId) {
    onProgress?.(100, 'Modell készen áll.');
    return activeEngine.engine;
  }

  // Unload any different previous model cleanly before loading the new one
  if (activeEngine) {
    try {
      await activeEngine.engine.unload();
    } catch {
      // ignore
    }
    activeEngine.worker?.terminate();
    activeEngine = null;
  }

  const webllm = await import('@mlc-ai/web-llm');

  let worker: Worker | undefined;
  let engine: import('@mlc-ai/web-llm').MLCEngineInterface;

  try {
    worker = new Worker(new URL('./webllm.worker.ts', import.meta.url), { type: 'module' });
    engine = await webllm.CreateWebWorkerMLCEngine(worker, modelId, {
      initProgressCallback: (report) => {
        const pct = Math.min(100, Math.max(0, Math.round((report.progress ?? 0) * 100)));
        onProgress?.(pct, report.text || 'Modell előkészítése…');
      },
    });
  } catch {
    // Fallback to main-thread engine if worker creation fails
    worker?.terminate();
    worker = undefined;
    engine = await webllm.CreateMLCEngine(modelId, {
      initProgressCallback: (report) => {
        const pct = Math.min(100, Math.max(0, Math.round((report.progress ?? 0) * 100)));
        onProgress?.(pct, report.text || 'Modell előkészítése…');
      },
    });
  }

  activeEngine = { modelId, engine, worker };
  markModelCachedLocally(modelId);
  return engine;
}

/**
 * Download & verify a WebGPU model ONCE.
 * If already cached in browser storage, returns immediately without re-downloading!
 */
export async function ensureWebGpuModelDownloaded(
  modelId: string,
  onProgress?: (percent: number, text: string) => void
): Promise<{ alreadyCached: boolean }> {
  const webllm = await import('@mlc-ai/web-llm');
  const alreadyCached = await webllm.hasModelInCache(modelId).catch(() => false);
  if (alreadyCached) {
    markModelCachedLocally(modelId);
    onProgress?.(100, 'A modell már letöltve a gépén.');
    return { alreadyCached: true };
  }

  await getOrCreateWebGpuEngine(modelId, onProgress);
  return { alreadyCached: false };
}

const EXTRACTION_SYSTEM_PROMPT = `Te egy magyar devizahitel-dokumentumokból tényeket kinyerő asszisztens vagy.
KIZÁRÓLAG érvényes JSON objektumot válaszolj az alábbi sémával. Ne találj ki számokat; ami nincs a szövegben, legyen null.
SOHA ne adj esély-százalékot vagy ügy-erősség pontszámot.
Mezők:
{
  "creditorName": string | null,
  "creditorType": "original_bank" | "debt_collector" | "unknown",
  "currency": "CHF" | "EUR" | "USD" | "JPY" | "HUF" | null,
  "loanAmountFx": number | null,
  "principalHuf": number | null,
  "contractDate": "YYYY-MM-DD" | null,
  "interestRatePercent": number | null,
  "termYears": number | null,
  "totalPaidHuf": number | null,
  "conversionDate": "YYYY-MM-DD" | null,
  "settlementRefundHuf": number | null,
  "settlementRefundMode": "cash" | "credited_to_balance" | "not_received" | "unknown",
  "contractNumber": string | null,
  "courtCaseNumber": string | null,
  "bailiffCaseNumber": string | null,
  "fxDisclosureQuality": "worked_example_present" | "generic_warning_only" | "missing" | "unknown",
  "enforcementDetected": boolean,
  "postForeclosureResidualDebt": boolean,
  "dontSignDocumentDetected": boolean,
  "verbatimQuotes": []
}`;

export async function detectDeviceCapabilities(): Promise<DeviceCapabilities> {
  const nav = typeof navigator !== 'undefined' ? navigator : undefined;
  const win = typeof window !== 'undefined' ? window : undefined;

  let hasWebGPU = false;
  let gpuAdapterName: string | undefined;

  if (nav && 'gpu' in nav) {
    try {
      const gpu = (
        nav as Navigator & {
          gpu?: {
            requestAdapter: () => Promise<{
              info?: { description?: string; architecture?: string };
            } | null>;
          };
        }
      ).gpu;
      const adapter = await gpu?.requestAdapter();
      if (adapter) {
        hasWebGPU = true;
        gpuAdapterName = adapter.info?.description || adapter.info?.architecture || 'WebGPU GPU';
      }
    } catch {
      hasWebGPU = false;
    }
  }

  const deviceMemoryGb =
    nav && 'deviceMemory' in nav
      ? (nav as Navigator & { deviceMemory?: number }).deviceMemory
      : undefined;

  const isSmallOrTouchScreen = Boolean(
    win &&
      (win.innerWidth < 768 ||
        (win.matchMedia && win.matchMedia('(pointer: coarse) and (max-width: 900px)').matches))
  );

  const supportsOPFS = Boolean(nav?.storage && 'getDirectory' in nav.storage);

  return {
    hasWebGPU,
    gpuAdapterName,
    deviceMemoryGb,
    isSmallOrTouchScreen,
    supportsOPFS,
  };
}

function tryParseJsonFromLlm(raw: string): ChunkExtraction | null {
  const match = raw.match(/\{[\s\S]*\}/);
  if (!match) return null;
  try {
    const parsed = JSON.parse(match[0]);
    const validated = ChunkExtractionSchema.safeParse(parsed);
    return validated.success ? validated.data : null;
  } catch {
    return null;
  }
}

function mergeLlmExtractions(
  baseline: AnalysisRecord,
  extractions: Array<{ data: ChunkExtraction; sourceFile: string; pageNumber: number | null }>
): AnalysisRecord {
  const facts = { ...baseline.facts };
  let enforcementDetected = baseline.enforcementDetected;
  let postForeclosureResidualDebt = baseline.postForeclosureResidualDebt;
  let dontSignDocumentDetected = baseline.dontSignDocumentDetected;
  let fxDisclosureQuality = baseline.fxDisclosureQuality;

  for (const { data, sourceFile, pageNumber } of extractions) {
    const p = pageNumber ?? undefined;
    if (!facts.creditorName.value && data.creditorName) {
      facts.creditorName = makeExtractedField(data.creditorName, sourceFile, p);
    }
    if (facts.creditorType.source === 'missing' && data.creditorType !== 'unknown') {
      facts.creditorType = makeExtractedField(data.creditorType, sourceFile, p);
    }
    if (!facts.currency.value && data.currency) {
      facts.currency = makeExtractedField(data.currency, sourceFile, p);
    }
    if (!facts.loanAmountFx.value && data.loanAmountFx) {
      facts.loanAmountFx = makeExtractedField(data.loanAmountFx, sourceFile, p);
    }
    if (!facts.principalHuf.value && data.principalHuf) {
      facts.principalHuf = makeExtractedField(data.principalHuf, sourceFile, p);
    }
    if (!facts.contractDate.value && data.contractDate) {
      facts.contractDate = makeExtractedField(data.contractDate, sourceFile, p);
    }
    if (!facts.interestRatePercent.value && data.interestRatePercent) {
      facts.interestRatePercent = makeExtractedField(data.interestRatePercent, sourceFile, p);
    }
    if (!facts.termYears.value && data.termYears) {
      facts.termYears = makeExtractedField(data.termYears, sourceFile, p);
    }
    if (!facts.totalPaidHuf.value && data.totalPaidHuf) {
      facts.totalPaidHuf = makeExtractedField(data.totalPaidHuf, sourceFile, p);
    }
    if (!facts.conversionDate.value && data.conversionDate) {
      facts.conversionDate = makeExtractedField(data.conversionDate, sourceFile, p);
    }
    if (facts.settlementRefundMode.source === 'missing' && data.settlementRefundMode !== 'unknown') {
      facts.settlementRefundMode = makeExtractedField(data.settlementRefundMode, sourceFile, p);
    }
    if (facts.settlementRefundHuf.value === null && data.settlementRefundHuf !== null) {
      facts.settlementRefundHuf = makeExtractedField(data.settlementRefundHuf, sourceFile, p);
    }
    if (!facts.contractNumber.value && data.contractNumber) {
      facts.contractNumber = makeExtractedField(data.contractNumber, sourceFile, p);
    }
    if (!facts.courtCaseNumber.value && data.courtCaseNumber) {
      facts.courtCaseNumber = makeExtractedField(data.courtCaseNumber, sourceFile, p);
    }
    if (!facts.bailiffCaseNumber.value && data.bailiffCaseNumber) {
      facts.bailiffCaseNumber = makeExtractedField(data.bailiffCaseNumber, sourceFile, p);
    }
    if (data.enforcementDetected) enforcementDetected = true;
    if (data.postForeclosureResidualDebt) postForeclosureResidualDebt = true;
    if (data.dontSignDocumentDetected) dontSignDocumentDetected = true;
    if (data.fxDisclosureQuality === 'worked_example_present') {
      fxDisclosureQuality = 'worked_example_present';
    }
  }

  return {
    ...baseline,
    facts,
    enforcementDetected,
    postForeclosureResidualDebt,
    dontSignDocumentDetected,
    fxDisclosureQuality,
  };
}

async function callLocalhostOllama(
  baseUrl: string,
  modelName: string,
  chunkText: string
): Promise<ChunkExtraction | null> {
  const parsedUrl = new URL(baseUrl);
  if (parsedUrl.hostname !== 'localhost' && parsedUrl.hostname !== '127.0.0.1') {
    throw new Error('Biztonsági okból kizárólag helyi (localhost / 127.0.0.1) végpont engedélyezett.');
  }
  const endpoint = `${baseUrl.replace(/\/$/, '')}/chat/completions`;
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: modelName,
      temperature: 0,
      messages: [
        { role: 'system', content: EXTRACTION_SYSTEM_PROMPT },
        { role: 'user', content: chunkText.slice(0, 12000) },
      ],
    }),
  });
  if (!response.ok) {
    throw new Error(`Helyi Ollama/LM Studio hiba (${response.status})`);
  }
  const json = (await response.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const content = json.choices?.[0]?.message?.content ?? '';
  return tryParseJsonFromLlm(content);
}

/**
 * Unified 100% local analysis runner — reuses singleton Web Worker engine without re-downloading.
 */
export async function analyzeDocumentsLocally(params: {
  caseId: string;
  docs: UploadedDoc[];
  anonymizedFullText: string;
  selectedModelId: string;
  ollamaConfig?: { baseUrl: string; modelName: string };
  onProgress?: (p: EngineProgress) => void;
}): Promise<AnalysisRecord> {
  const { caseId, docs, anonymizedFullText, selectedModelId, ollamaConfig, onProgress } = params;

  const baseline = runDeterministicAnalysis(caseId, docs, anonymizedFullText);

  if (selectedModelId === 'deterministic') {
    onProgress?.({ stage: 'done', percent: 100, message: 'Helyi elemzés kész.' });
    return baseline;
  }

  const chunks = buildDocumentChunks(
    docs.map((d) => ({ fileName: d.fileName, pages: d.pages })),
    10000
  );

  if (selectedModelId === 'ollama-localhost') {
    const baseUrl = ollamaConfig?.baseUrl || 'http://localhost:11434/v1';
    const modelName = ollamaConfig?.modelName || 'gemma3:12b';
    const extractions: Array<{
      data: ChunkExtraction;
      sourceFile: string;
      pageNumber: number | null;
    }> = [];

    for (let i = 0; i < chunks.length; i++) {
      onProgress?.({
        stage: 'analyzing-chunk',
        percent: Math.round(((i + 1) / Math.max(1, chunks.length)) * 100),
        message: `Helyi Ollama elemzés (${i + 1}/${chunks.length})…`,
      });
      try {
        const res = await callLocalhostOllama(baseUrl, modelName, chunks[i].text);
        if (res) {
          extractions.push({
            data: res,
            sourceFile: chunks[i].sourceFile,
            pageNumber: chunks[i].pageNumber,
          });
        }
      } catch {
        break;
      }
    }
    onProgress?.({ stage: 'done', percent: 100, message: 'Kész.' });
    return {
      ...mergeLlmExtractions(baseline, extractions),
      engineUsed: extractions.length > 0 ? 'ollama' : 'deterministic',
      modelId: extractions.length > 0 ? modelName : undefined,
    };
  }

  // WebGPU Web Worker singleton path (reuses cached/loaded engine cleanly!)
  try {
    const engine = await getOrCreateWebGpuEngine(selectedModelId, (pct, msg) => {
      onProgress?.({
        stage: 'loading-model',
        percent: Math.round(pct * 0.6),
        message: msg,
      });
    });

    const extractions: Array<{
      data: ChunkExtraction;
      sourceFile: string;
      pageNumber: number | null;
    }> = [];
    for (let i = 0; i < chunks.length; i++) {
      onProgress?.({
        stage: 'analyzing-chunk',
        percent: 60 + Math.round(((i + 1) / Math.max(1, chunks.length)) * 40),
        message: `Szövegrész elemzése helyben (${i + 1}/${chunks.length})…`,
      });
      const reply = await engine.chat.completions.create({
        temperature: 0,
        max_tokens: 512,
        messages: [
          { role: 'system', content: EXTRACTION_SYSTEM_PROMPT },
          { role: 'user', content: chunks[i].text.slice(0, 8000) },
        ],
      });
      const raw = reply.choices?.[0]?.message?.content ?? '';
      const parsed = tryParseJsonFromLlm(raw);
      if (parsed) {
        extractions.push({
          data: parsed,
          sourceFile: chunks[i].sourceFile,
          pageNumber: chunks[i].pageNumber,
        });
      }
    }

    onProgress?.({ stage: 'done', percent: 100, message: 'Helyi MI elemzés kész.' });
    return {
      ...mergeLlmExtractions(baseline, extractions),
      engineUsed: 'webgpu',
      modelId: selectedModelId,
    };
  } catch {
    onProgress?.({
      stage: 'done',
      percent: 100,
      message: 'A helyi modell nem indult el — alap elemzés lefutott.',
    });
    return baseline;
  }
}
