import { useState } from 'react';
import { Download, ExternalLink, FileDown, Printer, ShieldAlert } from 'lucide-react';
import type {
 AnalysisRecord,
 AppMode,
 CalculatorResult,
 CaseRecord,
 DocumentTemplateId,
 Language,
 PiiVault,
 UploadedDoc,
} from '../types';
import {
 DEFAULT_AI_COURT_CLAIM_REASON_HU,
 DEFAULT_AI_ENFORCEMENT_STAY_REASON_HU,
 DOCUMENT_TEMPLATES,
 renderOfficialDocument,
} from '../documents/templates';
import {
 buildDocxBlob,
 buildPdfBlob,
 triggerBlobDownload,
} from '../documents/exporter';
import { BKFSZ_LINKS, OFFICIAL_HELP_PORTALS } from '../legal/corpus';
import { FLAGS, t } from '../i18n/strings';

interface Props {
 lang: Language;
 mode: AppMode;
 caseRecord: CaseRecord;
 analysis: AnalysisRecord | null;
 calc: CalculatorResult;
 uploadedDocs: UploadedDoc[];
 vault: PiiVault;
 onUpdateLocalApplicant: (next: NonNullable<CaseRecord['localApplicant']>) => void;
 onRecordGenerated: (doc: {
 templateId: DocumentTemplateId;
 title: string;
 contentText: string;
 includesAiText: boolean;
 deAnonymized: boolean;
 sourceFormCitation: string;
 }) => void;
}

