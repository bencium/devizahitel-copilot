import type { Language } from '../types';

export const FLAGS = {
  BEST_GUESS: {
    hu: 'Becslés — jogász nem ellenőrizte.',
    en: 'Estimate — not checked by a lawyer.',
  },
  AI_WRITTEN: {
    hu: 'Ezt a szöveget mesterséges intelligencia írta — jogász nem ellenőrizte.',
    en: 'This text was written by AI — not checked by a lawyer.',
  },
  NOT_MEASURED: {
    hu: 'A pontosságot valódi szerződéseken még nem mértük.',
    en: 'Accuracy has not yet been measured on real contracts.',
  },
} as const;

export const DATED_DISCLAIMER = {
  hu: 'Ez az eszköz az Európai Unió és Magyarország 2026. decemberi jogállapotára épül. A felhasználó felelőssége, hogy mielőtt bármit tesz, ügyvéddel egyeztessen.',
  en: 'This tool is built on EU and Hungarian law as of December 2026. You are responsible for checking with a lawyer before you act.',
} as const;

export const LAPTOP_NOTICE = {
  hu: 'Ez az alkalmazás laptopon vagy asztali gépen működik jól. Telefonon nem ajánlott.',
  en: 'This app works well on a laptop or desktop. It is not recommended on a phone.',
} as const;

export const LAPTOP_PHONE_HINT = {
  hu: 'Ha csak papíralapú szerződése van, fotózza le az oldalakat telefonon, vigye át a képeket a laptopjára, és ott töltse fel őket.',
  en: 'If you only have paper pages, photograph them on your phone, move the photos to your laptop, and upload them there.',
} as const;

export const MNB_FIVE_YEAR_NOTE = {
  hu: 'Az MNB űrlapja szerint a kérelem feltétele, hogy a jogsértés óta kevesebb mint öt év telt el. Régi szerződésnél az MNB a kérelmet emiatt elutasíthatja.',
  en: 'The MNB form says a request is only accepted if fewer than five years have passed since the infringement. For an old contract the MNB may refuse the request for this reason.',
} as const;

export interface UiStrings {
  appName: string;
  taglineVictim: string;
  taglineLawyer: string;
  modeVictim: string;
  modeLawyer: string;
  guidedButton: string;
  guidedButtonShort: string;
  backToUpload: string;
  navStart: string;
  navPrivacy: string;
  navReview: string;
  navDocuments: string;
  navChart: string;
  navCases: string;
  localBadge: string;
  wipeAllData: string;
  wipeConfirm: string;
  exportBackup: string;
  importBackup: string;
  readinessTitle: string;
  deleteCachedModels: string;
  uploadTitle: string;
  uploadPrimaryHint: string;
  uploadPhotoBackupLabel: string;
  uploadPhotoWarning: string;
  uploadDropPrompt: string;
  pauseOcr: string;
  resumeOcr: string;
  cancelOcr: string;
  privacyTitleVictim: string;
  privacyTitleLawyer: string;
  privacySubtitleVictim: string;
  privacySubtitleLawyer: string;
  customRedactPlaceholder: string;
  customRedactAdd: string;
  redactAll: string;
  unredactAll: string;
  analyzeActionVictim: string;
  analyzeActionLawyer: string;
  confirmFactsTitle: string;
  confirmFactsSubtitle: string;
  sourceExtracted: string;
  sourceUser: string;
  sourceMissing: string;
  confirmFieldBtn: string;
  confirmedBadge: string;
  confirmAllExtracted: string;
  missingInputsBannerTitle: string;
  missingInputsBannerBody: string;
  dontSignTitle: string;
  dontSignBody: string;
  enforcementBannerTitle: string;
  enforcementBannerBody: string;
  infrBannerTitle: string;
  infrBannerBody: string;
  helpCardTitle: string;
  helpCardBody: string;
  documentsTitle: string;
  bkfszSectionTitle: string;
  bkfszSectionNote: string;
  officialFormsTitle: string;
  fillRealDetailsToggle: string;
  keepPlaceholdersToggle: string;
  downloadDocx: string;
  printPdf: string;
  downloadPdf: string;
  includeAiSuggestedText: string;
  notLegalAdviceShort: string;
}

