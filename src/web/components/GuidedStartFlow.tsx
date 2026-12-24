import { AlertTriangle, ArrowLeft, ExternalLink, FileText, ShieldAlert } from 'lucide-react';
import type {
 BorrowerRole,
 GuidedStartAnswers,
 Language,
 LoanStatusAnswer,
 PaperAvailability,
} from '../types';
import { BKFSZ_LINKS, BORROWER_ROLES, OFFICIAL_HELP_PORTALS } from '../legal/corpus';
import { t } from '../i18n/strings';

interface Props {
 lang: Language;
 answers: GuidedStartAnswers;
 onChange: (next: GuidedStartAnswers) => void;
 onBackToUpload: () => void;
 onGoToDocuments: () => void;
}

const LOAN_STATUS_OPTIONS: Array<{ id: LoanStatusAnswer; hu: string; en: string }> = [
 { id: 'still_paying', hu: 'Még mindig fizetem a hitelt', en: 'Still paying the loan' },
 { id: 'converted_2015', hu: '2015-ben forintosították', en: 'Converted to HUF in 2015' },
 { id: 'terminated', hu: 'A bank felmondta a szerződést', en: 'Terminated by the bank (felmondás)' },
 { id: 'assigned_to_collector', hu: 'Követeléskezelőnek adták el (engedményezés)', en: 'Sold to a debt collector (engedményezés)' },
 { id: 'under_enforcement', hu: 'Végrehajtás alatt áll', en: 'Under active enforcement (végrehajtás)' },
 {
 id: 'post_foreclosure_residual',
 hu: 'Az ingatlant már eladták/elárverezték, de maradványtartozás maradt',
 en: 'Property already sold/foreclosed, residual debt remains (maradványtartozás)',
 },
 { id: 'repaid_or_refinanced', hu: 'Teljesen visszafizettem vagy kiváltottam', en: 'Fully repaid or refinanced' },
];

const PAPER_OPTIONS: Array<{ id: PaperAvailability; hu: string; en: string }> = [
 { id: 'contract', hu: 'Kölcsönszerződés', en: 'Loan contract' },
 { id: 'settlement_2015', hu: '2015-ös elszámoló levél', en: '2015 settlement letter' },
 { id: 'payment_history', hu: 'Befizetési kimutatás / banki kivonatok', en: 'Payment history / bank statements' },
 { id: 'termination_letter', hu: 'Felmondó levél', en: 'Termination letter' },
 { id: 'assignment_notice', hu: 'Engedményezési értesítő', en: 'Assignment notice' },
 { id: 'enforcement_papers', hu: 'Végrehajtási iratok', en: 'Enforcement papers' },
 { id: 'none', hu: 'Egyik sincs meg', en: 'None of these' },
];

