import {
 AlertTriangle,
 CheckCircle2,
 Download,
 ExternalLink,
 Info,
 Scale,
 ShieldAlert,
} from 'lucide-react';
import type {
 AnalysisRecord,
 AppMode,
 CalculatorResult,
 CreditorType,
 Currency,
 Language,
 LoanFactSet,
 SettlementRefundMode,
 TrackedField,
} from '../types';
import { FLAGS, t } from '../i18n/strings';
import {
 BORROWER_ROLES,
 LEGAL_PRECEDENTS,
 OFFICIAL_HELP_PORTALS,
} from '../legal/corpus';
import { getHistoricalMnbRate } from '../calculator/mnbRates';
import { triggerBlobDownload } from '../documents/exporter';

interface Props {
 lang: Language;
 mode: AppMode;
 analysis: AnalysisRecord;
 calc: CalculatorResult;
 onUpdateFact: <K extends keyof LoanFactSet>(key: K, next: TrackedField<LoanFactSet[K]['value']>) => void;
 onConfirmAllExtracted: () => void;
 onUpdateLawyerNote: (findingId: string, note: string) => void;
 onGoToDocuments: () => void;
}

const FIELD_LABELS: Record<keyof LoanFactSet, { hu: string; en: string }> = {
 creditorName: { hu: 'Hitelező / Engedményes neve', en: 'Creditor / Debt buyer name' },
 creditorType: { hu: 'Hitelező típusa', en: 'Creditor type' },
 currency: { hu: 'Devizanem', en: 'Currency' },
 loanAmountFx: { hu: 'Felvett devizaösszeg', en: 'FX loan amount' },
 principalHuf: { hu: 'Ténylegesen folyósított forintösszeg (K)', en: 'Forint principal disbursed (K)' },
 contractDate: { hu: 'Szerződéskötés dátuma', en: 'Contract signing date' },
 interestRatePercent: { hu: 'Ügyleti kamat (%)', en: 'Interest rate (%)' },
 termYears: { hu: 'Futamidő (év)', en: 'Loan term (years)' },
 totalPaidHuf: { hu: 'Összes eddigi befizetés forintban (F)', en: 'Total actually paid in HUF (F)' },
 conversionDate: { hu: 'Forintosítás dátuma (opcionális)', en: 'HUF conversion date (optional)' },
 closingDate: { hu: 'Lezárás / felmondás dátuma (opcionális)', en: 'Closing / termination date (optional)' },
 settlementRefundMode: { hu: '2015-ös elszámolási visszatérítés módja', en: '2015 settlement refund handling' },
 settlementRefundHuf: { hu: '2015-ös elszámolási visszatérítés összege (Ft)', en: '2015 settlement refund amount (HUF)' },
 demandDeliveryDate: { hu: 'Írásbeli felszólítás kézbesítése — D (opcionális)', en: 'Written demand delivery date — D (optional)' },
 contractNumber: { hu: 'Szerződésszám (opcionális)', en: 'Contract number (optional)' },
 courtCaseNumber: { hu: 'Bírósági ügyszám (opcionális)', en: 'Court case number (optional)' },
 bailiffCaseNumber: { hu: 'Végrehajtói ügyszám (opcionális)', en: 'Bailiff case number (optional)' },
 borrowerRole: { hu: 'Szerep a szerződésben', en: 'Role in the contract' },
};

function SourceBadge({ field, lang }: { field: TrackedField<unknown>; lang: Language }) {
 const ui = t(lang);
 if (field.source === 'missing' || field.value === null || field.value === '') {
 return (
 <span className="inline-flex items-center rounded-md bg-rose-100 px-2 py-0.5 text-[11px] font-semibold text-rose-800">
 {ui.sourceMissing}
 </span>
 );
 }
 if (field.source === 'user') {
 return (
 <span className="inline-flex items-center rounded-md bg-[#ecf7f1] px-2 py-0.5 text-[11px] font-semibold text-[#0f8a5f]">
 {ui.sourceUser}
 </span>
 );
 }
 return (
 <span className="inline-flex items-center gap-1 rounded-md bg-[#edf3ff] px-2 py-0.5 text-[11px] font-semibold text-[#1a47c4]">
 {ui.sourceExtracted}
 {field.sourceFile ?`(${field.sourceFile}${field.sourcePage ?`, ${field.sourcePage}. o.`: ''})`: ''}
 </span>
 );
}