const HU: UiStrings = {
  appName: 'Devizahitel Copilot',
  taglineVictim: 'Nézze át a devizahitel-papírjait saját gépén, ingyen és feltöltés nélkül.',
  taglineLawyer: 'Helyi devizahitel-dokumentumelemző, MNB-számító és hivatalos beadvány-előkészítő.',
  modeVictim: 'Károsult / Egyszerű',
  modeLawyer: 'Ügyvéd / Szakértő',
  guidedButton: 'Nincsenek meg a papírjaim / Nem tudom, hol kezdjem',
  guidedButtonShort: 'Nincsenek meg a papírjaim',
  backToUpload: 'Vissza a dokumentumok feltöltéséhez',
  navStart: '1. Papírok',
  navPrivacy: '2. Személyes adatok elrejtése',
  navReview: '3. Adatok és összeg',
  navDocuments: '4. Nyomtatványok',
  navChart: 'Árfolyam és mérföldkövek',
  navCases: 'Ügyek',
  localBadge: '100% helyben fut • 0 Ft • nincs felhő',
  wipeAllData: 'Összes helyi adat törlése',
  wipeConfirm: 'Biztosan törli az összes helyben tárolt ügyet, dokumentumot és beállítást erről a gépről?',
  exportBackup: 'Ügy mentése (.json)',
  importBackup: 'Ügy betöltése (.json)',
  readinessTitle: 'Gép és helyi feldolgozás állapota',
  deleteCachedModels: 'Tárolt MI-modellek törlése',
  uploadTitle: 'Adja hozzá a hitelpapírjait',
  uploadPrimaryHint: 'Ajánlott: PDF fájlok laptopról (szerződés, 2015-ös elszámoló levél, fizetési kimutatás, banki levelek).',
  uploadPhotoBackupLabel: 'Tartalék megoldás papírhoz: fotók (.jpg, .png, .heic)',
  uploadPhotoWarning: 'A fotók minősége (árnyék, görbület, elmosódás) rontja a szöveg kiolvasásának pontosságát. Ha teheti, PDF-et használjon.',
  uploadDropPrompt: 'Húzza ide a fájlokat, vagy kattintson a kiválasztáshoz',
  pauseOcr: 'Szünet',
  resumeOcr: 'Folytatás',
  cancelOcr: 'Megszakítás',
  privacyTitleVictim: 'Személyes adatok elrejtése',
  privacyTitleLawyer: 'PII ellenőrzés és helyi visszafejtő tároló',
  privacySubtitleVictim: 'Minden feldolgozás ezen a gépen történik. Ha később ügyvédnek vagy fórumnak küldene összefoglalót, itt elrejtheti a nevét, címét és azonosítóit.',
  privacySubtitleLawyer: 'Helyi magyar PII felismerő és csak a munkamenetben tárolt visszafejtő szótár. Egyetlen bájt sem hagyja el a böngészőt.',
  customRedactPlaceholder: 'Saját név vagy szó elrejtése (pl. Kovács János)',
  customRedactAdd: 'Elrejtés',
  redactAll: 'Összes elrejtése',
  unredactAll: 'Összes visszaállítása',
  analyzeActionVictim: 'Papírok átvizsgálása helyben',
  analyzeActionLawyer: 'Dokumentumok elemzése',
  confirmFactsTitle: 'Ellenőrizze és hagyja jóvá a kiolvasott adatokat',
  confirmFactsSubtitle: 'Forintösszeget csak akkor mutatunk, ha minden szükséges adat megvan és Ön jóváhagyta.',
  sourceExtracted: 'A dokumentumból olvastuk ki',
  sourceUser: 'Ön adta meg',
  sourceMissing: 'Hiányzik',
  confirmFieldBtn: 'Jóváhagyom',
  confirmedBadge: 'Jóváhagyva',
  confirmAllExtracted: 'Minden kiolvasott adat jóváhagyása',
  missingInputsBannerTitle: 'Még nem mutatunk forintösszeget',
  missingInputsBannerBody: 'Az alábbi szükséges adatok még hiányoznak vagy nincsenek jóváhagyva. Ez az alkalmazás sosem találgat alapértelmezett számokkal.',
  dontSignTitle: 'NE ÍRJA ALÁ MÉG!',
  dontSignBody: 'A dokumentumok között tartozáselismerő nyilatkozat, részletfizetési megállapodás, egyezségi ajánlat vagy szerződésmódosítás nyomát találtuk. A Ptk. 6:25. § (1) bekezdése alapján a tartozás elismerése, illetve a kötelem megegyezéssel történő módosítása vagy egyezség megszakítja az elévülést, és újraindítja az órát a hitelező javára, sőt igényekről való lemondással is járhat. Aláírás előtt feltétlenül mutassa meg ügyvédnek!',
  enforcementBannerTitle: 'Végrehajtás vagy felszólítás jelei találhatók — sürgős ügy',
  enforcementBannerBody: 'A papírokban végrehajtási lap, közjegyzői záradék, felmondás, árverési hirdetmény vagy maradványtartozás nyomát találtuk. Azonnal forduljon ügyvédhez, használja a hivatalos bírósági végrehajtás-felfüggesztési űrlapot, és keresse fel az alábbi hivatalos fogyasztóvédelmi portálokat.',
  infrBannerTitle: 'EU kötelezettségszegési eljárás: INFR(2026)4022 (2026. december 16.)',
  infrBannerBody: 'Az Európai Bizottság felszólító levelet küldött Magyarországnak a 93/13/EGK irányelv megsértése miatt (hivatalbóli vizsgálat, teljes érvénytelenség korlátozása, rövid határidők, bírósági kontroll nélküli végrehajtás). Fontos: az eljárás önmagában még NEM írja felül a magyar bírósági ítéleteket (Magyarországnak ~2027. februárig, 2 hónapja van válaszolni), de az érvek EU-jogi hivatkozási alapként idézhetők.',
  helpCardTitle: 'Azonnali hivatalos segítség és portálok',
  helpCardBody: 'Ne hagyatkozzon kizárólag program által előkészített iratokra. Sürgős végrehajtásnál vagy jogi kérdésnél keressen ügyvédet és használja a hivatalos magyar hatósági portálokat:',
  documentsTitle: 'Hivatalos nyomtatványok és iratok',
  bkfszSectionTitle: 'BKFSZ nyomtatványok (közvetlen letöltési hivatkozások)',
  bkfszSectionNote: 'Az alkalmazás nem másolja és nem módosítja a BKFSZ nyomtatványok szövegét; közvetlenül a hivatalos letöltési hivatkozást adja meg.',
  officialFormsTitle: 'Előre kitöltött hivatalos űrlapok és összefoglaló',
  fillRealDetailsToggle: 'Valódi személyes adataim beillesztése helyben letöltés előtt',
  keepPlaceholdersToggle: 'Helykitöltők ([BORROWER_1]) megtartása',
  downloadDocx: 'Letöltés (.docx)',
  printPdf: 'Nyomtatás / PDF',
  downloadPdf: 'PDF mentése',
  includeAiSuggestedText: 'MI által javasolt indokolási szöveg beillesztése (opcionális, szerkeszthető)',
  notLegalAdviceShort: 'Nem minősül jogi tanácsadásnak.',
};

