import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Camera,
  CheckCircle2,
  Compass,
  FileText,
  FolderOpen,
  Laptop,
  LineChart,
  RotateCcw,
  Shield,
  Trash2,
  Upload,
} from 'lucide-react';
import type {
  AnalysisRecord,
  AppMode,
  CaseRecord,
  DeviceCapabilities,
  DocumentTemplateId,
  GuidedStartAnswers,
  Language,
  LoanFactSet,
  PiiEntity,
  PiiVault,
  TrackedField,
  UploadedDoc,
} from './types';
import {
  DATED_DISCLAIMER,
  LAPTOP_NOTICE,
  LAPTOP_PHONE_HINT,
  t,
} from './i18n/strings';
import {
  ALL_ACCEPTED_EXTENSIONS,
  ingestDocumentFile,
  type IngestProgress,
  type OcrController,
} from './ocr/ingest';
import {
  applyRedactions,
  createEmptyVault,
  detectHungarianPii,
} from './pii/detector';
import {
  createNewCase,
  db,
  deleteCase,
  exportCaseBundle,
  importCaseBundle,
  listCases,
  loadCaseData,
  saveCase,
  wipeAllLocalData,
  type CaseBundleExport,
} from './storage/db';
import {
  analyzeDocumentsLocally,
  checkCachedWebGpuModels,
  deleteAllCachedWebGpuModels,
  detectDeviceCapabilities,
  ensureWebGpuModelDownloaded,
  type EngineProgress,
} from './llm/engine';
import { createEmptyFactSet } from './llm/deterministic';
import { calculateRestitution } from './calculator/damages';
import { triggerBlobDownload } from './documents/exporter';
import { OnboardingWizard, type WizardScreen } from './components/OnboardingWizard';
import { ProcessProgressBar } from './components/ProcessProgressBar';
import { GuidedStartFlow } from './components/GuidedStartFlow';
import { PiiReviewStep } from './components/PiiReviewStep';
import { FactsAndCalculatorStep } from './components/FactsAndCalculatorStep';
import { DocumentsStep } from './components/DocumentsStep';
import { FxTimelineChart } from './components/FxTimelineChart';
import { CasesDrawer } from './components/CasesDrawer';

type FlowScreen = WizardScreen | 'workspace';
type WorkspaceTab = 'upload' | 'guided' | 'privacy' | 'review' | 'documents' | 'chart' | 'cases';
type EntryPath = 'upload' | 'guided';

const EMPTY_GUIDED: GuidedStartAnswers = {
  loanStatus: null,
  borrowerRole: null,
  papersHave: [],
};

