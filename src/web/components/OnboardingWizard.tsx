import { useState } from 'react';
import {
 ArrowLeft,
 ArrowRight,
 CheckCircle2,
 Compass,
 Cpu,
 Download,
 FileUp,
 RotateCcw,
 Scale,
 Trash2,
 User,
 Zap,
} from 'lucide-react';
import type { AppMode, DeviceCapabilities, Language } from '../types';
import { LAPTOP_NOTICE, LAPTOP_PHONE_HINT } from '../i18n/strings';
import { ProcessProgressBar } from './ProcessProgressBar';

export type WizardScreen = 'mode' | 'model' | 'choice';

const GEMMA4_ID = 'gemma-4-E2B-it-q4f16_1-MLC';
const MINISTRAL3_ID = 'Ministral-3-3B-Instruct-2512-BF16-q4f16_1-MLC';

function friendlyModelName(modelId: string, lang: Language): string {
 if (modelId === GEMMA4_ID) return 'Gemma 4';
 if (modelId === MINISTRAL3_ID) return 'Ministral 3';
 if (modelId === 'ollama-localhost') return 'Ollama (localhost)';
 return lang === 'en' ? 'Basic offline mode (limited)' : 'Alap mód (korlátozott)';
}

interface Props {
 screen: WizardScreen;
 lang: Language;
 mode: AppMode;
 caps: DeviceCapabilities;
 selectedModelId: string;
 cachedModels: string[];
 isCheckingModels: boolean;
 ollamaUrl: string;
 ollamaModel: string;
 isPreloadingModel: boolean;
 preloadProgress: { percent: number; text: string } | null;
 preloadError: string | null;
 onSelectMode: (mode: AppMode) => void;
 onSelectModel: (modelId: string) => void;
 onUseAlreadyCachedModel: (modelId: string) => void;
 onPreloadWebGpuModel: (modelId: string) => Promise<void>;
 onChangeOllama: (url: string, model: string) => void;
 onDeleteCachedModels: () => void;
 onAdvanceFromModel: () => void;
 onOpenModelScreen: () => void;
 onBack: () => void;
 onRestart: () => void;
 onChooseNoPapers: () => void;
 onChooseUpload: () => void;
}