export function FactsAndCalculatorStep({
 lang,
 mode,
 analysis,
 calc,
 onUpdateFact,
 onConfirmAllExtracted,
 onUpdateLawyerNote,
 onGoToDocuments,
}: Props) {
 const ui = t(lang);
 const { facts } = analysis;

 const setUserValue = <K extends keyof LoanFactSet>(key: K, value: LoanFactSet[K]['value']) => {
 const empty = value === null || value === '' || (typeof value === 'number' && Number.isNaN(value));
 onUpdateFact(key, {
 ...facts[key],
 value: empty ? null : value,
 source: empty ? 'missing' : 'user',
 confirmed: !empty,
 } as TrackedField<LoanFactSet[K]['value']>);
 };

 const confirmExtracted = <K extends keyof LoanFactSet>(key: K) => {
 const current = facts[key];
 if (current.value === null || current.value === '') return;
 onUpdateFact(key, { ...current, confirmed: true });
 };

 const signingRate =
 facts.currency.value && facts.contractDate.value
 ? getHistoricalMnbRate(facts.currency.value, facts.contractDate.value)
 : null;

 const canSuggestPrincipalFromFx =
 facts.loanAmountFx.value !== null && signingRate !== null && facts.currency.value !== 'HUF';

 const exportLawyerJson = () => {
 const payload = {
 exportedAt: new Date().toISOString(),
 disclaimer: FLAGS.BEST_GUESS,
 facts,
 calculator: calc,
 findings: analysis.findings,
 };
 triggerBlobDownload(
 new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' }),
 'devizahitel-ugy-adatok.json'
 );
 };

 const exportLawyerCsv = () => {
 const header = ['Kategória', 'Cím', 'Fájl', 'Oldal', 'Idézet', 'Hivatkozások', 'Ügyvédi jegyzet'];
 const rows = analysis.findings.map((f) => [
 f.category,
 f.titleHu,
 f.sourceFile,
 f.pageNumber ?? '',
 f.verbatimQuote.replace(/"/g, '""'),
 f.citations.join('; '),
 (f.lawyerNote ?? '').replace(/"/g, '""'),
 ]);
 const csv =
 '\uFEFF' +
 [header, ...rows].map((r) => r.map((c) =>`"${String(c)}"`).join(',')).join('\n');
 triggerBlobDownload(new Blob([csv], { type: 'text/csv;charset=utf-8' }), 'devizahitel-megallapitasok.csv');
 };

 const unconfirmedExtractedCount = Object.values(facts).filter(
 (f) => f.source === 'extracted' && f.value !== null && !f.confirmed
 ).length;

 const visibleFindings = mode === 'lawyer' ? analysis.findings : analysis.findings.slice(0, 3);

 return (
 <div className="space-y-6">
 {/* 1. HIGHEST PRIORITY —"NE ÍRJA ALÁ MÉG!"above ALL other results (P0.4) */}
 {analysis.dontSignDocumentDetected && (
 <div
 className="rounded-2xl ] bg-[#fff1ee] p-5 shadow-md"
 role="alert"
 data-testid="dont-sign-warning"
 >
 <div className="flex items-start gap-3">
 <ShieldAlert className="mt-0.5 h-7 w-7 shrink-0 text-[#d94326]"/>
 <div className="space-y-2">
 <h2 className="text-lg font-extrabold tracking-tight text-[#9a220c]">
 {ui.dontSignTitle}
 </h2>
 <p className="text-sm leading-relaxed text-[#14171f]">{ui.dontSignBody}</p>
 {analysis.dontSignMatches.length > 0 && (
 <ul className="list-disc pl-5 text-xs text-[#555e70] space-y-1">
 {analysis.dontSignMatches.map((m, i) => (
 <li key={i}>
 <strong>{m.label}</strong> ({m.sourceFile}
 {m.pageNumber ?`, ${m.pageNumber}. o.`: ''}): „{m.quote}”
 </li>
 ))}
 </ul>
 )}
 </div>
 </div>
 </div>
 )}

 {/* 2. Active Enforcement / Eviction Emergency Banner */}
 {analysis.enforcementDetected && (
 <div
 className="rounded-2xl ] bg-[#fef2f2] p-5"
 role="alert"
 data-testid="enforcement-emergency-banner"
 >
 <div className="flex items-start gap-3">
 <AlertTriangle className="mt-0.5 h-6 w-6 shrink-0 text-[#d94326]"/>
 <div className="space-y-2">
 <h3 className="text-base font-bold text-[#9a220c]">{ui.enforcementBannerTitle}</h3>
 <p className="text-sm text-[#14171f]">{ui.enforcementBannerBody}</p>
 <div className="flex flex-wrap items-center gap-2 pt-1">
 <button
 type="button"
 onClick={onGoToDocuments}
 className="rounded-lg bg-[#d94326] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#b5331a]"
 >
 {lang === 'en'
 ? 'Open Enforcement Stay Court Form'
 : 'Végrehajtás felfüggesztése űrlap megnyitása'}
 </button>
 {OFFICIAL_HELP_PORTALS.map((portal) => (
 <a
 key={portal.id}
 href={portal.url}
 target="_blank"
 rel="noopener noreferrer"
 className="inline-flex items-center gap-1 rounded-lg bg-white px-3 py-2 text-xs font-semibold text-[#1a47c4] hover:bg-[#edf3ff]"
 >
 {lang === 'en' ? portal.nameEn : portal.nameHu}
 <ExternalLink className="h-3.5 w-3.5"/>
 </a>
 ))}
 </div>
 </div>
 </div>
 </div>
 )}

 {/* 3. INFR(2026)4022 Informational Status Banner */}
 <div className="rounded-2xl bg-[#edf3ff] p-4">
 <div className="flex items-start gap-3">
 <Info className="mt-0.5 h-5 w-5 shrink-0 text-[#1a47c4]"/>
 <div>
 <h3 className="text-sm font-bold text-[#1a47c4]">{ui.infrBannerTitle}</h3>
 <p className="mt-1 text-xs leading-relaxed text-[#14171f]">{ui.infrBannerBody}</p>
 </div>
 </div>
 </div>

 {/* 4. [NOT MEASURED] Notice (P0.6 — required on confirmation screen) */}
 <div
 className="rounded-xl bg-[#fffbeb] px-4 py-3 text-xs font-medium text-[#78350f]"
 data-testid="not-measured-notice"
 >
 <strong>[NOT MEASURED]</strong> {FLAGS.NOT_MEASURED[lang]}
 </div>

 {/* 5. Interactive Override & Confirmation Panel */}
 <section className="rounded-2xl bg-white p-5 shadow-sm space-y-4">
 <div className="flex flex-wrap items-start justify-between gap-3">
 <div>
 <h2 className="text-lg font-bold text-[#14171f]">{ui.confirmFactsTitle}</h2>
 <p className="text-sm text-[#555e70]">{ui.confirmFactsSubtitle}</p>
 </div>
 {unconfirmedExtractedCount > 0 && (
 <button
 type="button"
 onClick={onConfirmAllExtracted}
 className="inline-flex items-center gap-1.5 rounded-xl bg-[#0f8a5f] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0c724e]"
 data-testid="confirm-all-btn"
 >
 <CheckCircle2 className="h-4 w-4"/>
 {ui.confirmAllExtracted} ({unconfirmedExtractedCount})
 </button>
 )}
 </div>

 <div className="grid gap-4 md:grid-cols-2">
 {/* Creditor Name */}
 <div className="rounded-xl bg-[#faf7f2] p-3.5 space-y-2">
 <div className="flex flex-wrap items-center justify-between gap-2">
 <label className="text-xs font-semibold text-[#14171f]">
 {FIELD_LABELS.creditorName[lang]} *
 </label>
 <SourceBadge field={facts.creditorName} lang={lang} />
 </div>
 <div className="flex gap-2">
 <input
 type="text"
 value={facts.creditorName.value ?? ''}
 onChange={(e) => setUserValue('creditorName', e.target.value)}
 placeholder="pl. Erste Bank Hungary Zrt."
 className="flex-1 rounded-lg bg-white px-3 py-1.5 text-sm"
 data-testid="input-creditorName"
 />
 {facts.creditorName.source === 'extracted' && !facts.creditorName.confirmed && (
 <button
 type="button"
 onClick={() => confirmExtracted('creditorName')}
 className="rounded-lg bg-[#0f8a5f] px-2.5 py-1 text-xs font-semibold text-white"
 >
 {ui.confirmFieldBtn}
 </button>
 )}
 </div>
 </div>

 {/* Creditor Type */}
 <div className="rounded-xl bg-[#faf7f2] p-3.5 space-y-2">
 <div className="flex flex-wrap items-center justify-between gap-2">
 <label className="text-xs font-semibold text-[#14171f]">
 {FIELD_LABELS.creditorType[lang]}
 </label>
 <SourceBadge field={facts.creditorType} lang={lang} />
 </div>
 <select
 value={facts.creditorType.value ?? 'unknown'}
 onChange={(e) => setUserValue('creditorType', e.target.value as CreditorType)}
 className="w-full rounded-lg bg-white px-3 py-1.5 text-sm"
 >
 <option value="unknown">{lang === 'en' ? 'Select…' : 'Válasszon…'}</option>
 <option value="original_bank">
 {lang === 'en' ? 'Original bank (Tisztelt Hitelező)' : 'Eredeti bank (Tisztelt Hitelező)'}
 </option>
 <option value="debt_collector">
 {lang === 'en' ? 'Debt collector / assignee (Tisztelt Engedményes)' : 'Követeléskezelő / engedményes (Tisztelt Engedményes)'}
 </option>
 </select>
 </div>

 {/* Currency */}
 <div className="rounded-xl bg-[#faf7f2] p-3.5 space-y-2">
 <div className="flex flex-wrap items-center justify-between gap-2">
 <label className="text-xs font-semibold text-[#14171f]">
 {FIELD_LABELS.currency[lang]} *
 </label>
 <SourceBadge field={facts.currency} lang={lang} />
 </div>
 <div className="flex gap-2">
 <select
 value={facts.currency.value ?? ''}
 onChange={(e) => setUserValue('currency', (e.target.value || null) as Currency | null)}
 className="flex-1 rounded-lg bg-white px-3 py-1.5 text-sm"
 data-testid="input-currency"
 >
 <option value="">{lang === 'en' ? 'Missing…' : 'Hiányzik…'}</option>
 <option value="CHF">CHF</option>
 <option value="EUR">EUR</option>
 <option value="USD">USD</option>
 <option value="JPY">JPY</option>
 <option value="HUF">HUF</option>
 </select>
 {facts.currency.source === 'extracted' && !facts.currency.confirmed && (
 <button
 type="button"
 onClick={() => confirmExtracted('currency')}
 className="rounded-lg bg-[#0f8a5f] px-2.5 py-1 text-xs font-semibold text-white"
 >
 {ui.confirmFieldBtn}
 </button>
 )}
 </div>
 </div>

 {/* Contract Date */}
 <div className="rounded-xl bg-[#faf7f2] p-3.5 space-y-2">
 <div className="flex flex-wrap items-center justify-between gap-2">
 <label className="text-xs font-semibold text-[#14171f]">
 {FIELD_LABELS.contractDate[lang]} *
 </label>
 <SourceBadge field={facts.contractDate} lang={lang} />
 </div>
 <div className="flex gap-2">
 <input
 type="date"
 value={facts.contractDate.value ?? ''}
 onChange={(e) => setUserValue('contractDate', e.target.value || null)}
 className="flex-1 rounded-lg bg-white px-3 py-1.5 text-sm"
 data-testid="input-contractDate"
 />
 {facts.contractDate.source === 'extracted' && !facts.contractDate.confirmed && (
 <button
 type="button"
 onClick={() => confirmExtracted('contractDate')}
 className="rounded-lg bg-[#0f8a5f] px-2.5 py-1 text-xs font-semibold text-white"
 >
 {ui.confirmFieldBtn}
 </button>
 )}
 </div>
 {signingRate !== null && facts.currency.value && facts.currency.value !== 'HUF' && (
 <p className="text-[11px] text-[#555e70]">
 {lang === 'en'
 ?`Signing-day MNB rate: ~${signingRate} Ft/${facts.currency.value}`
 :`Aláíráskori MNB árfolyam: ~${signingRate} Ft/${facts.currency.value}`}
 </p>
 )}
 </div>

 {/* FX Loan Amount */}
 <div className="rounded-xl bg-[#faf7f2] p-3.5 space-y-2">
 <div className="flex flex-wrap items-center justify-between gap-2">
 <label className="text-xs font-semibold text-[#14171f]">
 {FIELD_LABELS.loanAmountFx[lang]}
 </label>
 <SourceBadge field={facts.loanAmountFx} lang={lang} />
 </div>
 <div className="flex gap-2">
 <input
 type="number"
 value={facts.loanAmountFx.value ?? ''}
 onChange={(e) =>
 setUserValue('loanAmountFx', e.target.value === '' ? null : Number(e.target.value))
 }
 placeholder="pl. 100000"
 className="flex-1 rounded-lg bg-white px-3 py-1.5 text-sm"
 data-testid="input-loanAmountFx"
 />
 {facts.loanAmountFx.source === 'extracted' && !facts.loanAmountFx.confirmed && (
 <button
 type="button"
 onClick={() => confirmExtracted('loanAmountFx')}
 className="rounded-lg bg-[#0f8a5f] px-2.5 py-1 text-xs font-semibold text-white"
 >
 {ui.confirmFieldBtn}
 </button>
 )}
 </div>
 </div>

 {/* Principal HUF (K) */}
 <div className="rounded-xl bg-[#faf7f2] p-3.5 space-y-2">
 <div className="flex flex-wrap items-center justify-between gap-2">
 <label className="text-xs font-semibold text-[#14171f]">
 {FIELD_LABELS.principalHuf[lang]} *
 </label>
 <SourceBadge field={facts.principalHuf} lang={lang} />
 </div>
 <div className="flex gap-2">
 <input
 type="number"
 value={facts.principalHuf.value ?? ''}
 onChange={(e) =>
 setUserValue('principalHuf', e.target.value === '' ? null : Number(e.target.value))
 }
 placeholder="pl. 16820000"
 className="flex-1 rounded-lg bg-white px-3 py-1.5 text-sm"
 data-testid="input-principalHuf"
 />
 {facts.principalHuf.source === 'extracted' && !facts.principalHuf.confirmed && (
 <button
 type="button"
 onClick={() => confirmExtracted('principalHuf')}
 className="rounded-lg bg-[#0f8a5f] px-2.5 py-1 text-xs font-semibold text-white"
 >
 {ui.confirmFieldBtn}
 </button>
 )}
 </div>
 {canSuggestPrincipalFromFx && (
 <button
 type="button"
 onClick={() =>
 setUserValue(
 'principalHuf',
 Math.round((facts.loanAmountFx.value as number) * (signingRate as number))
 )
 }
 className="text-[11px] font-semibold text-[#1a47c4] underline hover:text-[#153aa3]"
 >
 {lang === 'en'
 ?`Fill using ${facts.loanAmountFx.value} ${facts.currency.value} × ${signingRate} Ft (MNB signing rate)`
 :`Kitöltés az aláíráskori MNB árfolyammal: ${facts.loanAmountFx.value?.toLocaleString('hu-HU')} ${facts.currency.value} × ${signingRate} Ft`}
 </button>
 )}
 </div>

 {/* Interest Rate */}
 <div className="rounded-xl bg-[#faf7f2] p-3.5 space-y-2">
 <div className="flex flex-wrap items-center justify-between gap-2">
 <label className="text-xs font-semibold text-[#14171f]">
 {FIELD_LABELS.interestRatePercent[lang]} *
 </label>
 <SourceBadge field={facts.interestRatePercent} lang={lang} />
 </div>
 <div className="flex gap-2">
 <input
 type="number"
 step="0.05"
 value={facts.interestRatePercent.value ?? ''}
 onChange={(e) =>
 setUserValue(
 'interestRatePercent',
 e.target.value === '' ? null : Number(e.target.value)
 )
 }
 placeholder="pl. 4.5"
 className="flex-1 rounded-lg bg-white px-3 py-1.5 text-sm"
 data-testid="input-interestRatePercent"
 />
 {facts.interestRatePercent.source === 'extracted' &&
 !facts.interestRatePercent.confirmed && (
 <button
 type="button"
 onClick={() => confirmExtracted('interestRatePercent')}
 className="rounded-lg bg-[#0f8a5f] px-2.5 py-1 text-xs font-semibold text-white"
 >
 {ui.confirmFieldBtn}
 </button>
 )}
 </div>
 </div>

 {/* Term Years */}
 <div className="rounded-xl bg-[#faf7f2] p-3.5 space-y-2">
 <div className="flex flex-wrap items-center justify-between gap-2">
 <label className="text-xs font-semibold text-[#14171f]">
 {FIELD_LABELS.termYears[lang]} *
 </label>
 <SourceBadge field={facts.termYears} lang={lang} />
 </div>
 <div className="flex gap-2">
 <input
 type="number"
 step="0.5"
 value={facts.termYears.value ?? ''}
 onChange={(e) =>
 setUserValue('termYears', e.target.value === '' ? null : Number(e.target.value))
 }
 placeholder="pl. 20"
 className="flex-1 rounded-lg bg-white px-3 py-1.5 text-sm"
 data-testid="input-termYears"
 />
 {facts.termYears.source === 'extracted' && !facts.termYears.confirmed && (
 <button
 type="button"
 onClick={() => confirmExtracted('termYears')}
 className="rounded-lg bg-[#0f8a5f] px-2.5 py-1 text-xs font-semibold text-white"
 >
 {ui.confirmFieldBtn}
 </button>
 )}
 </div>
 </div>

 {/* Total Paid HUF (F) */}
 <div className="rounded-xl bg-[#faf7f2] p-3.5 space-y-2">
 <div className="flex flex-wrap items-center justify-between gap-2">
 <label className="text-xs font-semibold text-[#14171f]">
 {FIELD_LABELS.totalPaidHuf[lang]} *
 </label>
 <SourceBadge field={facts.totalPaidHuf} lang={lang} />
 </div>
 <div className="flex gap-2">
 <input
 type="number"
 value={facts.totalPaidHuf.value ?? ''}
 onChange={(e) =>
 setUserValue('totalPaidHuf', e.target.value === '' ? null : Number(e.target.value))
 }
 placeholder="pl. 28500000"
 className="flex-1 rounded-lg bg-white px-3 py-1.5 text-sm"
 data-testid="input-totalPaidHuf"
 />
 {facts.totalPaidHuf.source === 'extracted' && !facts.totalPaidHuf.confirmed && (
 <button
 type="button"
 onClick={() => confirmExtracted('totalPaidHuf')}
 className="rounded-lg bg-[#0f8a5f] px-2.5 py-1 text-xs font-semibold text-white"
 >
 {ui.confirmFieldBtn}
 </button>
 )}
 </div>
 </div>

 {/* 2015 Settlement Letter Refund Mode (Required per P1.1 & P0.5) */}
 <div className="rounded-xl bg-[#faf7f2] p-3.5 space-y-2">
 <div className="flex flex-wrap items-center justify-between gap-2">
 <label className="text-xs font-semibold text-[#14171f]">
 {FIELD_LABELS.settlementRefundMode[lang]} *
 </label>
 <SourceBadge field={facts.settlementRefundMode} lang={lang} />
 </div>
 <select
 value={facts.settlementRefundMode.value ?? 'unknown'}
 onChange={(e) => {
 const v = e.target.value as SettlementRefundMode;
 if (v === 'unknown') {
 onUpdateFact('settlementRefundMode', {
 value: null,
 source: 'missing',
 confirmed: false,
 });
 } else {
 setUserValue('settlementRefundMode', v);
 }
 }}
 className="w-full rounded-lg bg-white px-3 py-1.5 text-sm"
 data-testid="input-settlementRefundMode"
 >
 <option value="unknown">
 {lang === 'en' ? 'Select (required from 2015 settlement letter)…' : 'Válasszon (2015-ös elszámoló levél alapján kötelező)…'}
 </option>
 <option value="cash">
 {lang === 'en'
 ? 'Received in cash / bank transfer (subtracted from estimate)'
 : 'Készpénzben / számlára kaptam meg (levonjuk a becslésből)'}
 </option>
 <option value="credited_to_balance">
 {lang === 'en'
 ? 'Credited against loan balance (not subtracted — already lowers F)'
 : 'Tőketartozásba jóváírták (nem vonjuk le — már csökkentette a befizetéseket)'}
 </option>
 <option value="not_received">
 {lang === 'en' ? 'Did not receive a 2015 settlement refund' : 'Nem kaptam 2015-ös visszatérítést'}
 </option>
 </select>

 {(facts.settlementRefundMode.value === 'cash' ||
 facts.settlementRefundMode.value === 'credited_to_balance') && (
 <div className="pt-1">
 <label className="block text-[11px] font-medium text-[#555e70]">
 {FIELD_LABELS.settlementRefundHuf[lang]}
 {facts.settlementRefundMode.value === 'cash' ? ' *' : ''}
 </label>
 <input
 type="number"
 value={facts.settlementRefundHuf.value ?? ''}
 onChange={(e) =>
 setUserValue(
 'settlementRefundHuf',
 e.target.value === '' ? null : Number(e.target.value)
 )
 }
 placeholder="pl. 650000"
 className="mt-1 w-full rounded-lg bg-white px-3 py-1.5 text-sm"
 data-testid="input-settlementRefundHuf"
 />
 </div>
 )}
 </div>

 {/* Optional Demand Date D (enables Amount 3) */}
 <div className="rounded-xl bg-[#faf7f2] p-3.5 space-y-2">
 <div className="flex flex-wrap items-center justify-between gap-2">
 <label className="text-xs font-semibold text-[#14171f]">
 {FIELD_LABELS.demandDeliveryDate[lang]}
 </label>
 <SourceBadge field={facts.demandDeliveryDate} lang={lang} />
 </div>
 <input
 type="date"
 value={facts.demandDeliveryDate.value ?? ''}
 onChange={(e) => setUserValue('demandDeliveryDate', e.target.value || null)}
 className="w-full rounded-lg bg-white px-3 py-1.5 text-sm"
 data-testid="input-demandDeliveryDate"
 />
 <p className="text-[11px] text-[#555e70]">
 {lang === 'en'
 ? 'Optional: enter when your written demand was delivered to calculate statutory default interest (Amount 3).'
 : 'Opcionális: ha már küldött írásbeli felszólítást, a kézbesítés napja alapján kiszámítjuk a 3. összeget (Ptk. 6:48. § késedelmi kamat).'}
 </p>
 </div>

 {/* Optional Closing / Conversion Date + Borrower Role */}
 <div className="rounded-xl bg-[#faf7f2] p-3.5 space-y-2">
 <label className="block text-xs font-semibold text-[#14171f]">
 {FIELD_LABELS.borrowerRole[lang]}
 </label>
 <select
 value={facts.borrowerRole.value ?? 'ados'}
 onChange={(e) => setUserValue('borrowerRole', e.target.value as LoanFactSet['borrowerRole']['value'])}
 className="w-full rounded-lg bg-white px-3 py-1.5 text-sm"
 >
 {BORROWER_ROLES.map((r) => (
 <option key={r.id} value={r.id}>
 {lang === 'en' ? r.en : r.hu}
 </option>
 ))}
 </select>
 <div className="grid grid-cols-2 gap-2 pt-1">
 <div>
 <label className="block text-[11px] text-[#555e70]">
 {lang === 'en' ? 'Conversion date' : 'Forintosítás'}
 </label>
 <input
 type="date"
 value={facts.conversionDate.value ?? ''}
 onChange={(e) => setUserValue('conversionDate', e.target.value || null)}
 className="mt-0.5 w-full rounded-lg bg-white px-2 py-1 text-xs"
 />
 </div>
 <div>
 <label className="block text-[11px] text-[#555e70]">
 {lang === 'en' ? 'Closing date' : 'Lezárás dátuma'}
 </label>
 <input
 type="date"
 value={facts.closingDate.value ?? ''}
 onChange={(e) => setUserValue('closingDate', e.target.value || null)}
 className="mt-0.5 w-full rounded-lg bg-white px-2 py-1 text-xs"
 />
 </div>
 </div>
 </div>
 </div>
 </section>

 {/* 6. HONEST RESULT CARD — ZERO forint figure unless calc.ready === true! */}
 <section
 className="rounded-2xl bg-white p-5 shadow-sm space-y-4"
 data-testid="amounts-section"
 >
 {!calc.ready ? (
 <div className="rounded-xl bg-[#fffbeb] p-4 space-y-2"data-testid="missing-inputs-notice">
 <h3 className="text-base font-bold text-[#78350f]">{ui.missingInputsBannerTitle}</h3>
 <p className="text-sm text-[#78350f]">{ui.missingInputsBannerBody}</p>
 <ul className="mt-2 list-disc pl-5 text-sm text-[#14171f] space-y-1">
 {calc.missingOrUnconfirmed.map((item) => (
 <li key={item.fieldKey}>
 <strong>{FIELD_LABELS[item.fieldKey][lang]}</strong> —{' '}
 {item.reason === 'missing'
 ? lang === 'en'
 ? 'missing'
 : 'hiányzik'
 : lang === 'en'
 ? 'extracted from document, awaiting your confirmation'
 : 'kiolvasva, az Ön jóváhagyására vár'}
 </li>
 ))}
 </ul>
 </div>
 ) : (
 <div className="space-y-4"data-testid="calculated-amounts">
 <div className="flex flex-wrap items-center justify-between gap-2">
 <h3 className="text-lg font-bold text-[#14171f]">
 {lang === 'en'
 ? 'Three Restitution Calculations (Instant Local Math)'
 : 'Háromféle visszatérítési számítás (azonnali helyi számítás)'}
 </h3>
 <span className="rounded-full bg-[#fffbeb] px-3 py-1 text-xs font-semibold text-[#92400e]">
 [BEST GUESS] {FLAGS.BEST_GUESS[lang]}
 </span>
 </div>

 <div className="grid gap-4 md:grid-cols-3">
 {calc.amounts.map((amt) => (
 <div
 key={amt.id}
 className="flex flex-col justify-between rounded-xl bg-[#faf7f2] p-4"
 data-testid={`amount-card-${amt.id}`}
 >
 <div>
 <p className="text-xs font-bold uppercase tracking-wide text-[#1a47c4]">
 {lang === 'en' ? amt.labelEn : amt.labelHu}
 </p>
 {amt.amountHuf !== null ? (
 <p
 className="mt-2 text-2xl font-extrabold text-[#14171f]"
 data-testid={`amount-value-${amt.id}`}
 >
 {amt.amountHuf.toLocaleString('hu-HU')} Ft
 </p>
 ) : (
 <p className="mt-2 text-sm font-semibold text-[#9a220c]">
 {lang === 'en' ? amt.noteEn : amt.noteHu}
 </p>
 )}
 <p className="mt-2 text-xs leading-relaxed text-[#555e70]">
 {lang === 'en' ? amt.formulaWordsEn : amt.formulaWordsHu}
 </p>
 </div>
 <p className="mt-3 pt-2 text-[11px] font-semibold text-[#92400e]">
 {FLAGS.BEST_GUESS[lang]}
 </p>
 </div>
 ))}
 </div>
 </div>
 )}
 </section>

 {/* 7. Findings & Evidence — Differentiated Victim vs Lawyer View (NO strength score!) */}
 <section className="rounded-2xl bg-white p-5 shadow-sm space-y-4">
 <div className="flex flex-wrap items-center justify-between gap-3">
 <div>
 <h3 className="text-lg font-bold text-[#14171f]">
 {mode === 'lawyer'
 ? lang === 'en'
 ?`Clause-by-Clause Evidence Table (${analysis.findings.length} findings across ${analysis.chunkCount} chunks)`
 :`Záradék-szintű bizonyítéktábla (${analysis.findings.length} tétel, ${analysis.chunkCount} feldolgozott blokk)`
 : lang === 'en'
 ? 'What we found in your documents'
 : 'Amit a papírjaiban találtunk'}
 </h3>
 <p className="text-xs text-[#555e70]">
 {lang === 'en'
 ? 'Factual findings with exact source file and page citations. No winning-chance score is computed.'
 : 'Tényszerű megállapítások pontos fájl- és oldalszámmal. Esélyszázalékot vagy pontszámot szándékosan nem számítunk.'}
 </p>
 </div>
 {mode === 'lawyer' && (
 <div className="flex gap-2">
 <button
 type="button"
 onClick={exportLawyerCsv}
 className="inline-flex items-center gap-1.5 rounded-lg bg-[#faf7f2] px-3 py-1.5 text-xs font-semibold text-[#14171f] hover:bg-[#f3ede2]"
 >
 <Download className="h-3.5 w-3.5"/>
 CSV
 </button>
 <button
 type="button"
 onClick={exportLawyerJson}
 className="inline-flex items-center gap-1.5 rounded-lg bg-[#faf7f2] px-3 py-1.5 text-xs font-semibold text-[#14171f] hover:bg-[#f3ede2]"
 >
 <Download className="h-3.5 w-3.5"/>
 JSON
 </button>
 </div>
 )}
 </div>

 {mode === 'victim' ? (
 <div className="space-y-3">
 {visibleFindings.map((f) => (
 <div
 key={f.id}
 className="rounded-xl bg-[#faf7f2] p-4 space-y-1.5"
 >
 <h4 className="text-sm font-bold text-[#14171f]">
 {lang === 'en' ? f.titleEn : f.titleHu}
 </h4>
 <p className="text-sm text-[#555e70]">
 {lang === 'en' ? f.plainSummaryEn : f.plainSummaryHu}
 </p>
 <p className="rounded-lg bg-white px-3 py-2 text-xs italic text-[#14171f]">
 „{f.verbatimQuote}” —{' '}
 <span className="not-italic font-semibold">
 {f.sourceFile}
 {f.pageNumber ?`, ${f.pageNumber}. oldal`: ''}
 </span>
 </p>
 </div>
 ))}
 </div>
 ) : (
 /* Lawyer mode: full clause-by-clause table + editable notes */
 <div className="overflow-x-auto">
 <table className="w-full text-left text-xs">
 <thead>
 <tr className="text-[#555e70]">
 <th className="py-2 pr-3 font-semibold">Kategória</th>
 <th className="py-2 pr-3 font-semibold">Megállapítás & Szó szerinti idézet</th>
 <th className="py-2 pr-3 font-semibold">Forrás</th>
 <th className="py-2 pr-3 font-semibold">Hivatkozások</th>
 <th className="py-2 font-semibold">Ügyvédi jegyzet</th>
 </tr>
 </thead>
 <tbody className="">
 {analysis.findings.map((f) => (
 <tr key={f.id} className="align-top">
 <td className="py-3 pr-3 font-mono text-[11px] text-[#1a47c4]">{f.category}</td>
 <td className="py-3 pr-3 max-w-md">
 <p className="font-semibold text-[#14171f]">
 {lang === 'en' ? f.titleEn : f.titleHu}
 </p>
 <p className="mt-1 italic text-[#555e70]">„{f.verbatimQuote}”</p>
 </td>
 <td className="py-3 pr-3 whitespace-nowrap text-[#555e70]">
 {f.sourceFile}
 {f.pageNumber ?`, ${f.pageNumber}. o.`: ''}
 </td>
 <td className="py-3 pr-3 text-[#14171f]">{f.citations.join(', ')}</td>
 <td className="py-3 min-w-[180px]">
 <textarea
 rows={2}
 value={f.lawyerNote ?? ''}
 onChange={(e) => onUpdateLawyerNote(f.id, e.target.value)}
 placeholder={lang === 'en' ? 'Add legal note…' : 'Ügyvédi megjegyzés…'}
 className="w-full rounded-lg bg-[#faf7f2] p-1.5 text-xs"
 />
 </td>
 </tr>
 ))}
 </tbody>
 </table>
 </div>
 )}
 </section>

 {/* 8. Lawyer Mode Only: Full CJEU / Kúria Citation Matrix & Pending Referrals Watchlist */}
 {mode === 'lawyer' && (
 <section
 className="rounded-2xl bg-white p-5 shadow-sm space-y-4"
 data-testid="lawyer-precedent-matrix"
 >
 <div className="flex items-center gap-2">
 <Scale className="h-5 w-5 text-[#1a47c4]"/>
 <h3 className="text-lg font-bold text-[#14171f]">
 {lang === 'en'
 ? 'CJEU / Kúria Citation Matrix & Pending Referrals Watchlist (Dec 2026)'
 : 'EUB / Kúria hivatkozási mátrix és folyamatban lévő ügyek (2026. december)'}
 </h3>
 </div>
 <div className="grid gap-3 md:grid-cols-2">
 {LEGAL_PRECEDENTS.map((p) => (
 <div
 key={p.id}
 className={`rounded-xl p-3.5 text-xs ${
 p.status === 'pending'
 ? ' bg-[#fffbeb]'
 : p.status === 'infringement'
 ? ' bg-[#edf3ff]'
 : ' bg-[#faf7f2]'
 }`}
 >
 <div className="flex items-center justify-between gap-2">
 <span className="font-bold text-[#14171f]">{p.citation}</span>
 <span className="rounded bg-white px-2 py-0.5 text-[10px] font-semibold text-[#555e70]">
 {p.date} • {p.status === 'pending' ? 'PENDING' : p.court}
 </span>
 </div>
 <p className="mt-1 font-semibold text-[#1a47c4]">
 {lang === 'en' ? p.shortTitleEn : p.shortTitleHu}
 </p>
 <p className="mt-1 leading-relaxed text-[#14171f]">
 {lang === 'en' ? p.holdingEn : p.holdingHu}
 </p>
 </div>
 ))}
 </div>
 </section>
 )}

 <div className="flex justify-end">
 <button
 type="button"
 onClick={onGoToDocuments}
 className="rounded-xl bg-[#1a47c4] px-6 py-3 text-sm font-semibold text-white hover:bg-[#153aa3]"
 >
 {lang === 'en' ? 'Continue to official forms →' : 'Tovább a hivatalos nyomtatványokhoz →'}
 </button>
 </div>
 </div>
 );
}