export function GuidedStartFlow({
 lang,
 answers,
 onChange,
 onBackToUpload,
 onGoToDocuments,
}: Props) {
 const ui = t(lang);

 const togglePaper = (paper: PaperAvailability) => {
 let nextPapers: PaperAvailability[];
 if (paper === 'none') {
 nextPapers = answers.papersHave.includes('none') ? [] : ['none'];
 } else {
 const withoutNone = answers.papersHave.filter((p) => p !== 'none');
 nextPapers = withoutNone.includes(paper)
 ? withoutNone.filter((p) => p !== paper)
 : [...withoutNone, paper];
 }
 onChange({ ...answers, papersHave: nextPapers, completedAt: new Date().toISOString() });
 };

 const isComplete =
 answers.loanStatus !== null &&
 answers.borrowerRole !== null &&
 answers.papersHave.length > 0;

 const isCollector = answers.loanStatus === 'assigned_to_collector';
 const isEmergency =
 answers.loanStatus === 'under_enforcement' ||
 answers.loanStatus === 'post_foreclosure_residual' ||
 answers.papersHave.includes('enforcement_papers');

 const recommendedBkfsz = isCollector ? BKFSZ_LINKS.debtCollector : BKFSZ_LINKS.originalBank;

 return (
 <div className="space-y-6"data-testid="guided-start-flow">
 <div className="flex flex-wrap items-center justify-between gap-3">
 <div>
 <span className="inline-block rounded-full bg-[#edf3ff] px-3 py-1 text-xs font-semibold text-[#1a47c4]">
 {lang === 'en'
 ? 'Guided start — 0 documents, 0 MB download'
 : 'Irányított indulás — papírok és modell letöltése nélkül'}
 </span>
 <h2 className="mt-2 text-2xl font-bold text-[#14171f]">{ui.guidedButton}</h2>
 <p className="mt-1 text-sm text-[#555e70]">
 {lang === 'en'
 ? 'Answer three short questions to see which form to start with and how to request your missing papers. Your answers are saved locally and pre-fill your case once documents arrive.'
 : 'Válaszoljon három rövid kérdésre, hogy lássa, melyik nyomtatvánnyal kezdjen, és hogyan kérheti ki a hiányzó papírjait. A válaszait helyben mentjük, és később előre kitöltik az ügyét.'}
 </p>
 </div>

 <button
 type="button"
 onClick={onBackToUpload}
 className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2 text-sm font-medium text-[#14171f] hover:bg-[#f3ede2]"
 >
 <ArrowLeft className="h-4 w-4"/>
 {ui.backToUpload}
 </button>
 </div>

 {/* Question 1 */}
 <section className="rounded-2xl bg-white p-5 shadow-sm">
 <h3 className="text-base font-semibold text-[#14171f]">
 {lang === 'en' ? '1. Where does the loan stand now?' : '1. Hol tart most a hitel?'}
 </h3>
 <div className="mt-3 grid gap-2 sm:grid-cols-2">
 {LOAN_STATUS_OPTIONS.map((opt) => {
 const selected = answers.loanStatus === opt.id;
 return (
 <button
 key={opt.id}
 type="button"
 onClick={() =>
 onChange({
 ...answers,
 loanStatus: opt.id,
 completedAt: new Date().toISOString(),
 })
 }
 className={`rounded-xl px-4 py-3 text-left text-sm transition ${
 selected
 ? '] bg-[#edf3ff] font-semibold text-[#1a47c4]'
 : ' bg-[#faf7f2] text-[#14171f] '
 }`}
 >
 {lang === 'en' ? opt.en : opt.hu}
 </button>
 );
 })}
 </div>
 </section>

 {/* Question 2 */}
 <section className="rounded-2xl bg-white p-5 shadow-sm">
 <h3 className="text-base font-semibold text-[#14171f]">
 {lang === 'en' ? '2. Who are you in the contract?' : '2. Mi az Ön szerepe a szerződésben?'}
 </h3>
 <div className="mt-3 flex flex-wrap gap-2">
 {BORROWER_ROLES.map((role) => {
 const selected = answers.borrowerRole === role.id;
 return (
 <button
 key={role.id}
 type="button"
 onClick={() =>
 onChange({
 ...answers,
 borrowerRole: role.id as BorrowerRole,
 completedAt: new Date().toISOString(),
 })
 }
 className={`rounded-xl px-4 py-2.5 text-sm transition ${
 selected
 ? '] bg-[#edf3ff] font-semibold text-[#1a47c4]'
 : ' bg-[#faf7f2] text-[#14171f] '
 }`}
 >
 {lang === 'en' ? role.en : role.hu}
 </button>
 );
 })}
 </div>
 </section>

 {/* Question 3 */}
 <section className="rounded-2xl bg-white p-5 shadow-sm">
 <h3 className="text-base font-semibold text-[#14171f]">
 {lang === 'en' ? '3. Which papers do you still have?' : '3. Mely papírjai vannak meg jelenleg?'}
 </h3>
 <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
 {PAPER_OPTIONS.map((opt) => {
 const checked = answers.papersHave.includes(opt.id);
 return (
 <label
 key={opt.id}
 className={`flex cursor-pointer items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-sm transition ${
 checked
 ? '] bg-[#ecf7f1] font-medium text-[#14171f]'
 : ' bg-[#faf7f2] text-[#14171f]'
 }`}
 >
 <input
 type="checkbox"
 checked={checked}
 onChange={() => togglePaper(opt.id)}
 className="h-4 w-4 accent-[#0f8a5f]"
 />
 <span>{lang === 'en' ? opt.en : opt.hu}</span>
 </label>
 );
 })}
 </div>
 </section>

 {/* Output Path */}
 {isComplete && (
 <div className="space-y-4"data-testid="guided-start-result">
 {/* Don't sign warning when collector is involved */}
 {(isCollector || answers.loanStatus === 'terminated') && (
 <div className="rounded-2xl ] bg-[#fff5f2] p-5">
 <div className="flex items-start gap-3">
 <ShieldAlert className="mt-0.5 h-6 w-6 shrink-0 text-[#d94326]"/>
 <div>
 <h4 className="text-base font-bold text-[#9a220c]">{ui.dontSignTitle}</h4>
 <p className="mt-1 text-sm leading-relaxed text-[#14171f]">{ui.dontSignBody}</p>
 </div>
 </div>
 </div>
 )}

 {/* Active Enforcement Emergency Banner */}
 {isEmergency && (
 <div className="rounded-2xl ] bg-[#fef2f2] p-5">
 <div className="flex items-start gap-3">
 <AlertTriangle className="mt-0.5 h-6 w-6 shrink-0 text-[#d94326]"/>
 <div className="space-y-2">
 <h4 className="text-base font-bold text-[#9a220c]">{ui.enforcementBannerTitle}</h4>
 <p className="text-sm text-[#14171f]">{ui.enforcementBannerBody}</p>
 <div className="flex flex-wrap gap-2 pt-1">
 {OFFICIAL_HELP_PORTALS.map((portal) => (
 <a
 key={portal.id}
 href={portal.url}
 target="_blank"
 rel="noopener noreferrer"
 className="inline-flex items-center gap-1.5 rounded-lg bg-white px-3 py-1.5 text-xs font-semibold text-[#1a47c4] shadow-xs hover:bg-[#edf3ff]"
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

 {/* Recommended starting path — strictly NO forint amount */}
 <div className="rounded-2xl bg-[#ecf7f1] p-5 space-y-4">
 <div>
 <h4 className="text-lg font-bold text-[#14171f]">
 {lang === 'en' ? 'Your recommended first step' : 'Az Önnek javasolt első lépés'}
 </h4>
 <p className="mt-1 text-sm text-[#555e70]">
 {lang === 'en'
 ? 'No forint amount is shown in guided mode because no confirmed contract figures have been entered yet.'
 : 'Ebben az irányított módban nem mutatunk forintösszeget, mert még nincsenek megerősített szerződéses számok.'}
 </p>
 </div>

 <div className="grid gap-3 md:grid-cols-2">
 <div className="rounded-xl bg-white p-4">
 <p className="text-xs font-semibold uppercase tracking-wide text-[#555e70]">
 {lang === 'en' ? 'Step A — Request full payment history & statement' : 'A lépés — Elszámolás és iratok kikérése (BKFSZ hivatkozás)'}
 </p>
 <p className="mt-1 text-sm font-semibold text-[#14171f]">
 {lang === 'en' ? recommendedBkfsz.nameEn : recommendedBkfsz.name}
 </p>
 <p className="mt-1 text-xs text-[#555e70]">
 {lang === 'en' ? recommendedBkfsz.noteEn : recommendedBkfsz.noteHu}
 </p>
 <a
 href={recommendedBkfsz.url}
 target="_blank"
 rel="noopener noreferrer"
 className="mt-3 inline-flex items-center gap-2 rounded-lg bg-[#1a47c4] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#153aa3]"
 >
 {lang === 'en' ? 'Open BKFSZ form (PDF)' : 'BKFSZ nyomtatvány megnyitása (PDF)'}
 <ExternalLink className="h-3.5 w-3.5"/>
 </a>
 </div>

 <div className="rounded-xl bg-white p-4">
 <p className="text-xs font-semibold uppercase tracking-wide text-[#555e70]">
 {lang === 'en'
 ? 'Step B — Official complaint to bank / MNB / Enforcement stay'
 : 'B lépés — Hivatalos banki panasz / iratbekérő / felfüggesztés'}
 </p>
 <p className="mt-1 text-sm text-[#14171f]">
 {lang === 'en'
 ? 'Prepare the official MNB “Fogyasztói panasz szolgáltatónak” form to request your contract, 2015 settlement statement, and full payment history (30-day statutory reply window).'
 : 'Előkészítheti a hivatalos MNB „Fogyasztói panasz szolgáltatónak” űrlapot, amellyel kikérheti a szerződést, a 2015-ös elszámoló levelet és a teljes befizetési kimutatást (30 napos válaszadási határidő).'}
 </p>
 <button
 type="button"
 onClick={onGoToDocuments}
 className="mt-3 inline-flex items-center gap-2 rounded-lg bg-[#0f8a5f] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#0c724e]"
 >
 <FileText className="h-3.5 w-3.5"/>
 {lang === 'en' ? 'Open official forms' : 'Hivatalos űrlapok megnyitása'}
 </button>
 </div>
 </div>
 </div>
 </div>
 )}
 </div>
 );
}
