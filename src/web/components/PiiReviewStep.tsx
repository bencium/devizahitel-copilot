import { useState } from 'react';
import { Eye, EyeOff, Plus, ShieldCheck } from 'lucide-react';
import type { AppMode, Language, PiiEntity } from '../types';
import {
 buildHighlightedSegments,
 PII_CATEGORY_LABELS,
} from '../pii/detector';
import { t } from '../i18n/strings';

interface Props {
 lang: Language;
 mode: AppMode;
 rawText: string;
 entities: PiiEntity[];
 customRedactions: string[];
 onToggleEntity: (id: string) => void;
 onSetAllRedacted: (redacted: boolean) => void;
 onAddCustomRedaction: (term: string) => void;
 onRemoveCustomRedaction: (term: string) => void;
 onEditRawText: (nextText: string) => void;
 onProceedToAnalyze: () => void;
 isAnalyzing: boolean;
}

export function PiiReviewStep({
 lang,
 mode,
 rawText,
 entities,
 customRedactions,
 onToggleEntity,
 onSetAllRedacted,
 onAddCustomRedaction,
 onRemoveCustomRedaction,
 onEditRawText,
 onProceedToAnalyze,
 isAnalyzing,
}: Props) {
 const ui = t(lang);
 const [customInput, setCustomInput] = useState('');
 const [editMode, setEditMode] = useState(false);

 const segments = buildHighlightedSegments(rawText, entities);
 const redactedCount = entities.filter((e) => e.redacted).length;

 const handleAddCustom = (e: React.FormEvent) => {
 e.preventDefault();
 const trimmed = customInput.trim();
 if (trimmed.length >= 2) {
 onAddCustomRedaction(trimmed);
 setCustomInput('');
 }
 };

 return (
 <div className="space-y-5">
 <div className="rounded-2xl bg-[#ecf7f1] p-4">
 <div className="flex items-start gap-3">
 <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[#0f8a5f]"/>
 <div>
 <h2 className="text-lg font-bold text-[#14171f]">
 {mode === 'lawyer' ? ui.privacyTitleLawyer : ui.privacyTitleVictim}
 </h2>
 <p className="mt-0.5 text-sm text-[#555e70]">
 {mode === 'lawyer' ? ui.privacySubtitleLawyer : ui.privacySubtitleVictim}
 </p>
 </div>
 </div>
 </div>

 {/* Custom name/word redaction */}
 <div className="rounded-2xl bg-white p-4 shadow-sm space-y-3">
 <form onSubmit={handleAddCustom} className="flex flex-wrap gap-2">
 <input
 type="text"
 value={customInput}
 onChange={(e) => setCustomInput(e.target.value)}
 placeholder={ui.customRedactPlaceholder}
 className="min-w-[240px] flex-1 rounded-xl bg-[#faf7f2] px-3.5 py-2 text-sm text-[#14171f] ]"
 />
 <button
 type="submit"
 className="inline-flex items-center gap-1.5 rounded-xl bg-[#1a47c4] px-4 py-2 text-sm font-semibold text-white hover:bg-[#153aa3]"
 >
 <Plus className="h-4 w-4"/>
 {ui.customRedactAdd}
 </button>
 </form>

 {customRedactions.length > 0 && (
 <div className="flex flex-wrap gap-2">
 {customRedactions.map((term) => (
 <span
 key={term}
 className="inline-flex items-center gap-1.5 rounded-full bg-fuchsia-100 px-3 py-1 text-xs font-medium text-fuchsia-900"
 >
 {term}
 <button
 type="button"
 onClick={() => onRemoveCustomRedaction(term)}
 className="ml-1 font-bold hover:text-red-700"
 aria-label={`Remove ${term}`}
 >
 ×
 </button>
 </span>
 ))}
 </div>
 )}

 <div className="flex flex-wrap items-center justify-between gap-2 pt-3">
 <div className="text-xs text-[#555e70]">
 {lang === 'en'
 ?`Detected items: ${entities.length} (${redactedCount} currently masked)`
 :`Talált személyes adat: ${entities.length} db (${redactedCount} elrejtve)`}
 </div>
 <div className="flex flex-wrap gap-2">
 <button
 type="button"
 onClick={() => onSetAllRedacted(true)}
 className="rounded-lg bg-[#faf7f2] px-3 py-1.5 text-xs font-medium text-[#14171f] hover:bg-[#f3ede2]"
 >
 {ui.redactAll}
 </button>
 <button
 type="button"
 onClick={() => onSetAllRedacted(false)}
 className="rounded-lg bg-[#faf7f2] px-3 py-1.5 text-xs font-medium text-[#14171f] hover:bg-[#f3ede2]"
 >
 {ui.unredactAll}
 </button>
 <button
 type="button"
 onClick={() => setEditMode((v) => !v)}
 className="inline-flex items-center gap-1 rounded-lg bg-[#edf3ff] px-3 py-1.5 text-xs font-semibold text-[#1a47c4]"
 >
 {editMode ? (
 <>
 <Eye className="h-3.5 w-3.5"/>
 {lang === 'en' ? 'Highlighted preview' : 'Kiemelt előnézet'}
 </>
 ) : (
 <>
 <EyeOff className="h-3.5 w-3.5"/>
 {lang === 'en' ? 'Edit raw text' : 'Szöveg szerkesztése'}
 </>
 )}
 </button>
 </div>
 </div>
 </div>

 {/* Detected items quick toggle pills */}
 {entities.length > 0 && (
 <div className="flex flex-wrap gap-1.5">
 {entities.slice(0, 40).map((entity) => {
 const meta = PII_CATEGORY_LABELS[entity.category];
 return (
 <button
 key={entity.id}
 type="button"
 onClick={() => onToggleEntity(entity.id)}
 className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs transition ${
 entity.redacted
 ? meta.colorClass
 : ' bg-white text-[#555e70] line-through'
 }`}
 >
 <span className="font-semibold">{lang === 'en' ? meta.en : meta.hu}:</span>
 <span>{entity.redacted ? entity.placeholder : entity.original}</span>
 </button>
 );
 })}
 </div>
 )}

 {/* Synchronized Highlighted Preview or Raw Editor */}
 <div className="rounded-2xl bg-white p-4 shadow-sm">
 {editMode ? (
 <textarea
 value={rawText}
 onChange={(e) => onEditRawText(e.target.value)}
 rows={14}
 className="w-full rounded-xl bg-[#faf7f2] p-3 font-mono text-xs leading-relaxed text-[#14171f]"
 />
 ) : (
 <div className="max-h-96 overflow-y-auto whitespace-pre-wrap rounded-xl bg-[#faf7f2] p-4 text-sm leading-relaxed text-[#14171f]">
 {segments.map((seg, idx) =>
 seg.entity ? (
 <button
 key={`${seg.entity.id}-${idx}`}
 type="button"
 onClick={() => onToggleEntity(seg.entity!.id)}
 title={
 lang === 'en'
 ?`Click to toggle (${seg.entity.original})`
 :`Kattintson a váltáshoz (${seg.entity.original})`
 }
 className={`mx-0.5 inline rounded px-1 py-0.5 text-xs font-semibold ${
 seg.entity.redacted
 ? PII_CATEGORY_LABELS[seg.entity.category].colorClass
 : ' bg-white text-[#14171f]'
 }`}
 >
 {seg.text}
 </button>
 ) : (
 <span key={idx}>{seg.text}</span>
 )
 )}
 </div>
 )}
 </div>

 <div className="flex justify-end">
 <button
 type="button"
 onClick={onProceedToAnalyze}
 disabled={isAnalyzing || !rawText.trim()}
 className="rounded-xl bg-[#1a47c4] px-6 py-3 text-sm font-semibold text-white shadow-sm hover:bg-[#153aa3] disabled:opacity-50"
 data-testid="run-analysis-btn"
 >
 {isAnalyzing
 ? lang === 'en'
 ? 'Analyzing locally…'
 : 'Helyi vizsgálat folyamatban…'
 : mode === 'lawyer'
 ? ui.analyzeActionLawyer
 : ui.analyzeActionVictim}
 </button>
 </div>
 </div>
 );
}