const EN: UiStrings = {
  appName: 'Devizahitel Copilot',
  taglineVictim: 'Read your Hungarian FX mortgage papers locally on your own computer — free and never uploaded.',
  taglineLawyer: 'Local-only FX mortgage analyzer, MNB calculator, and official Hungarian filing assistant.',
  modeVictim: 'Borrower / Simple',
  modeLawyer: 'Lawyer / Expert',
  guidedButton: 'I don’t have my papers / I don’t know where to start',
  guidedButtonShort: 'No papers? Start here',
  backToUpload: 'Back to document upload',
  navStart: '1. Papers',
  navPrivacy: '2. Hide personal data',
  navReview: '3. Facts & amounts',
  navDocuments: '4. Official forms',
  navChart: 'FX rates & timeline',
  navCases: 'Cases',
  localBadge: '100% on-device • $0 • zero cloud',
  wipeAllData: 'Wipe all local data',
  wipeConfirm: 'Permanently delete all locally stored cases, files, analyses, and settings from this browser?',
  exportBackup: 'Export case (.json)',
  importBackup: 'Import case (.json)',
  readinessTitle: 'Device & local processing status',
  deleteCachedModels: 'Delete cached AI models',
  uploadTitle: 'Add your loan papers',
  uploadPrimaryHint: 'Recommended: PDF files on a laptop (contract, 2015 settlement letter, payment history, bank correspondence).',
  uploadPhotoBackupLabel: 'Backup path for paper: photos (.jpg, .png, .heic)',
  uploadPhotoWarning: 'Photo quality (shadows, curvature, blur) lowers text reading accuracy. Use PDFs whenever possible.',
  uploadDropPrompt: 'Drop files here or click to select',
  pauseOcr: 'Pause',
  resumeOcr: 'Resume',
  cancelOcr: 'Cancel',
  privacyTitleVictim: 'Hide personal details',
  privacyTitleLawyer: 'PII inspection & local de-anonymization vault',
  privacySubtitleVictim: 'Everything runs on this computer. If you later share a summary with a lawyer or clinic, you can mask your name, address, and IDs here.',
  privacySubtitleLawyer: 'Local Hungarian PII detector with session-only reversible vault. Zero bytes leave the browser.',
  customRedactPlaceholder: 'Add custom name/word to mask (e.g., Kovács János)',
  customRedactAdd: 'Mask',
  redactAll: 'Mask all',
  unredactAll: 'Restore all',
  analyzeActionVictim: 'Check papers locally',
  analyzeActionLawyer: 'Analyze documents',
  confirmFactsTitle: 'Check and confirm extracted facts',
  confirmFactsSubtitle: 'No forint amount is shown until every required input is present and confirmed by you.',
  sourceExtracted: 'Read from your document',
  sourceUser: 'Entered by you',
  sourceMissing: 'Missing',
  confirmFieldBtn: 'Confirm',
  confirmedBadge: 'Confirmed',
  confirmAllExtracted: 'Confirm all extracted values',
  missingInputsBannerTitle: 'No forint amount shown yet',
  missingInputsBannerBody: 'The required inputs below are still missing or unconfirmed. This app never fills in default guesses.',
  dontSignTitle: 'DO NOT SIGN THIS YET!',
  dontSignBody: 'We found wording matching a debt acknowledgement, instalment agreement, settlement offer, or contract amendment. Under Hungarian Civil Code (Ptk.) 6:25 § (1), acknowledging a debt or amending/settling an obligation by agreement interrupts limitation and restarts the clock in the creditor’s favour, and may waive claims. Show this paper to a lawyer before signing.',
  enforcementBannerTitle: 'Active enforcement or foreclosure indicators — urgent',
  enforcementBannerBody: 'We detected signs of an enforcement writ, notarial clause, termination, auction notice, or post-foreclosure residual debt. Consult a lawyer immediately, consider the official court enforcement-stay form, and use the official consumer portals below.',
  infrBannerTitle: 'EU Infringement Proceeding INFR(2026)4022 (16 December 2026)',
  infrBannerBody: 'The European Commission sent a formal notice to Hungary under Directive 93/13/EEC (ex officio review, restrictions on total invalidity, overly short deadlines, enforcement without prior judicial review). Note: this proceeding does NOT automatically overturn existing Hungarian court rulings yet (Hungary has 2 months to reply, until ~Feb 2027), but its four grounds may be cited as persuasive EU-law framing.',
  helpCardTitle: 'Official consumer portals & human help',
  helpCardBody: 'Do not rely solely on software-prepared drafts. If facing enforcement or legal deadlines, consult a qualified lawyer and check the official Hungarian portals:',
  documentsTitle: 'Official forms & case summary',
  bkfszSectionTitle: 'BKFSZ forms (direct links only)',
  bkfszSectionNote: 'This app does not copy, regenerate, or edit BKFSZ form text; it links directly to the matching form.',
  officialFormsTitle: 'Pre-filled official forms & facts-only summary',
  fillRealDetailsToggle: 'Fill in my real personal details locally before download',
  keepPlaceholdersToggle: 'Keep placeholders ([BORROWER_1])',
  downloadDocx: 'Download (.docx)',
  printPdf: 'Print / PDF',
  downloadPdf: 'Save PDF',
  includeAiSuggestedText: 'Insert optional AI-suggested reasoning text (editable)',
  notLegalAdviceShort: 'Not legal advice.',
};

export function t(lang: Language): UiStrings {
  return lang === 'en' ? EN : HU;
}
