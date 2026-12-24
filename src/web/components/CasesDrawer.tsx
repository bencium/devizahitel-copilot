import { useState } from 'react';
import { Download, FolderPlus, Search, Trash2, Upload } from 'lucide-react';
import type { CaseRecord, Language } from '../types';
import { t } from '../i18n/strings';

interface Props {
 lang: Language;
 cases: CaseRecord[];
 activeCaseId: string;
 onSelectCase: (id: string) => void;
 onCreateCase: (title: string) => void;
 onDeleteCase: (id: string) => void;
 onExportBundle: (id: string) => void;
 onImportBundle: (file: File) => void;
 onWipeAllData: () => void;
}

export function CasesDrawer({
 lang,
 cases,
 activeCaseId,
 onSelectCase,
 onCreateCase,
 onDeleteCase,
 onExportBundle,
 onImportBundle,
 onWipeAllData,
}: Props) {
 const ui = t(lang);
 const [search, setSearch] = useState('');
 const [newTitle, setNewTitle] = useState('');

 const filtered = cases.filter(
 (c) =>
 c.title.toLowerCase().includes(search.toLowerCase()) ||
 c.tags.some((tag) => tag.toLowerCase().includes(search.toLowerCase()))
 );

 const handleCreate = (e: React.FormEvent) => {
 e.preventDefault();
 const title =
 newTitle.trim() ||
 (lang === 'en' ?`FX Loan Case (${cases.length + 1})`:`Devizahitel ügy (${cases.length + 1})`);
 onCreateCase(title);
 setNewTitle('');
 };

 return (
 <div className="space-y-5">
 <div className="rounded-2xl bg-white p-5 shadow-sm space-y-4">
 <div className="flex flex-wrap items-center justify-between gap-3">
 <div>
 <h2 className="text-lg font-bold text-[#14171f]">
 {lang === 'en' ? 'Local Case Workspace (IndexedDB)' : 'Helyi ügyek kezelése (ezen a gépen)'}
 </h2>
 <p className="text-xs text-[#555e70]">
 {lang === 'en'
 ? 'All cases, files, analyses, and drafts stay in this browser only. Export .json backups or wipe everything on shared computers.'
 : 'Minden ügy, feltöltött irat és elemzés kizárólag ebben a böngészőben tárolódik. Készíthet .json biztonsági mentést, vagy egy kattintással törölhet mindent.'}
 </p>
 </div>

 <div className="flex flex-wrap gap-2">
 <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#faf7f2] px-3 py-2 text-xs font-semibold text-[#14171f] hover:bg-[#f3ede2]">
 <Upload className="h-3.5 w-3.5"/>
 {ui.importBackup}
 <input
 type="file"
 accept=".json"
 className="hidden"
 onChange={(e) => {
 const f = e.target.files?.[0];
 if (f) onImportBundle(f);
 e.target.value = '';
 }}
 />
 </label>

 <button
 type="button"
 onClick={onWipeAllData}
 className="inline-flex items-center gap-1.5 rounded-xl bg-[#d94326] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#b5331a]"
 data-testid="wipe-all-btn"
 >
 <Trash2 className="h-3.5 w-3.5"/>
 {ui.wipeAllData}
 </button>
 </div>
 </div>

 {/* Create & search */}
 <div className="grid gap-3 md:grid-cols-2">
 <form onSubmit={handleCreate} className="flex gap-2">
 <input
 type="text"
 value={newTitle}
 onChange={(e) => setNewTitle(e.target.value)}
 placeholder={lang === 'en' ? 'New case name…' : 'Új ügy neve…'}
 className="flex-1 rounded-xl bg-[#faf7f2] px-3 py-2 text-sm"
 />
 <button
 type="submit"
 className="inline-flex items-center gap-1.5 rounded-xl bg-[#1a47c4] px-4 py-2 text-xs font-semibold text-white hover:bg-[#153aa3]"
 >
 <FolderPlus className="h-4 w-4"/>
 {lang === 'en' ? 'New' : 'Új ügy'}
 </button>
 </form>

 <div className="relative">
 <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#555e70]"/>
 <input
 type="text"
 value={search}
 onChange={(e) => setSearch(e.target.value)}
 placeholder={lang === 'en' ? 'Search cases…' : 'Ügyek keresése…'}
 className="w-full rounded-xl bg-[#faf7f2] py-2 pl-9 pr-3 text-sm"
 />
 </div>
 </div>

 {/* Case list */}
 <div className="rounded-xl">
 {filtered.map((c) => {
 const active = c.id === activeCaseId;
 return (
 <div
 key={c.id}
 className={`flex flex-wrap items-center justify-between gap-3 p-3.5 ${
 active ? 'bg-[#edf3ff]' : 'bg-white'
 }`}
 >
 <button
 type="button"
 onClick={() => onSelectCase(c.id)}
 className="text-left flex-1 min-w-[200px]"
 >
 <p className="text-sm font-bold text-[#14171f]">{c.title}</p>
 <p className="text-xs text-[#555e70]">
 {c.status} • {c.updatedAt.slice(0, 16).replace('T', ' ')}
 </p>
 </button>

 <div className="flex items-center gap-2">
 <button
 type="button"
 onClick={() => onExportBundle(c.id)}
 className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1.5 text-xs font-medium text-[#14171f] hover:bg-[#f3ede2]"
 >
 <Download className="h-3.5 w-3.5"/>
 .json
 </button>
 {cases.length > 1 && (
 <button
 type="button"
 onClick={() => onDeleteCase(c.id)}
 className="rounded-lg bg-rose-50 px-2.5 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-100"
 >
 {lang === 'en' ? 'Delete' : 'Törlés'}
 </button>
 )}
 </div>
 </div>
 );
 })}
 </div>
 </div>
 </div>
 );
}