export function DocumentsStep({
 lang,
 mode,
 caseRecord,
 analysis,
 calc,
 uploadedDocs,
 vault,
 onUpdateLocalApplicant,
 onRecordGenerated,
}: Props) {
 const ui = t(lang);
 const availableTemplates = DOCUMENT_TEMPLATES.filter((tpl) => !tpl.lawyerOnly || mode === 'lawyer');
 const [selectedId, setSelectedId] = useState<DocumentTemplateId>(
 analysis?.enforcementDetected ? 'enforcement_stay' : 'bank_complaint'
 );
 const [deAnonymizeLocally, setDeAnonymizeLocally] = useState(false);
 const [includeLimitationRebuttal, setIncludeLimitationRebuttal] = useState(false);
 const [includeAiSuggestedReason, setIncludeAiSuggestedReason] = useState(false);
 const [editedAiReason, setEditedAiReason] = useState('');
 const [isExporting, setIsExporting] = useState(false);

 const selectedMeta =
 availableTemplates.find((d) => d.id === selectedId) ?? availableTemplates[0];

 const rendered = renderOfficialDocument({
 templateId: selectedMeta.id,
 caseRecord,
 analysis,
 calc,
 uploadedDocs,
 vault,
 deAnonymizeLocally,
 includeLimitationRebuttal,
 includeAiSuggestedReason,
 editedAiReasonText: editedAiReason,
 });

 const isDebtCollector =
 analysis?.facts.creditorType.value === 'debt_collector' ||
 caseRecord.guidedAnswers?.loanStatus === 'assigned_to_collector';

 const handleToggleAiReason = (checked: boolean) => {
 setIncludeAiSuggestedReason(checked);
 if (checked && !editedAiReason) {
 setEditedAiReason(
 selectedMeta.id === 'enforcement_stay'
 ? DEFAULT_AI_ENFORCEMENT_STAY_REASON_HU
 : DEFAULT_AI_COURT_CLAIM_REASON_HU
 );
 }
 };

 const handleDownloadDocx = async () => {
 setIsExporting(true);
 try {
 const blob = await buildDocxBlob(rendered.title, rendered.contentText);
 const safeFile =`${selectedMeta.id}-${new Date().toISOString().slice(0, 10)}.docx`;
 triggerBlobDownload(blob, safeFile);
 onRecordGenerated({
 templateId: selectedMeta.id,
 title: rendered.title,
 contentText: rendered.contentText,
 includesAiText: rendered.includesAiText,
 deAnonymized: deAnonymizeLocally,
 sourceFormCitation: rendered.sourceFormCitation,
 });
 } finally {
 setIsExporting(false);
 }
 };

 const handleDownloadPdf = async () => {
 setIsExporting(true);
 try {
 const blob = await buildPdfBlob(rendered.title, rendered.contentText);
 const safeFile =`${selectedMeta.id}-${new Date().toISOString().slice(0, 10)}.pdf`;
 triggerBlobDownload(blob, safeFile);
 onRecordGenerated({
 templateId: selectedMeta.id,
 title: rendered.title,
 contentText: rendered.contentText,
 includesAiText: rendered.includesAiText,
 deAnonymized: deAnonymizeLocally,
 sourceFormCitation: rendered.sourceFormCitation,
 });
 } finally {
 setIsExporting(false);
 }
 };

 return (
 <div className="space-y-6">
 {/* 1. BKFSZ Links ONLY — never copied or regenerated */}
 <section className="no-print rounded-2xl bg-white p-5 shadow-sm space-y-3">
 <div>
 <h2 className="text-lg font-bold text-[#14171f]">{ui.bkfszSectionTitle}</h2>
 <p className="text-xs text-[#555e70]">{ui.bkfszSectionNote}</p>
 </div>

 <div className="grid gap-3 md:grid-cols-2">
 <div
 className={`rounded-xl p-4 ${
 !isDebtCollector ? '] bg-[#edf3ff]' : ' bg-[#faf7f2]'
 }`}
 >
 <div className="flex items-center justify-between gap-2">
 <h3 className="text-sm font-bold text-[#14171f]">
 {lang === 'en' ? BKFSZ_LINKS.originalBank.nameEn : BKFSZ_LINKS.originalBank.name}
 </h3>
 {!isDebtCollector && (
 <span className="rounded-full bg-[#1a47c4] px-2 py-0.5 text-[10px] font-semibold text-white">
 {lang === 'en' ? 'Matches your case' : 'Illik az ügyéhez'}
 </span>
 )}
 </div>
 <p className="mt-1.5 text-xs text-[#555e70]">
 {lang === 'en' ? BKFSZ_LINKS.originalBank.noteEn : BKFSZ_LINKS.originalBank.noteHu}
 </p>
 <a
 href={BKFSZ_LINKS.originalBank.url}
 target="_blank"
 rel="noopener noreferrer"
 className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-white px-3 py-1.5 text-xs font-semibold text-[#1a47c4] hover:bg-[#edf3ff]"
 data-testid="bkfsz-bank-link"
 >
 Tisztelt-Hitelezo-nyomtatvany.pdf
 <ExternalLink className="h-3.5 w-3.5"/>
 </a>
 </div>

 <div
 className={`rounded-xl p-4 ${
 isDebtCollector ? '] bg-[#edf3ff]' : ' bg-[#faf7f2]'
 }`}
 >
 <div className="flex items-center justify-between gap-2">
 <h3 className="text-sm font-bold text-[#14171f]">
 {lang === 'en' ? BKFSZ_LINKS.debtCollector.nameEn : BKFSZ_LINKS.debtCollector.name}
 </h3>
 {isDebtCollector && (
 <span className="rounded-full bg-[#1a47c4] px-2 py-0.5 text-[10px] font-semibold text-white">
 {lang === 'en' ? 'Matches your case' : 'Illik az ügyéhez'}
 </span>
 )}
 </div>
 <p className="mt-1.5 text-xs text-[#555e70]">
 {lang === 'en' ? BKFSZ_LINKS.debtCollector.noteEn : BKFSZ_LINKS.debtCollector.noteHu}
 </p>
 <a
 href={BKFSZ_LINKS.debtCollector.url}
 target="_blank"
 rel="noopener noreferrer"
 className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-white px-3 py-1.5 text-xs font-semibold text-[#1a47c4] hover:bg-[#edf3ff]"
 data-testid="bkfsz-collector-link"
 >
 Tisztelt-Engedmenyes-nyomtatvany.pdf
 <ExternalLink className="h-3.5 w-3.5"/>
 </a>
 </div>
 </div>
 </section>

 {/* 2. Official Pre-Filled Forms + Facts-Only Lawyer Summary */}
 <section className="rounded-2xl bg-white p-5 shadow-sm space-y-5">
 <div className="no-print space-y-4">
 <h2 className="text-lg font-bold text-[#14171f]">{ui.officialFormsTitle}</h2>

 {/* Template selector pills */}
 <div className="flex flex-wrap gap-2">
 {availableTemplates.map((tpl) => {
 const active = tpl.id === selectedMeta.id;
 return (
 <button
 key={tpl.id}
 type="button"
 onClick={() => {
 setSelectedId(tpl.id);
 setIncludeAiSuggestedReason(false);
 setEditedAiReason('');
 }}
 className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
 active
 ? '] bg-[#1a47c4] text-white'
 : ' bg-[#faf7f2] text-[#14171f] hover:bg-[#f3ede2]'
 }`}
 data-testid={`template-tab-${tpl.id}`}
 >
 {lang === 'en' ? tpl.titleEn : tpl.titleHu}
 </button>
 );
 })}
 </div>

 {/* Official Source Citation & Procedural Notes */}
 <div className="rounded-xl bg-[#faf7f2] p-3.5 text-xs space-y-1.5">
 <p className="font-semibold text-[#14171f]">
 {lang === 'en' ? 'Official source:' : 'Hivatalos forrásűrlap:'}{' '}
 <span className="font-normal text-[#555e70]">
 {lang === 'en' ? selectedMeta.sourceFormEn : selectedMeta.sourceFormHu}
 </span>
 </p>
 {(selectedMeta.importantNoteHu || selectedMeta.importantNoteEn) && (
 <p className="rounded-lg bg-[#fffbeb] px-3 py-2 font-medium text-[#78350f]">
 {lang === 'en' ? selectedMeta.importantNoteEn : selectedMeta.importantNoteHu}
 </p>
 )}
 </div>

 {/* Opt-in [AI-WRITTEN] toggles */}
 <div className="space-y-2.5 rounded-xl bg-[#faf7f2] p-4">
 {selectedMeta.id !== 'lawyer_summary' && analysis?.limitationRebuttalApplicable && (
 <label className="flex items-start gap-2.5 text-xs text-[#14171f] cursor-pointer">
 <input
 type="checkbox"
 checked={includeLimitationRebuttal}
 onChange={(e) => setIncludeLimitationRebuttal(e.target.checked)}
 className="mt-0.5 h-4 w-4 accent-[#1a47c4]"
 />
 <span>
 <strong>
 {lang === 'en'
 ? 'Add C-679/24 limitation rebuttal section [AI-WRITTEN]'
 : 'C-679/24 elévülési kifogás elleni érvelés hozzáadása [AI-WRITTEN]'}
 </strong>{' '}
 — <span className="text-[#92400e]">{FLAGS.AI_WRITTEN[lang]}</span>
 </span>
 </label>
 )}

 {selectedMeta.supportsAiReason && (
 <div className="space-y-2">
 <label className="flex items-start gap-2.5 text-xs text-[#14171f] cursor-pointer">
 <input
 type="checkbox"
 checked={includeAiSuggestedReason}
 onChange={(e) => handleToggleAiReason(e.target.checked)}
 className="mt-0.5 h-4 w-4 accent-[#1a47c4]"
 />
 <span>
 <strong>{ui.includeAiSuggestedText}</strong> —{' '}
 <span className="text-[#92400e]">{FLAGS.AI_WRITTEN[lang]}</span>
 </span>
 </label>

 {includeAiSuggestedReason && (
 <textarea
 rows={5}
 value={editedAiReason}
 onChange={(e) => setEditedAiReason(e.target.value)}
 className="w-full rounded-lg bg-white p-2.5 text-xs text-[#14171f]"
 />
 )}
 </div>
 )}

 {/* Local De-anonymization Vault Toggle */}
 <div className="pt-3 space-y-2">
 <div className="flex flex-wrap gap-4 text-xs">
 <label className="flex items-center gap-2 cursor-pointer font-medium">
 <input
 type="radio"
 name="vaultMode"
 checked={!deAnonymizeLocally}
 onChange={() => setDeAnonymizeLocally(false)}
 className="accent-[#1a47c4]"
 />
 {ui.keepPlaceholdersToggle}
 </label>
 <label className="flex items-center gap-2 cursor-pointer font-medium">
 <input
 type="radio"
 name="vaultMode"
 checked={deAnonymizeLocally}
 onChange={() => setDeAnonymizeLocally(true)}
 className="accent-[#1a47c4]"
 />
 {ui.fillRealDetailsToggle}
 </label>
 </div>

 {deAnonymizeLocally && (
 <div className="grid gap-2 pt-1 sm:grid-cols-2 lg:grid-cols-4">
 <input
 type="text"
 placeholder={lang === 'en' ? 'Your full name (local only)' : 'Teljes neve (csak helyben)'}
 value={caseRecord.localApplicant?.fullName ?? ''}
 onChange={(e) =>
 onUpdateLocalApplicant({
 ...caseRecord.localApplicant,
 fullName: e.target.value,
 })
 }
 className="rounded-lg bg-white px-2.5 py-1.5 text-xs"
 />
 <input
 type="text"
 placeholder={lang === 'en' ? 'Address (local only)' : 'Lakcíme (csak helyben)'}
 value={caseRecord.localApplicant?.address ?? ''}
 onChange={(e) =>
 onUpdateLocalApplicant({
 ...caseRecord.localApplicant,
 address: e.target.value,
 })
 }
 className="rounded-lg bg-white px-2.5 py-1.5 text-xs"
 />
 <input
 type="email"
 placeholder="E-mail"
 value={caseRecord.localApplicant?.email ?? ''}
 onChange={(e) =>
 onUpdateLocalApplicant({
 ...caseRecord.localApplicant,
 email: e.target.value,
 })
 }
 className="rounded-lg bg-white px-2.5 py-1.5 text-xs"
 />
 <input
 type="text"
 placeholder={lang === 'en' ? 'Phone' : 'Telefonszám'}
 value={caseRecord.localApplicant?.phone ?? ''}
 onChange={(e) =>
 onUpdateLocalApplicant({
 ...caseRecord.localApplicant,
 phone: e.target.value,
 })
 }
 className="rounded-lg bg-white px-2.5 py-1.5 text-xs"
 />
 </div>
 )}
 </div>
 </div>

 {/* Export action buttons */}
 <div className="flex flex-wrap gap-2">
 <button
 type="button"
 disabled={isExporting}
 onClick={handleDownloadDocx}
 className="inline-flex items-center gap-2 rounded-xl bg-[#1a47c4] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#153aa3] disabled:opacity-50"
 data-testid="download-docx-btn"
 >
 <Download className="h-4 w-4"/>
 {ui.downloadDocx}
 </button>
 <button
 type="button"
 disabled={isExporting}
 onClick={handleDownloadPdf}
 className="inline-flex items-center gap-2 rounded-xl bg-[#faf7f2] px-4 py-2.5 text-xs font-semibold text-[#14171f] hover:bg-[#f3ede2]"
 >
 <FileDown className="h-4 w-4"/>
 {ui.downloadPdf}
 </button>
 <button
 type="button"
 onClick={() => window.print()}
 className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-xs font-semibold text-[#14171f] hover:bg-[#f3ede2]"
 >
 <Printer className="h-4 w-4"/>
 {ui.printPdf}
 </button>
 </div>
 </div>

 {/* Rendered document preview (also printable via @media print) */}
 <pre
 className="print-only-doc max-h-[520px] overflow-y-auto whitespace-pre-wrap rounded-xl bg-[#faf7f2] p-5 font-mono text-xs leading-relaxed text-[#14171f]"
 data-testid="document-preview"
 >
 {rendered.contentText}
 </pre>
 </section>

 {/* 3. Official Human Help Card — STRICTLY MNB & PBT ONLY (NO BKFSZ help contact per spec) */}
 <section
 className="no-print rounded-2xl bg-[#ecf7f1] p-5 space-y-3"
 data-testid="official-help-card"
 >
 <div className="flex items-start gap-3">
 <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-[#0f8a5f]"/>
 <div>
 <h3 className="text-base font-bold text-[#14171f]">{ui.helpCardTitle}</h3>
 <p className="mt-0.5 text-xs text-[#555e70]">{ui.helpCardBody}</p>
 </div>
 </div>
 <div className="grid gap-3 md:grid-cols-2">
 {OFFICIAL_HELP_PORTALS.map((portal) => (
 <a
 key={portal.id}
 href={portal.url}
 target="_blank"
 rel="noopener noreferrer"
 className="block rounded-xl bg-white p-4 ]"
 >
 <div className="flex items-center justify-between gap-2">
 <span className="text-sm font-bold text-[#1a47c4]">
 {lang === 'en' ? portal.nameEn : portal.nameHu}
 </span>
 <ExternalLink className="h-4 w-4 shrink-0 text-[#1a47c4]"/>
 </div>
 <p className="mt-1 text-xs text-[#555e70]">
 {lang === 'en' ? portal.addressEn : portal.addressHu}
 </p>
 </a>
 ))}
 </div>
 </section>
 </div>
 );
}