export function OnboardingWizard({
 screen,
 lang,
 mode,
 caps,
 selectedModelId,
 cachedModels,
 isCheckingModels,
 ollamaUrl,
 ollamaModel,
 isPreloadingModel,
 preloadProgress,
 preloadError,
 onSelectMode,
 onSelectModel,
 onUseAlreadyCachedModel,
 onPreloadWebGpuModel,
 onChangeOllama,
 onDeleteCachedModels,
 onAdvanceFromModel,
 onOpenModelScreen,
 onBack,
 onRestart,
 onChooseNoPapers,
 onChooseUpload,
}: Props) {
 const [showOllama, setShowOllama] = useState(false);

 const stepIndex = screen === 'mode' ? 1 : screen === 'model' ? 2 : 3;
 const gemmaCached = cachedModels.includes(GEMMA4_ID);
 const ministralCached = cachedModels.includes(MINISTRAL3_ID);
 const hasAnyCached = cachedModels.length > 0;

 return (
 <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col justify-center py-6 sm:py-10">
 {/* Subtle 3-dot progress bar + Back & Restart */}
 <div className="mb-8 flex items-center justify-between">
 {screen !== 'mode' ? (
 <button
 type="button"
 onClick={onBack}
 className="inline-flex items-center gap-1.5 rounded-full bg-[#f3ede2] px-3.5 py-1.5 text-sm font-medium text-[#14171f] transition hover:bg-[#e9e0d0]"
 data-testid="wizard-back-btn"
 >
 <ArrowLeft className="h-4 w-4"/>
 {lang === 'en' ? 'Back' : 'Vissza'}
 </button>
 ) : (
 <div />
 )}

 <div className="flex items-center gap-2"aria-label={`Step ${stepIndex} of 3`}>
 {[1, 2, 3].map((n) => (
 <span
 key={n}
 className={`h-2 rounded-full transition-all ${
 n === stepIndex
 ? 'w-8 bg-[#1a47c4]'
 : n < stepIndex
 ? 'w-2.5 bg-[#0f8a5f]'
 : 'w-2.5 bg-[#14171f]/15'
 }`}
 />
 ))}
 </div>

 <div className="flex items-center gap-2.5">
 <span className="text-xs font-medium text-[#555e70]">{stepIndex} / 3</span>
 {screen !== 'mode' && (
 <button
 type="button"
 onClick={onRestart}
 className="inline-flex items-center gap-1 rounded-full bg-[#f3ede2] px-3 py-1.5 text-xs font-medium text-[#555e70] transition hover:bg-[#e9e0d0] hover:text-[#14171f]"
 data-testid="wizard-restart-btn"
 >
 <RotateCcw className="h-3.5 w-3.5"/>
 {lang === 'en' ? 'Restart' : 'Újrakezdés'}
 </button>
 )}
 </div>
 </div>

 {/* ================================================================
 SCREEN 1: EGYSZERŰ / BONYOLULT (MODE SELECTION)
 ================================================================ */}
 {screen === 'mode' && (
 <div className="space-y-8 text-center"data-testid="wizard-screen-mode">
 <div className="space-y-3">
 {hasAnyCached && (
 <div
 className="mx-auto inline-flex items-center gap-1.5 rounded-full bg-[#ecf7f1] px-3.5 py-1.5 text-xs font-semibold text-[#0f8a5f]"
 data-testid="cached-model-detected-pill"
 >
 <CheckCircle2 className="h-3.5 w-3.5"/>
 {lang === 'en'
 ?`Already downloaded on this laptop: ${cachedModels.map((id) => friendlyModelName(id, lang)).join(', ')}`
 :`Már letöltve a gépén: ${cachedModels.map((id) => friendlyModelName(id, lang)).join(', ')}`}
 </div>
 )}
 <h1 className="text-3xl font-extrabold tracking-tight text-[#14171f] sm:text-4xl">
 {lang === 'en' ? 'How would you like to use this?' : 'Hogyan szeretné használni?'}
 </h1>
 <p className="mx-auto max-w-xl text-base text-[#555e70]">
 {lang === 'en'
 ? 'Everything stays on your own computer — free, private, nothing is ever uploaded.'
 : 'Minden a saját gépén marad — ingyenes, biztonságos, semmit nem töltünk fel az internetre.'}
 </p>
 </div>

 <div className="grid gap-5 sm:grid-cols-2 text-left">
 <button
 type="button"
 onClick={() => onSelectMode('victim')}
 className="group flex flex-col justify-between rounded-3xl bg-white p-7 shadow-[0_4px_24px_rgba(20,23,31,0.06)] transition hover:-translate-y-0.5 hover:shadow-[0_12px_32px_rgba(26,71,196,0.14)]"
 data-testid="wizard-mode-simple"
 >
 <div className="space-y-4">
 <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#edf3ff] text-[#1a47c4]">
 <User className="h-6 w-6"/>
 </div>
 <div>
 <h2 className="text-2xl font-extrabold text-[#14171f]">
 {lang === 'en' ? 'Simple' : 'Egyszerű'}
 </h2>
 <p className="mt-0.5 text-xs font-semibold uppercase tracking-wide text-[#1a47c4]">
 {lang === 'en' ? 'For borrowers' : 'Károsultaknak'}
 </p>
 </div>
 <p className="text-sm leading-relaxed text-[#555e70]">
 {lang === 'en'
 ? 'Plain language, step by step, no legal or technical jargon. Check your loan papers, see what you paid, and get the right official forms.'
 : 'Érthető, hétköznapi nyelven, lépésről lépésre. Nézze át a hitelpapírjait, lássa, mennyit fizetett, és kapja meg a megfelelő hivatalos űrlapokat.'}
 </p>
 </div>
 <div className="mt-6 inline-flex items-center gap-1.5 text-sm font-bold text-[#1a47c4] group-hover:translate-x-1 transition">
 {lang === 'en' ? 'Choose Simple' : 'Egyszerű mód választása'}
 <ArrowRight className="h-4 w-4"/>
 </div>
 </button>

 <button
 type="button"
 onClick={() => onSelectMode('lawyer')}
 className="group flex flex-col justify-between rounded-3xl bg-white p-7 shadow-[0_4px_24px_rgba(20,23,31,0.06)] transition hover:-translate-y-0.5 hover:shadow-[0_12px_32px_rgba(20,23,31,0.12)]"
 data-testid="wizard-mode-complex"
 >
 <div className="space-y-4">
 <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#f3ede2] text-[#14171f]">
 <Scale className="h-6 w-6"/>
 </div>
 <div>
 <h2 className="text-2xl font-extrabold text-[#14171f]">
 {lang === 'en' ? 'Detailed' : 'Bonyolult'}
 </h2>
 <p className="mt-0.5 text-xs font-semibold uppercase tracking-wide text-[#555e70]">
 {lang === 'en' ? 'For lawyers & experts' : 'Ügyvédeknek és szakértőknek'}
 </p>
 </div>
 <p className="text-sm leading-relaxed text-[#555e70]">
 {lang === 'en'
 ? 'Full clause-by-clause evidence table, CJEU & Kúria citation matrix, pending referrals watchlist, Keresetlevél form, CSV/JSON export, and multi-case workspace.'
 : 'Teljes záradék-táblázat, EUB és Kúria hivatkozási mátrix, folyamatban lévő ügyek figyelése, Keresetlevél nyomtatvány, CSV/JSON export és több ügy kezelése.'}
 </p>
 </div>
 <div className="mt-6 inline-flex items-center gap-1.5 text-sm font-bold text-[#14171f] group-hover:translate-x-1 transition">
 {lang === 'en' ? 'Choose Detailed' : 'Bonyolult mód választása'}
 <ArrowRight className="h-4 w-4"/>
 </div>
 </button>
 </div>

 <p
 className="mx-auto max-w-xl rounded-2xl bg-[#f3ede2]/90 px-4 py-3 text-xs leading-relaxed text-[#555e70]"
 data-testid="landing-laptop-notice"
 >
 <strong className="text-[#14171f]">{LAPTOP_NOTICE[lang]}</strong>{' '}
 {LAPTOP_PHONE_HINT[lang]}
 </p>
 </div>
 )}

 {/* ================================================================
 SCREEN 2: DOWNLOAD LOCAL AI (CHECKS ALREADY-CACHED MODELS FIRST!)
 ================================================================ */}
 {screen === 'model' && (
 <div className="space-y-7"data-testid="wizard-screen-model">
 <div className="space-y-2 text-center">
 <h1 className="text-3xl font-extrabold tracking-tight text-[#14171f]">
 {lang === 'en' ? 'Choose your local AI assistant' : 'Válasszon helyi segédet'}
 </h1>
 <p className="mx-auto max-w-xl text-sm leading-relaxed text-[#555e70]">
 {lang === 'en'
 ? 'Choose Gemma 4 or Ministral 3 (recommended). The model downloads once to your laptop, then runs privately offline at zero cost.'
 : 'Ajánlott a Gemma 4 vagy a Ministral 3 letöltése. A modell egyszer töltődik le a saját gépére, utána internet nélkül és ingyen, pontosabban olvassa a szerződéseket.'}
 </p>
 {isCheckingModels && (
 <p className="text-xs font-medium text-[#1a47c4]">
 {lang === 'en'
 ? 'Checking models already downloaded on this device…'
 : 'Már letöltött modellek ellenőrzése ezen a gépen…'}
 </p>
 )}
 </div>

 <div className="grid gap-5 sm:grid-cols-2">
 {/* Option 1: Gemma 4 */}
 <div
 className={`flex flex-col justify-between rounded-3xl p-6 transition ${
 gemmaCached
 ? 'bg-[#ecf7f1] shadow-[0_6px_26px_rgba(15,138,95,0.12)]'
 : 'bg-white shadow-[0_4px_24px_rgba(20,23,31,0.06)]'
 }`}
 >
 <div className="space-y-3">
 <div className="flex items-center justify-between gap-2">
 <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#edf3ff] text-sm font-extrabold text-[#1a47c4]">
 1
 </span>
 {gemmaCached ? (
 <span
 className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[11px] font-bold text-[#0f8a5f]"
 data-testid="gemma4-cached-badge"
 >
 <CheckCircle2 className="h-3.5 w-3.5"/>
 {lang === 'en' ? 'Already downloaded' : 'Már letöltve'}
 </span>
 ) : (
 <span className="rounded-full bg-[#faf7f2] px-2.5 py-1 text-[11px] font-semibold text-[#555e70]">
 Google • ~3.4 GB
 </span>
 )}
 </div>
 <h2 className="text-xl font-extrabold text-[#14171f]">Gemma 4</h2>
 <p className="text-sm text-[#555e70]">
 {lang === 'en'
 ? 'Google’s compact multilingual model running privately on your laptop’s graphics chip.'
 : 'A Google többnyelvű modellje, amely közvetlenül a saját gépén fut, felhő nélkül.'}
 </p>
 </div>

 <div className="mt-5">
 {gemmaCached ? (
 <button
 type="button"
 onClick={() => onUseAlreadyCachedModel(GEMMA4_ID)}
 className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-[#0f8a5f] px-4 py-3 text-sm font-bold text-white transition hover:bg-[#0c724e]"
 data-testid="wizard-model-gemma4-ready"
 >
 {lang === 'en' ? 'Continue with Gemma 4' : 'Tovább a Gemma 4-gyel'}
 <ArrowRight className="h-4 w-4"/>
 </button>
 ) : caps.hasWebGPU ? (
 <button
 type="button"
 disabled={isPreloadingModel}
 onClick={() => void onPreloadWebGpuModel(GEMMA4_ID)}
 className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-[#1a47c4] px-4 py-3 text-sm font-bold text-white transition hover:bg-[#153aa3] disabled:opacity-50"
 data-testid="wizard-model-gemma4"
 >
 <Download className="h-4 w-4"/>
 {lang === 'en' ? 'Download & use Gemma 4' : 'Gemma 4 letöltése és választása'}
 </button>
 ) : (
 <div className="rounded-2xl bg-[#faf7f2] px-3.5 py-2.5 text-xs text-[#555e70]">
 {lang === 'en'
 ? 'Your browser does not support WebGPU for local downloads — use the limited fallback below.'
 : 'Ez a böngésző nem támogatja a helyi modellfuttatást — használja az alsó korlátozott módot.'}
 </div>
 )}
 </div>
 </div>

 {/* Option 2: Ministral 3 */}
 <div
 className={`flex flex-col justify-between rounded-3xl p-6 transition ${
 ministralCached
 ? 'bg-[#ecf7f1] shadow-[0_6px_26px_rgba(15,138,95,0.12)]'
 : 'bg-white shadow-[0_4px_24px_rgba(20,23,31,0.06)]'
 }`}
 >
 <div className="space-y-3">
 <div className="flex items-center justify-between gap-2">
 <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#edf3ff] text-sm font-extrabold text-[#1a47c4]">
 2
 </span>
 {ministralCached ? (
 <span
 className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[11px] font-bold text-[#0f8a5f]"
 data-testid="ministral3-cached-badge"
 >
 <CheckCircle2 className="h-3.5 w-3.5"/>
 {lang === 'en' ? 'Already downloaded' : 'Már letöltve'}
 </span>
 ) : (
 <span className="rounded-full bg-[#faf7f2] px-2.5 py-1 text-[11px] font-semibold text-[#555e70]">
 Mistral AI (FR) • ~2.9 GB
 </span>
 )}
 </div>
 <h2 className="text-xl font-extrabold text-[#14171f]">Ministral 3</h2>
 <p className="text-sm text-[#555e70]">
 {lang === 'en'
 ? 'Mistral’s European (Apache 2.0) model, strong on structured document reading.'
 : 'A francia Mistral AI nyílt forráskódú modellje, dokumentumok feldolgozására optimalizálva.'}
 </p>
 </div>

 <div className="mt-5">
 {ministralCached ? (
 <button
 type="button"
 onClick={() => onUseAlreadyCachedModel(MINISTRAL3_ID)}
 className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-[#0f8a5f] px-4 py-3 text-sm font-bold text-white transition hover:bg-[#0c724e]"
 data-testid="wizard-model-ministral-ready"
 >
 {lang === 'en' ? 'Continue with Ministral 3' : 'Tovább a Ministral 3-mal'}
 <ArrowRight className="h-4 w-4"/>
 </button>
 ) : caps.hasWebGPU ? (
 <button
 type="button"
 disabled={isPreloadingModel}
 onClick={() => void onPreloadWebGpuModel(MINISTRAL3_ID)}
 className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-[#1a47c4] px-4 py-3 text-sm font-bold text-white transition hover:bg-[#153aa3] disabled:opacity-50"
 data-testid="wizard-model-ministral"
 >
 <Download className="h-4 w-4"/>
 {lang === 'en' ? 'Download & use Ministral 3' : 'Ministral 3 letöltése és választása'}
 </button>
 ) : (
 <div className="rounded-2xl bg-[#faf7f2] px-3.5 py-2.5 text-xs text-[#555e70]">
 {lang === 'en'
 ? 'Your browser does not support WebGPU for local downloads — use the limited fallback below.'
 : 'Ez a böngésző nem támogatja a helyi modellfuttatást — használja az alsó korlátozott módot.'}
 </div>
 )}
 </div>
 </div>
 </div>

 {/* Live download progress disclosing BOTH Done % and Remaining % */}
 {preloadProgress && (
 <ProcessProgressBar
 lang={lang}
 title={
 lang === 'en'
 ? 'Downloading & preparing local AI model'
 : 'Helyi modell letöltése és előkészítése'
 }
 detail={preloadProgress.text}
 percent={preloadProgress.percent}
 testId="model-download-progress"
 />
 )}

 {preloadError && (
 <div className="rounded-2xl bg-[#fffbeb] p-4 text-xs text-[#78350f]">
 {preloadError}
 </div>
 )}

 {/* De-emphasized fallback: zero-download mode — clearly marked very limited / not recommended */}
 <div className="rounded-2xl bg-[#f3ede2]/80 p-4 flex flex-wrap items-center justify-between gap-4">
 <div className="flex items-start gap-3 max-w-lg">
 <Zap className="mt-0.5 h-4 w-4 shrink-0 text-[#555e70]"/>
 <div>
 <div className="flex flex-wrap items-center gap-2">
 <h3 className="text-xs font-bold text-[#14171f]">
 {lang === 'en'
 ? 'Continue without downloading a model'
 : 'Folytatás letöltés nélkül'}
 </h3>
 <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-900">
 {lang === 'en' ? 'Very limited • Not recommended' : 'Nagyon korlátozott • Nem ajánlott'}
 </span>
 </div>
 <p className="mt-1 text-xs leading-relaxed text-[#555e70]">
 {lang === 'en'
 ? 'Uses basic pattern matching only and can miss important details on real or scanned contracts. Only use this if your laptop cannot download Gemma 4 or Ministral 3.'
 : 'Csak egyszerű mintakereséssel dolgozik, ezért valós vagy szkennelt szerződéseknél fontos adatokat és záradékokat hagyhat ki. Csak akkor válassza, ha a gépe nem tudja futtatni a Gemma 4 vagy Ministral 3 modellt.'}
 </p>
 </div>
 </div>
 <button
 type="button"
 onClick={() => {
 onSelectModel('deterministic');
 onAdvanceFromModel();
 }}
 className="inline-flex items-center gap-1.5 rounded-xl bg-white px-4 py-2 text-xs font-semibold text-[#555e70] shadow-xs transition hover:text-[#14171f]"
 data-testid="wizard-model-instant"
 >
 {lang === 'en' ? 'Continue anyway' : 'Folytatás mégis'}
 <ArrowRight className="h-3.5 w-3.5"/>
 </button>
 </div>

 {/* Expert-only quiet footer controls (Ollama + cache clear) */}
 <div className="flex flex-wrap items-center justify-between gap-3 pt-1 text-xs text-[#555e70]">
 {mode === 'lawyer' ? (
 <button
 type="button"
 onClick={() => setShowOllama((v) => !v)}
 className="inline-flex items-center gap-1.5 underline hover:text-[#14171f]"
 >
 <Cpu className="h-3.5 w-3.5"/>
 {lang === 'en'
 ? 'Advanced: connect local Ollama / LM Studio'
 : 'Haladó: saját helyi Ollama / LM Studio csatlakoztatása'}
 </button>
 ) : (
 <span />
 )}

 {hasAnyCached && (
 <button
 type="button"
 onClick={onDeleteCachedModels}
 className="inline-flex items-center gap-1 text-rose-700 underline hover:text-rose-900"
 >
 <Trash2 className="h-3.5 w-3.5"/>
 {lang === 'en'
 ?`Delete downloaded models (${cachedModels.length})`
 :`Letöltött modellek törlése (${cachedModels.length})`}
 </button>
 )}
 </div>

 {showOllama && mode === 'lawyer' && (
 <div className="rounded-2xl bg-white p-4 shadow-[0_2px_14px_rgba(20,23,31,0.06)] space-y-3 text-xs">
 <div className="flex flex-wrap gap-3">
 <label className="flex flex-1 flex-col gap-1 min-w-[220px]">
 <span className="font-semibold">Localhost URL</span>
 <input
 type="text"
 value={ollamaUrl}
 onChange={(e) => onChangeOllama(e.target.value, ollamaModel)}
 className="rounded-xl bg-[#f3ede2]/70 px-3 py-2"
 />
 </label>
 <label className="flex flex-1 flex-col gap-1 min-w-[180px]">
 <span className="font-semibold">Model</span>
 <input
 type="text"
 value={ollamaModel}
 onChange={(e) => onChangeOllama(ollamaUrl, e.target.value)}
 className="rounded-xl bg-[#f3ede2]/70 px-3 py-2"
 />
 </label>
 </div>
 <button
 type="button"
 onClick={() => {
 onSelectModel('ollama-localhost');
 onAdvanceFromModel();
 }}
 className="inline-flex items-center gap-1.5 rounded-xl bg-[#14171f] px-4 py-2 font-semibold text-white"
 >
 <CheckCircle2 className="h-4 w-4"/>
 {lang === 'en' ? 'Use local Ollama & continue' : 'Helyi Ollama használata és tovább'}
 </button>
 </div>
 )}
 </div>
 )}

 {/* ================================================================
 SCREEN 3: 1. NO PAPERS / 2. UPLOAD PAPERS
 ================================================================ */}
 {screen === 'choice' && (
 <div className="space-y-8 text-center"data-testid="wizard-screen-choice">
 <div className="space-y-2">
 <div className="inline-flex items-center gap-2 rounded-full bg-[#f3ede2] px-3.5 py-1 text-xs font-medium text-[#555e70]">
 <span>
 {lang === 'en' ? 'Active engine:' : 'Aktív segéd:'}{' '}
 <strong className="text-[#14171f]">{friendlyModelName(selectedModelId, lang)}</strong>
 </span>
 <button
 type="button"
 onClick={onOpenModelScreen}
 className="font-semibold text-[#1a47c4] underline"
 data-testid="change-model-link"
 >
 {lang === 'en' ? 'Change' : 'Csere'}
 </button>
 </div>
 <h1 className="text-3xl font-extrabold tracking-tight text-[#14171f]">
 {lang === 'en' ? 'Do you have your loan papers?' : 'Megvannak a hitelpapírjai?'}
 </h1>
 <p className="mx-auto max-w-xl text-base text-[#555e70]">
 {lang === 'en'
 ? 'Choose where to begin — you can always switch later without losing your answers.'
 : 'Válassza ki, honnan induljunk — később bármikor válthat anélkül, hogy elvesznének a válaszai.'}
 </p>
 </div>

 <div className="grid gap-5 sm:grid-cols-2 text-left">
 {/* Option 1: No papers */}
 <button
 type="button"
 onClick={onChooseNoPapers}
 className="group flex flex-col justify-between rounded-3xl bg-[#ecf7f1] p-7 shadow-[0_4px_24px_rgba(15,138,95,0.08)] transition hover:-translate-y-0.5 hover:shadow-[0_12px_32px_rgba(15,138,95,0.16)]"
 data-testid="landing-guided-btn"
 >
 <div className="space-y-4">
 <div className="flex items-center justify-between">
 <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-[#0f8a5f] shadow-xs">
 <Compass className="h-6 w-6"/>
 </div>
 <span className="rounded-full bg-white px-3 py-1 text-xs font-bold text-[#0f8a5f]">
 1
 </span>
 </div>
 <h2 className="text-2xl font-extrabold text-[#14171f]">
 {lang === 'en' ? 'No papers yet' : 'Nincsenek meg a papírjaim'}
 </h2>
 <p className="text-sm leading-relaxed text-[#555e70]">
 {lang === 'en'
 ? 'Answer 3 quick questions and get the exact form link to request your contract, 2015 settlement letter, and payment history.'
 : '3 rövid kérdés alapján megmutatjuk, pontosan melyik nyomtatvánnyal kérheti ki a szerződését, a 2015-ös elszámolást és a befizetéseit.'}
 </p>
 </div>
 <div className="mt-6 inline-flex items-center gap-1.5 text-sm font-bold text-[#0f8a5f] group-hover:translate-x-1 transition">
 {lang === 'en' ? 'Start guided questions' : 'Irányított indulás'}
 <ArrowRight className="h-4 w-4"/>
 </div>
 </button>

 {/* Option 2: Upload papers */}
 <button
 type="button"
 onClick={onChooseUpload}
 className="group flex flex-col justify-between rounded-3xl bg-white p-7 shadow-[0_4px_24px_rgba(20,23,31,0.06)] transition hover:-translate-y-0.5 hover:shadow-[0_12px_32px_rgba(26,71,196,0.14)]"
 data-testid="wizard-choice-upload"
 >
 <div className="space-y-4">
 <div className="flex items-center justify-between">
 <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#edf3ff] text-[#1a47c4]">
 <FileUp className="h-6 w-6"/>
 </div>
 <span className="rounded-full bg-[#edf3ff] px-3 py-1 text-xs font-bold text-[#1a47c4]">
 2
 </span>
 </div>
 <h2 className="text-2xl font-extrabold text-[#14171f]">
 {lang === 'en' ? 'Upload my papers' : 'Feltöltöm a papírjaimat'}
 </h2>
 <p className="text-sm leading-relaxed text-[#555e70]">
 {lang === 'en'
 ? 'Add PDFs, emails, or photos of paper pages. Everything is read locally on this laptop, then we walk through privacy, facts, amounts, forms, and FX rates.'
 : 'Töltse fel a PDF-eket, e-maileket vagy lefotózott oldalakat. Minden ezen a gépen marad, majd végigmegyünk az adatok elrejtésén, az összegeken, a nyomtatványokon és az árfolyamokon.'}
 </p>
 </div>
 <div className="mt-6 inline-flex items-center gap-1.5 text-sm font-bold text-[#1a47c4] group-hover:translate-x-1 transition">
 {lang === 'en' ? 'Go to upload & steps' : 'Tovább a feltöltéshez'}
 <ArrowRight className="h-4 w-4"/>
 </div>
 </button>
 </div>
 </div>
 )}
 </div>
 );
}