export function App() {
  const [lang, setLang] = useState<Language>(() =>
    localStorage.getItem('dh_lang') === 'en' ? 'en' : 'hu'
  );
  const [mode, setMode] = useState<AppMode>(() =>
    localStorage.getItem('dh_mode') === 'lawyer' ? 'lawyer' : 'victim'
  );
  const [screen, setScreen] = useState<FlowScreen>(() =>
    localStorage.getItem('dh_wizard_done') === '1' ? 'workspace' : 'mode'
  );
  const [entryPath, setEntryPath] = useState<EntryPath>(() =>
    localStorage.getItem('dh_entry_path') === 'guided' ? 'guided' : 'upload'
  );
  const [activeTab, setActiveTab] = useState<WorkspaceTab>(() =>
    localStorage.getItem('dh_entry_path') === 'guided' ? 'guided' : 'upload'
  );

  const [cases, setCases] = useState<CaseRecord[]>([]);
  const [activeCase, setActiveCase] = useState<CaseRecord | null>(null);
  const [files, setFiles] = useState<UploadedDoc[]>([]);
  const [analysis, setAnalysis] = useState<AnalysisRecord | null>(null);

  // PII state (session-only vault, never leaves memory)
  const [rawCombinedText, setRawCombinedText] = useState('');
  const [piiEntities, setPiiEntities] = useState<PiiEntity[]>([]);
  const [piiVault, setPiiVault] = useState<PiiVault>(createEmptyVault);

  // Device & local model selection (auto-detects already-cached models!)
  const [caps, setCaps] = useState<DeviceCapabilities>({
    hasWebGPU: false,
    isSmallOrTouchScreen: false,
    supportsOPFS: false,
  });
  const [selectedModelId, setSelectedModelId] = useState<string>(
    () => localStorage.getItem('dh_model_id') || 'deterministic'
  );
  const [cachedModels, setCachedModels] = useState<string[]>([]);
  const [isCheckingModels, setIsCheckingModels] = useState(false);
  const [ollamaUrl, setOllamaUrl] = useState('http://localhost:11434/v1');
  const [ollamaModel, setOllamaModel] = useState('gemma3:12b');
  const [isPreloadingModel, setIsPreloadingModel] = useState(false);
  const [preloadProgress, setPreloadProgress] = useState<{ percent: number; text: string } | null>(
    null
  );
  const [preloadError, setPreloadError] = useState<string | null>(null);
  const preloadLockRef = useRef(false);

  // Ingestion & OCR pause/cancel state
  const [ingestProgress, setIngestProgress] = useState<IngestProgress | null>(null);
  const [isIngesting, setIsIngesting] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const pausedRef = useRef(false);
  const cancelledRef = useRef(false);

  // Analysis progress
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [engineProgress, setEngineProgress] = useState<EngineProgress | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  const ui = t(lang);

  useEffect(() => {
    localStorage.setItem('dh_lang', lang);
    document.documentElement.lang = lang;
  }, [lang]);

  useEffect(() => {
    localStorage.setItem('dh_mode', mode);
  }, [mode]);

  useEffect(() => {
    localStorage.setItem('dh_model_id', selectedModelId);
  }, [selectedModelId]);

  const refreshCachedModels = useCallback(async (forceImport = false) => {
    setIsCheckingModels(true);
    try {
      const found = await checkCachedWebGpuModels(forceImport);
      setCachedModels(found);
      // If user hasn't picked a model yet (still default 'deterministic') and a WebGPU model IS cached, auto-select it
      setSelectedModelId((prev) =>
        prev === 'deterministic' && found.length > 0 ? found[0] : prev
      );
      return found;
    } finally {
      setIsCheckingModels(false);
    }
  }, []);

  // Load device capabilities + cached models + initial case from Dexie IndexedDB
  useEffect(() => {
    let mounted = true;
    (async () => {
      const [detectedCaps, existingCases, foundCached] = await Promise.all([
        detectDeviceCapabilities(),
        listCases(),
        checkCachedWebGpuModels(false),
      ]);
      if (!mounted) return;
      setCaps(detectedCaps);
      setCachedModels(foundCached);
      if (foundCached.length > 0) {
        setSelectedModelId((prev) => (prev === 'deterministic' ? foundCached[0] : prev));
      }

      let currentList = existingCases;
      let chosen: CaseRecord;
      if (currentList.length === 0) {
        chosen = await createNewCase(
          lang === 'en' ? 'My FX Mortgage Case' : 'Devizahitel ügyem',
          mode
        );
        currentList = [chosen];
      } else {
        const lastId = localStorage.getItem('dh_active_case');
        chosen = currentList.find((c) => c.id === lastId) ?? currentList[0];
      }

      setCases(currentList);
      setActiveCase(chosen);
      localStorage.setItem('dh_active_case', chosen.id);

      const loaded = await loadCaseData(chosen.id);
      if (!mounted) return;
      setFiles(loaded.files);
      setAnalysis(loaded.analysis);

      if (loaded.files.length > 0 || loaded.analysis) {
        setScreen('workspace');
        localStorage.setItem('dh_wizard_done', '1');
      }
    })();
    return () => {
      mounted = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Re-check cached models when user explicitly opens Screen 2
  useEffect(() => {
    if (screen === 'model') {
      void refreshCachedModels(false);
    }
  }, [screen, refreshCachedModels]);

  // Recompute combined text & Hungarian PII detections whenever files or custom redactions change
  useEffect(() => {
    const combined = files
      .filter((f) => f.status === 'done')
      .map((f) => `=== DOKUMENTUM: ${f.fileName} ===\n${f.fullText}`)
      .join('\n\n');
    setRawCombinedText(combined);
    if (combined) {
      const { entities, vault } = detectHungarianPii(combined, activeCase?.customRedactions ?? []);
      setPiiEntities(entities);
      setPiiVault(vault);
    } else {
      setPiiEntities([]);
      setPiiVault(createEmptyVault());
    }
  }, [files, activeCase?.customRedactions]);

  // Download a WebGPU model ONCE (inside Web Worker, never re-downloads if already cached!)
  const handlePreloadWebGpuModel = async (modelId: string) => {
    if (preloadLockRef.current) return;
    preloadLockRef.current = true;
    setSelectedModelId(modelId);
    setPreloadError(null);
    setIsPreloadingModel(true);
    setPreloadProgress({
      percent: 2,
      text: lang === 'en' ? `Checking / downloading ${modelId}…` : `Ellenőrzés és letöltés (${modelId})…`,
    });

    try {
      await ensureWebGpuModelDownloaded(modelId, (pct, text) => {
        setPreloadProgress({ percent: pct, text });
      });
      setCachedModels((prev) => Array.from(new Set([...prev, modelId])));
      setScreen('choice');
    } catch (err) {
      setPreloadError(
        lang === 'en'
          ? `Could not download this model (${err instanceof Error ? err.message : String(err)}). You can try again or use the limited fallback below.`
          : `A modell letöltése nem sikerült (${err instanceof Error ? err.message : String(err)}). Próbálja újra, vagy lépjen tovább az alsó korlátozott móddal.`
      );
    } finally {
      preloadLockRef.current = false;
      setIsPreloadingModel(false);
      setPreloadProgress(null);
    }
  };

  // Wizard navigation helpers
  const handleSelectModeFromWizard = (nextMode: AppMode) => {
    setMode(nextMode);
    // If a local LLM is ALREADY downloaded on this machine, do NOT force re-downloading it — go straight to Screen 3!
    if (cachedModels.length > 0) {
      if (!cachedModels.includes(selectedModelId)) {
        setSelectedModelId(cachedModels[0]);
      }
      setScreen('choice');
    } else {
      setScreen('model');
    }
  };

  const handleUseAlreadyCachedModel = (modelId: string) => {
    setSelectedModelId(modelId);
    setScreen('choice');
  };

  const handleRestartWizard = () => {
    localStorage.removeItem('dh_wizard_done');
    setScreen('mode');
  };

  const handleWizardBack = () => {
    if (screen === 'model') setScreen('mode');
    else if (screen === 'choice') setScreen('model');
  };

  const enterWorkspace = (path: EntryPath) => {
    setEntryPath(path);
    setActiveTab(path === 'guided' ? 'guided' : 'upload');
    setScreen('workspace');
    localStorage.setItem('dh_wizard_done', '1');
    localStorage.setItem('dh_entry_path', path);
  };

  // Step-by-step Back button inside the final workspace screen
  const handleWorkspaceBack = () => {
    if (activeTab === 'upload' || activeTab === 'guided') {
      setScreen('choice');
      return;
    }
    if (activeTab === 'privacy') {
      setActiveTab('upload');
      return;
    }
    if (activeTab === 'review') {
      setActiveTab('privacy');
      return;
    }
    if (activeTab === 'documents') {
      if (entryPath === 'guided' && !analysis) setActiveTab('guided');
      else if (analysis) setActiveTab('review');
      else setActiveTab('upload');
      return;
    }
    if (activeTab === 'chart') {
      setActiveTab('documents');
      return;
    }
    if (activeTab === 'cases') {
      setActiveTab(entryPath === 'guided' ? 'guided' : 'upload');
    }
  };

  // Case management
  const handleSelectCase = async (caseId: string) => {
    const loaded = await loadCaseData(caseId);
    if (!loaded.caseRecord) return;
    setActiveCase(loaded.caseRecord);
    setFiles(loaded.files);
    setAnalysis(loaded.analysis);
    localStorage.setItem('dh_active_case', caseId);
    setActiveTab('upload');
  };

  const handleCreateCase = async (title: string) => {
    const created = await createNewCase(title, mode);
    const updatedList = await listCases();
    setCases(updatedList);
    setActiveCase(created);
    setFiles([]);
    setAnalysis(null);
    localStorage.setItem('dh_active_case', created.id);
    setActiveTab('upload');
  };

  const handleDeleteCase = async (caseId: string) => {
    await deleteCase(caseId);
    const remaining = await listCases();
    if (remaining.length === 0) {
      await handleCreateCase(lang === 'en' ? 'My FX Mortgage Case' : 'Devizahitel ügyem');
      return;
    }
    setCases(remaining);
    if (activeCase?.id === caseId) {
      await handleSelectCase(remaining[0].id);
    }
  };

  const handleExportBundle = async (caseId: string) => {
    const bundle = await exportCaseBundle(caseId);
    triggerBlobDownload(
      new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json' }),
      `devizahitel-backup-${caseId}.json`
    );
  };

  const handleImportBundle = async (file: File) => {
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as CaseBundleExport;
      const imported = await importCaseBundle(parsed);
      const updated = await listCases();
      setCases(updated);
      await handleSelectCase(imported.id);
      setStatusNotice(lang === 'en' ? 'Case imported locally.' : 'Ügy sikeresen betöltve helyben.');
    } catch (err) {
      setStatusNotice(err instanceof Error ? err.message : String(err));
    }
  };

  const handleWipeAll = async () => {
    if (!window.confirm(ui.wipeConfirm)) return;
    await wipeAllLocalData();
    const fresh = await createNewCase(
      lang === 'en' ? 'My FX Mortgage Case' : 'Devizahitel ügyem',
      mode
    );
    setCases([fresh]);
    setActiveCase(fresh);
    setFiles([]);
    setAnalysis(null);
    setRawCombinedText('');
    setPiiEntities([]);
    setPiiVault(createEmptyVault());
    setScreen('mode');
    setActiveTab('upload');
    setStatusNotice(
      lang === 'en'
        ? 'All local data wiped from this browser.'
        : 'Az összes helyi adat törölve lett ebből a böngészőből.'
    );
  };

  const handleDeleteCachedModels = async () => {
    const count = await deleteAllCachedWebGpuModels();
    setCachedModels([]);
    setSelectedModelId('deterministic');
    setStatusNotice(
      lang === 'en'
        ? `Deleted downloaded model cache (${count}).`
        : `Letöltött modellek törölve (${count}).`
    );
  };

  // Safe local file upload + OCR queue with Pause/Resume/Cancel
  const handleFilesSelected = async (fileList: FileList | File[]) => {
    if (!activeCase) return;
    const incoming = Array.from(fileList);
    if (incoming.length === 0) return;

    pausedRef.current = false;
    cancelledRef.current = false;
    setIsPaused(false);
    setIsIngesting(true);

    const controller: OcrController = {
      isPaused: () => pausedRef.current,
      isCancelled: () => cancelledRef.current,
      waitWhilePaused: async () => {
        while (pausedRef.current && !cancelledRef.current) {
          await new Promise((r) => setTimeout(r, 150));
        }
      },
    };

    try {
      for (const file of incoming) {
        if (cancelledRef.current) break;
        const doc = await ingestDocumentFile(file, activeCase.id, {
          controller,
          onProgress: (p) => setIngestProgress(p),
        });
        await db.files.put(doc);
        setFiles((prev) => [...prev, doc]);
      }
    } finally {
      setIsIngesting(false);
      setIngestProgress(null);
    }
  };

  const handleRemoveFile = async (docId: string) => {
    await db.files.delete(docId);
    setFiles((prev) => prev.filter((f) => f.id !== docId));
  };

  const handleRunAnalysis = async () => {
    if (!activeCase || files.length === 0) return;
    setIsAnalyzing(true);
    try {
      const anonymized = applyRedactions(rawCombinedText, piiEntities);
      const result = await analyzeDocumentsLocally({
        caseId: activeCase.id,
        docs: files.filter((f) => f.status === 'done'),
        anonymizedFullText: anonymized,
        selectedModelId,
        ollamaConfig: { baseUrl: ollamaUrl, modelName: ollamaModel },
        onProgress: (p) => setEngineProgress(p),
      });

      if (activeCase.guidedAnswers?.borrowerRole && result.facts.borrowerRole.source === 'missing') {
        result.facts.borrowerRole = {
          value: activeCase.guidedAnswers.borrowerRole,
          source: 'user',
          confirmed: true,
        };
      }
      if (
        activeCase.guidedAnswers?.loanStatus === 'assigned_to_collector' &&
        result.facts.creditorType.source === 'missing'
      ) {
        result.facts.creditorType = {
          value: 'debt_collector',
          source: 'user',
          confirmed: true,
        };
      }

      await db.analyses.put(result);
      const updatedCase: CaseRecord = { ...activeCase, status: 'analyzed' };
      await saveCase(updatedCase);
      setActiveCase(updatedCase);
      setCases(await listCases());
      setAnalysis(result);
      setActiveTab('review');
    } finally {
      setIsAnalyzing(false);
      setEngineProgress(null);
    }
  };

  const handleUpdateFact = <K extends keyof LoanFactSet>(
    key: K,
    next: TrackedField<LoanFactSet[K]['value']>
  ) => {
    if (!analysis) return;
    const updated: AnalysisRecord = {
      ...analysis,
      facts: {
        ...analysis.facts,
        [key]: next,
      },
    };
    setAnalysis(updated);
    void db.analyses.put(updated);
  };

  const handleConfirmAllExtracted = () => {
    if (!analysis) return;
    const nextFacts = { ...analysis.facts };
    (Object.keys(nextFacts) as Array<keyof LoanFactSet>).forEach((k) => {
      const f = nextFacts[k];
      if (f.source === 'extracted' && f.value !== null && f.value !== '') {
        // @ts-expect-error narrowing generic tracked field map
        nextFacts[k] = { ...f, confirmed: true };
      }
    });
    const updated: AnalysisRecord = { ...analysis, facts: nextFacts };
    setAnalysis(updated);
    void db.analyses.put(updated);
  };

  const handleUpdateLawyerNote = (findingId: string, note: string) => {
    if (!analysis) return;
    const updated: AnalysisRecord = {
      ...analysis,
      findings: analysis.findings.map((f) => (f.id === findingId ? { ...f, lawyerNote: note } : f)),
    };
    setAnalysis(updated);
    void db.analyses.put(updated);
  };

  const handleGuidedChange = async (next: GuidedStartAnswers) => {
    if (!activeCase) return;
    const updatedCase: CaseRecord = { ...activeCase, guidedAnswers: next };
    setActiveCase(updatedCase);
    await saveCase(updatedCase);

    if (analysis) {
      const nextFacts = { ...analysis.facts };
      if (next.borrowerRole) {
        nextFacts.borrowerRole = { value: next.borrowerRole, source: 'user', confirmed: true };
      }
      if (next.loanStatus === 'assigned_to_collector') {
        nextFacts.creditorType = { value: 'debt_collector', source: 'user', confirmed: true };
      }
      const nextAnalysis = { ...analysis, facts: nextFacts };
      setAnalysis(nextAnalysis);
      await db.analyses.put(nextAnalysis);
    }
  };

  const handleCustomRedactionAdd = async (term: string) => {
    if (!activeCase) return;
    const nextList = Array.from(new Set([...activeCase.customRedactions, term]));
    const updated = { ...activeCase, customRedactions: nextList };
    setActiveCase(updated);
    await saveCase(updated);
  };

  const handleCustomRedactionRemove = async (term: string) => {
    if (!activeCase) return;
    const nextList = activeCase.customRedactions.filter((x) => x !== term);
    const updated = { ...activeCase, customRedactions: nextList };
    setActiveCase(updated);
    await saveCase(updated);
  };

  const handleUpdateLocalApplicant = async (next: NonNullable<CaseRecord['localApplicant']>) => {
    if (!activeCase) return;
    const updated = { ...activeCase, localApplicant: next };
    setActiveCase(updated);
    await saveCase(updated);
  };

  const handleRecordGenerated = async (doc: {
    templateId: DocumentTemplateId;
    title: string;
    contentText: string;
    includesAiText: boolean;
    deAnonymized: boolean;
    sourceFormCitation: string;
  }) => {
    if (!activeCase) return;
    await db.documents.put({
      id: `gen-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      caseId: activeCase.id,
      createdAt: new Date().toISOString(),
      ...doc,
    });
    const updated = { ...activeCase, status: 'documents_ready' as const };
    setActiveCase(updated);
    await saveCase(updated);
    setCases(await listCases());
  };

  const calc = useMemo(
    () => calculateRestitution(analysis?.facts ?? createEmptyFactSet()),
    [analysis]
  );

  const workspaceSteps: Array<{
    id: WorkspaceTab;
    label: string;
    icon: typeof Upload;
    disabled?: boolean;
  }> =
    entryPath === 'guided' && files.length === 0
      ? [
          { id: 'guided', label: lang === 'en' ? '1. Questions' : '1. Kérdések', icon: Compass },
          { id: 'documents', label: lang === 'en' ? '2. Forms' : '2. Nyomtatványok', icon: FileText },
          { id: 'chart', label: lang === 'en' ? '3. FX rates' : '3. Árfolyamok', icon: LineChart },
          { id: 'upload', label: lang === 'en' ? 'Upload papers' : 'Papírok feltöltése', icon: Upload },
        ]
      : [
          { id: 'upload', label: lang === 'en' ? '1. Papers' : '1. Papírok', icon: Upload },
          {
            id: 'privacy',
            label:
              mode === 'lawyer'
                ? lang === 'en'
                  ? '2. PII'
                  : '2. Személyes adatok (PII)'
                : lang === 'en'
                  ? '2. Privacy'
                  : '2. Személyes adatok',
            icon: Shield,
            disabled: files.length === 0,
          },
          {
            id: 'review',
            label: lang === 'en' ? '3. Data & amount' : '3. Adatok és összeg',
            icon: CheckCircle2,
            disabled: !analysis,
          },
          { id: 'documents', label: lang === 'en' ? '4. Forms' : '4. Nyomtatványok', icon: FileText },
          { id: 'chart', label: lang === 'en' ? '5. FX rates' : '5. Árfolyamok', icon: LineChart },
        ];

  return (
    <div className="min-h-screen bg-[#faf7f2] text-[#14171f] flex flex-col">
      {/* MOBILE / PHONE-FIRST NOTICE — Shown FIRST on small/touch screens (P2.3) */}
      {caps.isSmallOrTouchScreen && (
        <div
          className="no-print bg-[#fffbeb] px-4 py-3 text-xs text-[#78350f]"
          data-testid="mobile-laptop-notice"
        >
          <div className="mx-auto flex max-w-5xl items-start gap-2.5">
            <Laptop className="mt-0.5 h-4 w-4 shrink-0 text-[#b45309]" />
            <div>
              <p className="font-bold">{LAPTOP_NOTICE[lang]}</p>
              <p className="mt-0.5">{LAPTOP_PHONE_HINT[lang]}</p>
            </div>
          </div>
        </div>
      )}

      {/* CALM, BORDERLESS HEADER */}
      <header className="no-print sticky top-0 z-30 bg-[#faf7f2]/95 shadow-[0_2px_16px_rgba(20,23,31,0.05)] backdrop-blur">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <button
            type="button"
            onClick={handleRestartWizard}
            className="flex items-center gap-2.5 text-left"
          >
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#1a47c4] text-white font-extrabold text-xs">
              DH
            </div>
            <span className="text-base font-extrabold tracking-tight text-[#14171f]">
              {ui.appName}
            </span>
          </button>

          <div className="flex flex-wrap items-center gap-2">
            {screen === 'workspace' && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setEntryPath('guided');
                    setActiveTab('guided');
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                    activeTab === 'guided'
                      ? 'bg-[#0f8a5f] text-white'
                      : 'bg-[#ecf7f1] text-[#0f8a5f] hover:bg-[#d9f0e4]'
                  }`}
                  data-testid="header-guided-btn"
                >
                  <Compass className="h-3.5 w-3.5" />
                  {ui.guidedButtonShort}
                </button>

                {/* Simple / Detailed mode switch — never triggers re-download */}
                <div className="inline-flex rounded-full bg-[#f3ede2] p-0.5 text-xs">
                  <button
                    type="button"
                    onClick={() => setMode('victim')}
                    className={`rounded-full px-2.5 py-1 font-semibold transition ${
                      mode === 'victim' ? 'bg-[#1a47c4] text-white' : 'text-[#555e70]'
                    }`}
                    data-testid="mode-victim-btn"
                  >
                    {lang === 'en' ? 'Simple' : 'Egyszerű'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setMode('lawyer')}
                    className={`rounded-full px-2.5 py-1 font-semibold transition ${
                      mode === 'lawyer' ? 'bg-[#1a47c4] text-white' : 'text-[#555e70]'
                    }`}
                    data-testid="mode-lawyer-btn"
                  >
                    {lang === 'en' ? 'Detailed' : 'Bonyolult'}
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => setActiveTab(activeTab === 'cases' ? 'upload' : 'cases')}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition ${
                    activeTab === 'cases'
                      ? 'bg-[#14171f] text-white'
                      : 'bg-[#f3ede2] text-[#555e70] hover:text-[#14171f]'
                  }`}
                  data-testid="nav-cases"
                >
                  <FolderOpen className="h-3.5 w-3.5" />
                  {lang === 'en' ? 'Cases' : 'Ügyek'}
                </button>

                <button
                  type="button"
                  onClick={handleRestartWizard}
                  className="inline-flex items-center gap-1 rounded-full bg-[#f3ede2] px-3 py-1.5 text-xs font-medium text-[#555e70] hover:bg-[#e9e0d0] hover:text-[#14171f]"
                  data-testid="header-restart-btn"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  {lang === 'en' ? 'Restart' : 'Újrakezdés'}
                </button>
              </>
            )}

            <div className="inline-flex rounded-full bg-[#f3ede2] p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setLang('hu')}
                className={`rounded-full px-2.5 py-1 font-bold ${
                  lang === 'hu' ? 'bg-[#14171f] text-white' : 'text-[#555e70]'
                }`}
                data-testid="lang-hu-btn"
              >
                HU
              </button>
              <button
                type="button"
                onClick={() => setLang('en')}
                className={`rounded-full px-2.5 py-1 font-bold ${
                  lang === 'en' ? 'bg-[#14171f] text-white' : 'text-[#555e70]'
                }`}
                data-testid="lang-en-btn"
              >
                EN
              </button>
            </div>
          </div>
        </div>

        {/* Clean numbered step bar ONLY on Screen 4 (Final Workspace) */}
        {screen === 'workspace' && (
          <nav className="bg-[#f3ede2]/80">
            <div className="mx-auto flex max-w-5xl items-center justify-between gap-2 overflow-x-auto px-4 py-2">
              <button
                type="button"
                onClick={handleWorkspaceBack}
                className="inline-flex shrink-0 items-center gap-1 rounded-full bg-white px-3.5 py-1.5 text-xs font-semibold text-[#14171f] shadow-xs hover:bg-[#faf7f2]"
                data-testid="workspace-back-btn"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                {lang === 'en' ? 'Back' : 'Vissza'}
              </button>

              <div className="flex items-center gap-1 text-xs font-semibold">
                {workspaceSteps.map((step) => {
                  const Icon = step.icon;
                  const active = activeTab === step.id;
                  return (
                    <button
                      key={step.id}
                      type="button"
                      disabled={step.disabled}
                      onClick={() => setActiveTab(step.id)}
                      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 transition ${
                        active
                          ? 'bg-[#1a47c4] text-white shadow-xs'
                          : 'text-[#555e70] hover:bg-white hover:text-[#14171f] disabled:opacity-35'
                      }`}
                      data-testid={`nav-${step.id}`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      {step.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </nav>
        )}
      </header>

      {/* MAIN CONTENT */}
      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col px-4 py-6">
        {statusNotice && (
          <div className="no-print mb-5 flex items-center justify-between rounded-2xl bg-[#edf3ff] px-4 py-2.5 text-xs font-medium text-[#1a47c4]">
            <span>{statusNotice}</span>
            <button type="button" onClick={() => setStatusNotice(null)} className="font-bold">
              ×
            </button>
          </div>
        )}

        {/* GLOBAL LOCAL ANALYSIS PROGRESS BANNER — visible on ANY screen with Done % + Remaining % */}
        {isAnalyzing && (
          <div className="no-print mb-5">
            <ProcessProgressBar
              lang={lang}
              title={
                lang === 'en'
                  ? 'Local document analysis in progress'
                  : 'Helyi dokumentumelemzés folyamatban'
              }
              detail={
                engineProgress?.message ||
                (lang === 'en' ? 'Reading pages locally…' : 'Oldalak feldolgozása helyben…')
              }
              percent={engineProgress?.percent ?? 10}
              testId="analysis-progress-bar"
            />
          </div>
        )}

        {/* SCREENS 1–3: CALM ONBOARDING WIZARD */}
        {screen !== 'workspace' && (
          <OnboardingWizard
            screen={screen}
            lang={lang}
            mode={mode}
            caps={caps}
            selectedModelId={selectedModelId}
            cachedModels={cachedModels}
            isCheckingModels={isCheckingModels}
            ollamaUrl={ollamaUrl}
            ollamaModel={ollamaModel}
            isPreloadingModel={isPreloadingModel}
            preloadProgress={preloadProgress}
            preloadError={preloadError}
            onSelectMode={handleSelectModeFromWizard}
            onSelectModel={(modelId) => setSelectedModelId(modelId)}
            onUseAlreadyCachedModel={handleUseAlreadyCachedModel}
            onPreloadWebGpuModel={handlePreloadWebGpuModel}
            onChangeOllama={(u, m) => {
              setOllamaUrl(u);
              setOllamaModel(m);
            }}
            onDeleteCachedModels={() => void handleDeleteCachedModels()}
            onAdvanceFromModel={() => setScreen('choice')}
            onOpenModelScreen={() => setScreen('model')}
            onBack={handleWizardBack}
            onRestart={handleRestartWizard}
            onChooseNoPapers={() => enterWorkspace('guided')}
            onChooseUpload={() => enterWorkspace('upload')}
          />
        )}

        {/* SCREEN 4: FINAL WORKSPACE WITH CLEAR STEPS */}
        {screen === 'workspace' && (
          <div className="space-y-6" data-testid="workspace-screen">
            {/* STEP 1: UPLOAD PAPERS */}
            {activeTab === 'upload' && (
              <div className="mx-auto w-full max-w-3xl space-y-5">
                <div className="rounded-3xl bg-white p-6 sm:p-8 shadow-[0_4px_24px_rgba(20,23,31,0.06)] space-y-5">
                  <div>
                    <h1 className="text-2xl font-extrabold tracking-tight text-[#14171f]">
                      {ui.uploadTitle}
                    </h1>
                    <p className="mt-1 text-sm text-[#555e70]">{ui.uploadPrimaryHint}</p>
                  </div>

                  <label
                    className="flex cursor-pointer flex-col items-center justify-center rounded-2xl bg-[#edf3ff]/70 px-6 py-12 text-center transition hover:bg-[#edf3ff]"
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      e.preventDefault();
                      if (e.dataTransfer.files.length > 0) {
                        void handleFilesSelected(e.dataTransfer.files);
                      }
                    }}
                  >
                    <Upload className="h-9 w-9 text-[#1a47c4]" />
                    <p className="mt-3 text-base font-bold text-[#14171f]">{ui.uploadDropPrompt}</p>
                    <p className="mt-1 text-xs text-[#555e70]">PDF, TXT, EML, MSG, HTML</p>
                    <input
                      type="file"
                      multiple
                      accept={ALL_ACCEPTED_EXTENSIONS.join(',')}
                      className="hidden"
                      data-testid="file-upload-input"
                      onChange={(e) => {
                        if (e.target.files && e.target.files.length > 0) {
                          void handleFilesSelected(e.target.files);
                          e.target.value = '';
                        }
                      }}
                    />
                  </label>

                  {/* Photo backup note */}
                  <div className="rounded-2xl bg-[#fffbeb] p-4 text-xs text-[#78350f] flex items-start gap-2.5">
                    <Camera className="mt-0.5 h-4 w-4 shrink-0 text-[#b45309]" />
                    <div>
                      <p className="font-bold">{ui.uploadPhotoBackupLabel}</p>
                      <p className="mt-0.5">{ui.uploadPhotoWarning}</p>
                    </div>
                  </div>

                  {/* Live Digital PDF / Local OCR Progress disclosing Done % AND Remaining % */}
                  {isIngesting && ingestProgress && (
                    <ProcessProgressBar
                      lang={lang}
                      title={
                        ingestProgress.stage === 'local-ocr'
                          ? lang === 'en'
                            ? `Local OCR reading (${ingestProgress.pageNumber}/${ingestProgress.totalPages})`
                            : `Szöveg kiolvasása helyben (${ingestProgress.pageNumber}/${ingestProgress.totalPages}. oldal)`
                          : lang === 'en'
                            ? `Reading digital PDF (${ingestProgress.pageNumber}/${ingestProgress.totalPages})`
                            : `Digitális PDF beolvasása (${ingestProgress.pageNumber}/${ingestProgress.totalPages}. oldal)`
                      }
                      detail={ingestProgress.fileName}
                      percent={ingestProgress.percent}
                      canControl
                      isPaused={isPaused}
                      onTogglePause={() => {
                        pausedRef.current = !pausedRef.current;
                        setIsPaused(pausedRef.current);
                      }}
                      onCancel={() => {
                        cancelledRef.current = true;
                        pausedRef.current = false;
                        setIsPaused(false);
                      }}
                      testId="ocr-progress-bar"
                    />
                  )}

                  {/* File Queue */}
                  {files.length > 0 && (
                    <div className="space-y-3 pt-2">
                      <ul className="space-y-2">
                        {files.map((f) => (
                          <li
                            key={f.id}
                            className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-[#faf7f2] px-4 py-3 text-sm"
                          >
                            <div>
                              <p className="font-semibold text-[#14171f]">
                                {f.fileName}{' '}
                                {f.isPhotoBackup && (
                                  <span className="ml-1 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-900">
                                    {lang === 'en' ? 'Photo' : 'Fotó'}
                                  </span>
                                )}
                              </p>
                              <p className="text-xs text-[#555e70]">
                                {f.pageCount} {lang === 'en' ? 'page(s)' : 'oldal'} •{' '}
                                {f.status === 'error'
                                  ? f.errorMessage
                                  : lang === 'en'
                                    ? 'Read locally'
                                    : 'Helyben kiolvasva'}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => void handleRemoveFile(f.id)}
                              className="rounded-xl p-1.5 text-[#555e70] hover:bg-rose-50 hover:text-rose-700"
                              aria-label={`Remove ${f.fileName}`}
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </li>
                        ))}
                      </ul>

                      <div className="flex justify-end">
                        <button
                          type="button"
                          onClick={() => setActiveTab('privacy')}
                          className="rounded-2xl bg-[#1a47c4] px-6 py-3 text-sm font-bold text-white shadow-sm hover:bg-[#153aa3]"
                          data-testid="proceed-privacy-btn"
                        >
                          {lang === 'en'
                            ? 'Next: Hide personal details →'
                            : 'Tovább: Személyes adatok elrejtése →'}
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {engineProgress && isAnalyzing && (
                  <div className="rounded-2xl bg-[#edf3ff] p-4 text-xs font-semibold text-[#1a47c4]">
                    {engineProgress.message} ({engineProgress.percent}%)
                  </div>
                )}
              </div>
            )}

            {/* GUIDED START WITHOUT DOCUMENTS */}
            {activeTab === 'guided' && activeCase && (
              <GuidedStartFlow
                lang={lang}
                answers={activeCase.guidedAnswers ?? EMPTY_GUIDED}
                onChange={(next) => void handleGuidedChange(next)}
                onBackToUpload={() => {
                  setEntryPath('upload');
                  setActiveTab('upload');
                }}
                onGoToDocuments={() => setActiveTab('documents')}
              />
            )}

            {/* STEP 2: PII / PERSONAL DATA MASKING */}
            {activeTab === 'privacy' && activeCase && (
              <PiiReviewStep
                lang={lang}
                mode={mode}
                rawText={rawCombinedText}
                entities={piiEntities}
                customRedactions={activeCase.customRedactions}
                onToggleEntity={(id) =>
                  setPiiEntities((prev) =>
                    prev.map((e) => (e.id === id ? { ...e, redacted: !e.redacted } : e))
                  )
                }
                onSetAllRedacted={(redacted) =>
                  setPiiEntities((prev) => prev.map((e) => ({ ...e, redacted })))
                }
                onAddCustomRedaction={(term) => void handleCustomRedactionAdd(term)}
                onRemoveCustomRedaction={(term) => void handleCustomRedactionRemove(term)}
                onEditRawText={(nextText) => {
                  setRawCombinedText(nextText);
                  const { entities, vault } = detectHungarianPii(
                    nextText,
                    activeCase.customRedactions
                  );
                  setPiiEntities(entities);
                  setPiiVault(vault);
                }}
                onProceedToAnalyze={() => void handleRunAnalysis()}
                isAnalyzing={isAnalyzing}
              />
            )}

            {/* STEP 3: DATA CONFIRMATION, 3 AMOUNTS & FINDINGS */}
            {activeTab === 'review' && analysis && (
              <FactsAndCalculatorStep
                lang={lang}
                mode={mode}
                analysis={analysis}
                calc={calc}
                onUpdateFact={handleUpdateFact}
                onConfirmAllExtracted={handleConfirmAllExtracted}
                onUpdateLawyerNote={handleUpdateLawyerNote}
                onGoToDocuments={() => setActiveTab('documents')}
              />
            )}

            {/* STEP 4: OFFICIAL FORMS & BKFSZ LINKS */}
            {activeTab === 'documents' && activeCase && (
              <DocumentsStep
                lang={lang}
                mode={mode}
                caseRecord={activeCase}
                analysis={analysis}
                calc={calc}
                uploadedDocs={files}
                vault={piiVault}
                onUpdateLocalApplicant={(next) => void handleUpdateLocalApplicant(next)}
                onRecordGenerated={(doc) => void handleRecordGenerated(doc)}
              />
            )}

            {/* STEP 5: HISTORICAL MNB FX RATES & MILESTONES */}
            {activeTab === 'chart' && (
              <FxTimelineChart
                lang={lang}
                contractDate={analysis?.facts.contractDate.value ?? null}
              />
            )}

            {/* CASES & WIPE ALL LOCAL DATA */}
            {activeTab === 'cases' && activeCase && (
              <CasesDrawer
                lang={lang}
                cases={cases}
                activeCaseId={activeCase.id}
                onSelectCase={(id) => void handleSelectCase(id)}
                onCreateCase={(title) => void handleCreateCase(title)}
                onDeleteCase={(id) => void handleDeleteCase(id)}
                onExportBundle={(id) => void handleExportBundle(id)}
                onImportBundle={(f) => void handleImportBundle(f)}
                onWipeAllData={() => void handleWipeAll()}
              />
            )}
          </div>
        )}
      </main>

      {/* PERSISTENT DATED DECEMBER 2026 LEGAL DISCLAIMER ON EVERY SCREEN (ZERO BORDERS) */}
      <footer
        className="no-print mt-auto bg-[#f3ede2] px-4 py-4"
        data-testid="dated-law-disclaimer"
      >
        <div className="mx-auto max-w-5xl space-y-1 text-xs text-[#555e70]">
          <p className="font-semibold text-[#14171f]">{DATED_DISCLAIMER.hu}</p>
          <p>{DATED_DISCLAIMER.en}</p>
        </div>
      </footer>
    </div>
  );
}
