# Devizahitel Copilot — Enhancement Specification (`spec.md`)

**Repository:** `bencium/devizahitel-copilot`  
**Baseline Commit:** `74f7bf0` (`feat(ui): add local uploader queue and PII gate`)  
**Status:** Proposed Enhancement Spec  

---

## 0. Read This First

**What this is.** A free web app that helps Hungarian foreign-currency mortgage borrowers read their own loan papers, see what they paid, and get the right forms. It runs entirely on the user's laptop; nothing is uploaded.

**Status (2026-12-24).** Spec only. No code has been written for it yet. No lawyer has reviewed any part of it, and none is available.

**Three flags used in this spec and shown in the app.** Because there is no lawyer, anything that is not copied from an official source carries a visible flag.

| Flag in this spec | Meaning | What the user sees in the app |
|---|---|---|
| `[BEST GUESS]` | Our own reasoning from public rulings. No lawyer checked it. | *„Becslés — jogász nem ellenőrizte."* / "Estimate — not checked by a lawyer." |
| `[AI-WRITTEN]` | Text drafted by AI, not taken from an official form. | *„Ezt a szöveget mesterséges intelligencia írta — jogász nem ellenőrizte."* / "This text was written by AI — not checked by a lawyer." |
| `[NOT MEASURED]` | We could not test this on real documents. | *„A pontosságot valódi szerződéseken még nem mértük."* / "Accuracy has not yet been measured on real contracts." |

**Decisions already made (Bence, December 2026).**
1. Everything runs on the user's device. No cloud AI, no API key, no cost.
2. Laptop app. A phone is only for photographing paper pages.
3. No forint amount is shown until every required input is confirmed by the user.
4. No "chance of winning" score of any kind.
5. No document may be AI-written only. Official forms are filled in; BKFSZ forms are linked; anything else is flagged `[AI-WRITTEN]`.
6. No Chinese-origin models or OCR engines. Models: Gemma 4 or Ministral 3. OCR: Tesseract.
7. BKFSZ is not shown as a help contact. Only its two forms are linked.
8. Disclaimer everywhere: built on EU and Hungarian law as of December 2026; the user is responsible for checking with a lawyer.
9. Build choices follow what is most widely used: React, Vite, TypeScript, Tailwind, Chart.js.

**What is flagged, in one place.**

| Item | Flag | Where |
|---|---|---|
| The three amount calculations | `[BEST GUESS]` | P1.1 |
| Limitation-rebuttal text | `[AI-WRITTEN]` | P0.4 |
| Reasons text suggested for the enforcement-stay form and the court claim form | `[AI-WRITTEN]` | P1.3 |
| Whether the MNB route is open for an old loan | Not decided by the app; the condition is shown to the user | P1.3 |
| Reading accuracy on real contracts | `[NOT MEASURED]` | P0.6 |

**Nothing in this spec is waiting on an answer.** Every earlier open question is closed below with a decision, a source, or a flag.

---

## 1. Context & Current-State Audit

Devizahitel Copilot currently contains **two distinct generations of the product** living side by side in the same repository:

1. **Rust Backend App (v1 — Aug 2025 – Jan 11, 2026):** A local Actix-web + SQLite + Python OCR server (`src/main_dynamic.rs`, serving `static/index.html`, launched via `./start_ai.sh`).
2. **Browser-First HTML Web App (v2 — Jan 25–26, 2026):** A zero-install, client-side web app (`static/index-browser.html` / `dist/index.html`, deployed via `vercel.json`), backed by Mistral OCR (`mistral-ocr-latest`) and Mistral chat (`mistral-small-latest`).

### 1.1 Rust Backend (v1) vs. Browser Web App (v2) Comparison

| Aspect | Rust Backend App (v1) | HTML Browser Web App (v2) |
|---|---|---|
| **Runtime & Setup** | Local compilation & orchestration (`./start_ai.sh` → Rust + Python venv + SQLite + `.env`) | Zero-install static web app (`dist/index.html` via localhost or Vercel; BYOK Mistral key in browser) |
| **Accessibility** | High friction — impractical for non-technical mortgage victims | Instant access via URL for any victim or lawyer |
| **Document Input & OCR** | Watches local filesystem (`documents_to_process/` → Python `mistral_ocr_processor/` → `ocr_output/`) | In-browser file queue in **IndexedDB** → `pdf.js` native text or **Mistral OCR** directly from browser |
| **Privacy / PII Gate** | Sends OCR markdown directly from Rust to Mistral (no PII scrubber) | **Human-in-the-loop PII gate** in browser — masks Hungarian PII before sending text to Mistral AI |
| **Storage & Persistence** | **SQLite** (`legal_research.db`) storing precedents, clauses, and analysis sessions | **IndexedDB** for uploaded files only (OCR text & analysis results live in RAM and are lost on refresh) |
| **Legal Features** | Multi-case analysis, precedent matcher (`src/matching/`), external prompt templates (`prompts/` for MNB, PBT, lawyer brief, action steps), user override API | Single-pass Mistral analysis, rough hardcoded damage formula, MNB complaint only (`.txt`), Victim/Lawyer toggle (UI only, unwired) |
| **Known Rough Edges** | Multiple backend defects documented in `CODEX_REVIEW.md` (broken upload extractor, UTF-8 slice panic on Hungarian text, ignored search filters, non-idempotent seeding) | Truncates combined text at `15,000` chars, hardcoded damage math, duplicated 2,324-line HTML monolith |

### 1.2 Architectural Decision: Consolidate on Browser-First v2 (Port v1 Assets & Archive Rust)

- **Primary Product Direction:** Standardize on the **Browser-First Web App (v2)** so victims and lawyers never have to install Rust, Python, or databases.
- **Port High-Value Assets from v1 into v2:**
  - Historical monthly MNB exchange rates (`src/wasm/exchange_rates.rs`) → extend through 2026 in JS/JSON.
  - Document list from `prompts/` (MNB, PBT, lawyer brief) → rebuild from real source documents, not from the AI-written prompt text (see the source table in P1.3).
  - Precedent catalog (`src/db/mod.rs` & `Precedents/`) + limitation rules (as corrected in P0.4; `limitation_periods_analysis.md` contains errors) → embed as structured JSON in the web bundle and update with 2026 rulings (`C-679/24`, `INFR(2026)4022`).
  - User override workflow & session persistence → rebuild natively in the browser via interactive override controls + Dexie/IndexedDB.
- **Deprecate / Archive v1 Cleanly:** Move legacy Rust/Python server code (`src/`, `migrations/`, `mistral_ocr_processor/`, `start*.sh`, `static/index.html`) under `legacy/` (or document it explicitly as deprecated in `README.md`) once v2 achieves feature parity, removing dual-identity confusion for users and contributors.

### 1.3 Detailed Gaps in Active v2 Codebase

Auditing the current v2 implementation (`static/index-browser.html` / `dist/index.html`) reveals several concrete gaps between what the UI promises and what the code actually executes:

| Area | Current State in Code | Impact |
|---|---|---|
| **Victim vs. Lawyer Modes** | `currentMode` (`victim` / `lawyer`) is stored in `localStorage` and toggles a header switch, but is **never read anywhere in the app logic**. | Both modes show the exact same UI, prompts, and single export button. |
| **Damage Calculator** | `calculateDamages()` ignores AI-extracted `interestRate`, `loanTermYears`, and `estimatedOverpayment`; hardcodes `4.5%`, `20y`, `1.35x` paid multiplier, `2025 - year` (stale in 2026), and static signing rates (`CHF: 168`, `EUR: 250`) even though monthly MNB rates already exist in `src/wasm/exchange_rates.rs`. | Estimates can be wildly inaccurate and cannot be adjusted by the user. |
| **Document Truncation** | `aiContractAnalysis()` truncates combined text at `text.substring(0, 15000)`. | Multi-page contracts, annexes, and payment histories are silently dropped. |
| **PII Privacy & Safety** | Local regex catches IDs/phones/IBANs/emails, but misses **Hungarian personal names**, mother's maiden name (`anyja neve`), birth dates/places, and ID cards. `api/anonymize.py` (Presidio) is currently unused and configured with `language="en"`. HTML stripping uses `div.innerHTML = text` (XSS/resource-fetch vector); `.msg` files are read via `file.text()` (binary garbage). | Risk of leaking names to the LLM, security bug on untrusted `.html` files, broken `.msg` ingestion. |
| **Single Export Format** | Only generates an MNB complaint as plain `.txt`. | Prompt templates for PBT, bank demand letters, and lawyer briefs (`prompts/`) are unused; users need `.docx`/`.pdf`. |
| **Session Persistence** | Uploaded files persist in IndexedDB, but OCR text, PII redactions, AI analysis, and generated drafts live only in memory. | A page refresh wipes out paid Mistral OCR + analysis results. |
| **OCR Cost, Speed & Resilience** | Sequential page rendering at `scale = 3` PNG, no `response_format: { type: "json_object" }`, no retry/backoff on `429`/`5xx`, no cancel/resume. | Slow/expensive OCR on large PDFs and fragile API error handling. |
| **Stale Legal Corpus (2025 Cutoff)** | Prompts, README, and document templates stop at July 2025 (`C-630/23` and `Kúria 10/2025`), missing **2026 breakthroughs**: CJEU `C-679/24` (March 2026 limitation ruling) and the European Commission's infringement proceeding **`INFR(2026)4022`** (Dec 16, 2026) against Hungary. | Misses decisive anti-limitation (*elévülés*) defenses, *ex officio* review arguments, debt-collector (*követeléskezelő*) cases, and urgent enforcement-stay workflows. |
| **Architecture & Maintainability** | `static/index-browser.html` and `dist/index.html` are manually duplicated 2,324-line monoliths (already drifted by 1 line); zero automated tests for the browser app; stale Rust/Chroma docs in `README.md`. | High regression risk and confusing contributor experience. |

---

## 2. Core Invariants (Must Not Break)

1. **100% Local / Zero Cloud API Cost:** The public web app **must NEVER call any paid cloud AI API** (zero author tokens spent, zero user API keys required, **$0/month** operating cost at any traffic scale). All OCR, PII detection, legal analysis, damage math, and document generation run **strictly on the user's device** via **WebGPU** (primary), **WASM/CPU** (fallback), or the user's own local **Ollama / LM Studio** (`http://localhost:11434`).
2. **True Air-Gapped Privacy:** Once the static app and local model weights are cached in the browser (Cache API / OPFS), **zero document bytes, scanned pages, or text ever leave the user's device** — even works fully offline.
3. **Human-in-the-Loop PII Review:** Keep local PII detection & redaction so users can safely scrub personal data before exporting/sharing anonymized summaries with lawyers, clinics, or forums.
4. **Not Legal Advice:** Every screen, estimate, and generated document retains prominent Hungarian + English legal disclaimers, including this dated statement:
   - HU: *„Ez az eszköz az Európai Unió és Magyarország 2026. decemberi jogállapotára épül. A felhasználó felelőssége, hogy mielőtt bármit tesz, ügyvéddel egyeztessen."*
   - EN: *"This tool is built on EU and Hungarian law as of December 2026. You are responsible for checking with a lawyer before you act."*
5. **No Amount Without Confirmed Inputs:** The app never shows a forint figure built on a guessed or default value (see P0.5).
6. **Laptop-First:** The web app is designed for and works well on a laptop or desktop. It does not work well on a phone, and the UI says so plainly (see P2.3).

---

## 3. Prioritized Enhancements

### P0 — Correctness, Security & Privacy Hardening

#### P0.1 Safe File Ingestion & 100% Local OCR Pipeline
- **Fix HTML XSS vector:** Replace `div.innerHTML = text` with `new DOMParser().parseFromString(text, 'text/html')` and extract text from `doc.body.textContent`.
- **Proper email parsing:** Support `.eml` MIME/UTF-8/quoted-printable decoding (`postal-mime`) and browser `.msg` parsing (`@kenjiuno/msgreader`), or cleanly reject unsupported binary formats.
- **100% Local Scanned-PDF OCR (Zero Cloud Calls):**
  - **Step 1 (Instant Native Layer):** Extract embedded PDF text locally via bundled `pdfjs-dist` with `--- PAGE N ---` markers.
  - **Step 2 (Local OCR in Web Worker for scanned pages):** Pre-process canvas renders (grayscale, contrast boost, Otsu binarization, ~250–300 DPI) and run **`Tesseract.js` (`hun` best traineddata, cached locally)**. Chinese-origin OCR engines (PaddleOCR, GLM-OCR) are excluded under the project's open-source trust rule.
  - Process pages inside a dedicated **Web Worker** with **Pause / Cancel / Resume** controls so the UI never freezes.
  - Track per-file actual extraction method (`native`, `local-ocr`, `hybrid`) accurately.
- **Photo input for paper documents (backup path, not the main one):** Accept `.jpg` / `.jpeg` / `.png` / `.heic` in the file picker (today it accepts only `.pdf,.txt,.eml,.msg,.html,.htm`) so a user who has only paper can photograph pages on a phone, move the photos to the laptop, and run them through the same local OCR. PDF upload on a laptop stays the primary, recommended path; the UI labels photos as the fallback and warns that photo quality lowers accuracy.

#### P0.2 Stronger Hungarian PII Protection + Local Reversible Vault
- **Expand client-side Hungarian PII detectors:**
  - `anyja neve` (mother's maiden name), `születési hely/idő` (birthplace/date), `személyi igazolvány` (`\b\d{6}[A-Z]{2}\b`), `lakcímkártya`, `TAJ szám` (`\b\d{3}[\s-]?\d{3}[\s-]?\d{3}\b`), `adóazonosító jel` (10-digit personal tax ID starting with `8`, distinct from corporate `adószám`).
  - Labeled name heuristics (`Adós:`, `Adóstárs:`, `Kezességvállaló:`, `Ügyfél neve:`, `Képviseli:`) plus a quick **"Add custom word/name to redact"** input so users can type their own name once and mask all occurrences across all documents.
- **Visual inline highlighting:** Replace plain `<textarea>` review with a synchronized highlighted preview (color-coded badges per PII category) + edit mode.
- **Optional Local De-anonymization Vault (Memory / Session-Only):**
  - Store deterministic placeholder mappings locally (`[BORROWER_1] -> "Kovács János"`, `[CONTRACT_1] -> "..."`).
  - Never transmit the vault to any API.
  - When downloading a generated complaint/letter, offer a local toggle: *"Fill in my real personal details locally before download"* vs. *"Keep placeholders"*.
- **Retire `api/anonymize.py` completely:** Delete `api/anonymize.py`, `api/requirements.txt`, and the `@vercel/python` serverless build in `vercel.json` so zero personal data can ever touch any server and the deployment is 100% static.

#### P0.3 WebGPU Local LLM Engine + Template-First Hungarian Drafting (Solving Small-Model Limits)
Why the Jan 2026 WebGPU prototype failed (`PROGRESS.md`): small English-centric models (`Phi-3.5`, `Florence-2`, `SmolVLM`) produced broken Hungarian when asked to free-write entire legal complaints. We solve this structurally while staying **100% local / $0 cloud cost**:
- **Multilingual Hungarian-Capable WebGPU Models (via `@mlc-ai/web-llm` / `@huggingface/transformers`):**
  - Candidate models were looked up in the WebLLM prebuilt list (`mlc-ai/web-llm` `src/config.ts`, December 2026). Only models from non-Chinese vendors are listed, per the project's open-source trust rule; this removes the earlier Qwen 2.5 picks (Alibaba). Automatic hardware/VRAM tier detection via `navigator.gpu`:
    - **Standard Tier — two candidates, the accuracy test (P0.6) picks the default:**
      - `gemma-4-E2B-it-q4f16_1-MLC` (Google Gemma 4, ~3.4 GB VRAM)
      - `Ministral-3-3B-Instruct-2512-BF16-q4f16_1-MLC` (Mistral AI, France, Apache 2.0, ~2.9 GB VRAM) — same vendor family the app already uses for Hungarian in the cloud.
    - **Lite Tier (weak laptops):** `gemma3-1b-it-q4f16_1-MLC` (~0.7 GB VRAM) **only if it passes the accuracy test**; otherwise Lite = the no-model deterministic path below.
    - **Not chosen:** `Phi-4-mini-instruct` (Microsoft, ~3.4 GB) — Phi-4 scored far below Gemma and Llama on the one Hungarian generative benchmark found; `Llama-3.2-3B` and `SmolLM3-3B` — no evidence of Hungarian quality. Any of them may be added to the accuracy test later.
    - **No published Hungarian benchmark was found for the two Standard candidates.** Their Hungarian quality is unknown until P0.6 is run; download sizes are to be measured at build time.
    - **Pro Tier:** no larger non-Chinese model is prebuilt for the browser, so Pro = the localhost option below (larger Gemma 4 or Mistral models; the Hungarian-adapted `Racka-4B` is worth testing there if a local build is available).
    - **Power-User / Lawyer Localhost Option:** Direct connection to user's own local **Ollama / LM Studio** (`http://localhost:11434/v1`) for `14B–32B` local models at zero token cost.
    - **No-WebGPU / Low-RAM Fallback:** Deterministic Hungarian clause/keyword rules + exact MNB calculator work instantly with **0 MB** model download so older laptops/browsers never break.
  - Cache weights permanently in browser **Cache API / OPFS** with a clear first-run download progress bar and a **"Delete cached AI models"** button.
- **Keep the Local LLM Focused on What Small Models Do Best (Structured Extraction, Not Free-Form Prose):**
  - Remove the `15,000`-char cliff using **chunked map-reduce extraction** (4k–6k token chunks per document) with strict **JSON-grammar / Zod schema validation** (`bankName`, `creditorType`, `currency`, `loanAmount`, `contractDate`, `interestRate`, `termYears`, `fxDisclosureQuality`, `enforcementDetected`, `verbatimQuotes[]` with `[sourceFile, pageNumber]`).
  - **Template-First Document Generation:** Instead of letting a 2B–3B model hallucinate Hungarian legal grammar, assemble formal `.docx` / PDF filings from **source-based Hungarian Handlebars templates (see the source table in P1.3)** filled deterministically with the extracted + user-verified JSON fields, using the local WebGPU model only for short plain-Hungarian case explanations.

#### P0.4 2026 EU Legal Refresh (`INFR(2026)4022` & CJEU `C-679/24`)
Update the legal knowledge base, AI analysis prompts, and generated documents to reflect the 2026 EU legal landscape:
- **European Commission Infringement Procedure `INFR(2026)4022` (Dec 16, 2026):**
  - Formal notice against Hungary for violating **Directive 93/13/EEC** on FX loans across four grounds:
    1. Failure to ensure national courts review unfair FX-risk terms ***ex officio*** (on their own motion).
    2. Restrictions on courts declaring unfair terms or entire FX contracts **null and void** when they cannot survive without them.
    3. Overly short deadlines and burdensome procedural hurdles blocking effective consumer remedies.
    4. Allowing banks/creditors to initiate **enforcement/foreclosure (*végrehajtás*) without prior judicial review** of contract unfairness.
  - Add an informational status banner noting that `INFR(2026)4022` does **not** automatically overturn existing Hungarian court rulings yet (Hungary has 2 months to respond, until ~Feb 2027), while letting lawyers/users cite the Commission's four objections as persuasive EU-law framing.
- **CJEU `C-679/24` (*HL v UniCredit Bank Zrt. & Momentum Credit Zrt.*, March 19, 2026):**
  - National courts **cannot** run the 5-year limitation period (*elévülés*) from contract signing if, on that date, the consumer did not know and was not in a position to know that the term was unfair. They also **cannot** use the date of a Kúria or CJEU ruling as the starting point, nor as the point where the period resumes after a suspension (the DH1/DH2 suspension ended 31 Dec 2015).
  - The judgment says what the starting point may *not* be; it leaves the actual starting point to the national court. Generated text must not promise that a claim is "not time-barred".
  - Add an automatic **Limitation Defense Rebuttal (*Elévülési kifogás elleni érvelés*)** section whenever a contract is older than 5 years, terminated, or assigned to a debt collector. **`[AI-WRITTEN]`**: no official text exists for this, so the section is drafted by us from the `C-679/24` press release and carries the AI flag in the app and in every export. It quotes the Court's two holdings and says nothing about whether the user's own claim is in time.
- **CJEU `C-565/23` (reasoned order, 18 December 2025, Banif Plus Bank's successor, referred by Fővárosi Törvényszék):** where the unfair exchange-rate-risk term makes the contract void, national rules may not stop the court from restoring the consumer's position. The consumer must be able to recover **at least the monthly instalments and costs paid under the contract, plus statutory default interest from the date of demand**; returning only the sums tied to the exchange-rate term is not enough. This is the lead authority in both BKFSZ forms and the basis of the full-restitution calculation in P1.1. (Read from a law-firm summary of the order, not from the Court's own text.)
- **Pending CJEU Referrals (Lawyer Mode Watchlist):** Track `C-351/25` (*Trive Bank Hungary / Erinum Capital*, referred by Győri Törvényszék, lodged 26 May 2025 — limitation periods where the loan was terminated and later assigned to a debt buyer) and `C-1/26` (*ERSTE Bank Hungary / Intrum*, referred by Esztergomi Járásbíróság, 5 Jan 2026 — unfair exchange-rate-spread term and the national rule that removes its invalidity). Both were still pending in December 2026.
- **Debt-Collector (*Engedményes*), Enforcement & Post-Foreclosure Triage** *(informed by BKFSZ / `bankikarosult.hu` real-world victim workflows)*:
  - Extend creditor recognition beyond original banks to Hungarian debt buyers / assignees (*engedményesek / követeléskezelők*). No list of company names is kept, because the market changes fast: the app recognises a debt buyer from the wording of the papers (*engedményezés*, *engedményes*, *követeléskezelő*, *faktor*) and from the user's own answer and automatically show the link to the matching BKFSZ form: **`Tisztelt Hitelező`** (original bank) or **`Tisztelt Engedményes`** (debt buyer).
  - Detect enforcement/eviction notices (*végrehajtási lap*, *közjegyzői záradék*, *felmondás*, *árverési hirdetmény*) and **post-foreclosure residual debt (*maradványtartozás*)** cases where a borrower already lost the property yet still faces wage garnishment.
  - Surface a high-priority **"Active Enforcement / Eviction Emergency" banner** with immediate human-help links (the official MNB and PBT portals) alongside the official court form for suspending enforcement (*Végrehajtás felfüggesztése iránti kérelem*, see P1.3 item 6).
  - **"Ne írja alá még" / "Don't sign this yet" warning:** Detect debt acknowledgements (*tartozáselismerő nyilatkozat*), instalment agreements (*részletfizetési megállapodás*), settlement offers (*egyezségi ajánlat*) and contract amendments among the uploaded documents. Show a high-priority warning before any other result: under Ptk. 6:25 § (1), acknowledging the debt, or amending the obligation by agreement / settling, **interrupts limitation and restarts the clock in the creditor's favour**, and may give up claims. The warning tells the user to show the paper to a lawyer before signing.
- **Corrections to legacy legal notes before porting (verified online, Dec 2026):**
  - `limitation_periods_analysis.md` states that filing at the PBT interrupts limitation under "Ptk. 6:25 (1)(b)". That is wrong: (b) is amendment by agreement / settlement. Under the current Ptk. the interrupting events are debt acknowledgement, agreed amendment or settlement, a court claim that ends in a final decision on the merits, and a claim lodged in bankruptcy; a written demand does not interrupt. Do not port that file's section numbers or its "YES, you can still sue" conclusions — it was written for one client's two loans.
  - `C-630/23` (30 April 2025, *ZH and KN v AxFina Hungary*) concerned a foreign-currency **leasing** agreement and is about the *consequences* of invalidity (the contract cannot be kept alive with only the harmful effect removed). It is not the authority for "the bank must show concrete exchange-rate scenarios"; the current analysis and MNB-complaint prompts cite it that way and must be fixed. The transparency standard comes from `C-26/13` (Kásler), `C-186/16` (Andriciuc) and `C-51/17`.
  - `Kúria 10/2025 JEH` (7 July 2025): where the contract is wholly invalid because of the unfair exchange-rate-risk term, it cannot be declared valid under DH2 Act (2014. évi XL. tv.) 37. § (1) unless the consumer asks for that after proper information.
  - The 2015 conversion rates (`256.47 Ft/CHF`, `308.97 Ft/EUR`) come from Act LXXVII of 2014, not from the settlement act (Act XL of 2014).

#### P0.5 Honest Results: No Guessed Amounts, No "Chance of Winning"
- **Remove every silent default.** Today a failed or unparseable analysis falls back to `100000 CHF`, `2007-06-15`, `Unknown Bank`, `4.5%`, `20 years` and still prints a large "Becsült kártérítés" figure (`aiContractAnalysis()` / `analyzeText()` / `calculateDamages()`). Delete these fallbacks.
- **Rule for every input.** Each field the calculator uses (bank/creditor, currency, principal, signing date, interest rate, term, total actually paid in HUF, conversion date, 2015 settlement refund) carries a visible source tag:
  - *"A dokumentumból olvastuk ki"* (read from your document — with file and page),
  - *"Ön adta meg"* (you typed this), or
  - *"Hiányzik"* (missing).
  A field read from a document must be confirmed by the user before it counts.
- **No amount until the required inputs are confirmed.** If any required input is missing or unconfirmed, the result card shows which inputs are still needed instead of a number. No placeholder, range or "typical" figure is shown in its place.
- **Drop the case-strength score entirely.** Remove `caseStrengthPercent` from the extraction schema and prompts, remove the `very_strong / strong / moderate / weak` labels and the proposed traffic light. Replace with a plain list of what was found in the documents, each with a verbatim quote and file/page (e.g. *"A szerződésben nem találtunk számszerű árfolyam-példát — 4. oldal"*).

#### P0.6 Accuracy Test ("Answer-Key Test")
A simple check that the app reads real contracts correctly. It decides which model becomes the default and must pass before any release.

1. **Build 20 test document sets.** `[NOT MEASURED]` No real borrower documents are available (Bence, 2026-12-24), so the sets are made-up contracts written to look like real ones: several banks, CHF and EUR, different layouts, and at least 5 printed and then scanned or photographed. The two samples already in `ocr_output/` are included. Made-up contracts are easier than real ones, so a pass here is a minimum, not proof.
2. **A person writes the answer key.** For each set, fill in 8 facts by hand: creditor name · currency · loan amount · signing date · interest rate · term · does the contract contain a worked exchange-rate example (yes/no) · is there an enforcement or debt-collector paper (yes/no).
3. **Run the app on each set** and record what it shows for the same 8 facts, before any user correction.
4. **Mark each of the 160 answers** as one of three: **Right** · **Not found** (the app said "missing") · **Wrong** (the app showed something incorrect).
5. **Read the result as one small table per model:** Right / Not found / Wrong, in counts and percent.

- **Pass rule `[BEST GUESS]`:** at least 90% Right and at most 2% Wrong. "Not found" is acceptable because the user is asked to type the value; "Wrong" is the dangerous outcome.
- **When to run:** before each release, and whenever the model, the OCR engine or the extraction prompt changes.
- The no-model deterministic path is scored the same way, so its limits are known.
- **Until the test has been run on real contracts, the app shows the `[NOT MEASURED]` notice** on the screen where the user confirms the extracted values. When real document sets become available, rerun the test on them and remove the notice only if it passes.

---

### P1 — High-Value Product Features

#### P1.1 Real Historical MNB Calculator + Interactive User Overrides
- **Port MNB exchange-rate table (`src/wasm/exchange_rates.rs`) to JS/JSON** and extend through **2026** (CHF, EUR, USD, JPY), including key inflection dates (2008 crisis, 2011 SNB peg, 2015 SNB shock & *forintosítás* conversion rates: `256.47 Ft/CHF`, `308.97 Ft/EUR`).
- **Fix calculation math:**
  - Use the actual extracted `interestRate`, `loanTermYears`, `contractDate`, and `currentYear = new Date().getFullYear()`.
  - Calculate **three amounts** instead of a hardcoded `1.35x` guess. **`[BEST GUESS]`** — no lawyer defined these formulas; they are our reading of `C-565/23` and `Kúria 10/2025 JEH`, and each amount is shown with the flag and its formula in words.
    - Inputs (all user-confirmed, P0.5): **K** = forint amount actually paid out to the borrower · **F** = everything the borrower has paid in forint to date (instalments, interest, fees) · **V** = 2015 settlement refund received **in cash** · **D** = date a written demand was delivered to the creditor (optional).
    - **Amount 1 — "Only the exchange-rate difference" (*Csak az árfolyamkülönbözet*):** F − (what would have been paid to date if the exchange rate had stayed at the signing-day MNB rate) − V. The "would have paid" figure is the foreign-currency instalments × the signing-day rate; if the instalment schedule is not available, an annuity on K at the contract interest rate and term, counted up to today or the closing date. Never below zero.
    - **Amount 2 — "Full restitution" (*Teljes visszatérítés*):** F − K − V. If the result is negative, the app says the borrower has paid less than they received and shows no claim amount.
    - **Amount 3 — "Full restitution with default interest" (*Teljes visszatérítés késedelmi kamattal*):** Amount 2 plus statutory default interest (Ptk. 6:48 §: the central bank base rate valid on the first day of each calendar half-year) from D to today, simple interest. Shown only if D is given.
    - The old "5% a year on the overpayment" line is removed.
  - **Use the 2015 settlement letter (*elszámoló levél*).** Under Act XL of 2014 banks posted every FX borrower a settlement statement (FX-based contracts: 1 March – 30 April 2015; value date 1 February 2015) with the refund for exchange-rate spread and unilateral interest/fee increases. Ask for this letter by name, extract the refunded amount and the post-settlement balance, and **subtract any part that was paid out in cash** so the claim is not overstated. A refund that was credited against the loan balance is not subtracted, because it already shows up as lower payments in F. `[BEST GUESS]`. If the letter is missing, the refund is a required input the user must enter or mark as "not received" (see P0.5).
  - Support **forintosítás (2015 HUF conversion)** and **already closed/refinanced loans** (including limitation period / *elévülés* flagging based on the corrected rules in P0.4, not on `limitation_periods_analysis.md`).
- **Interactive Override Panel:** Let the user edit extracted fields (Bank, Currency, Principal, Signing Date, Interest Rate, Term, Total Actually Paid in HUF, Conversion Date) and recalculate damages **instantly client-side** without re-calling the LLM. Every field shows its source tag from P0.5, and an edit flips the tag to *"Ön adta meg"*.

#### P1.2 Differentiated Victim Mode vs. Lawyer Mode
Actually wire `currentMode` into the application:

| Feature | Victim Mode (`Károsult / Egyszerű`) | Lawyer Mode (`Ügyvéd / Szakértő`) |
|---|---|---|
| **Language & Tone** | Plain-language Hungarian/English summary, list of what was found in the documents (no score, no traffic light — see P0.5), clear next-steps checklist. | Full legal taxonomy (9 violation categories), CJEU/Kúria citation matrix (`C-630/23`, `C-186/16`, `C-26/13`, `C-520/21`, `C-705/21`, `Kúria 10/2025 JPE`). |
| **Evidence View** | Highlighted top 3 issues in plain terms. | Clause-by-clause table with verbatim quotes, document/page anchors, severity, and editable legal notes. |
| **Documents** | Links to the BKFSZ forms for the bank (`Tisztelt Hitelező`) and the debt collector (`Tisztelt Engedményes`), the official forms for the complaint to the bank, MNB, PBT and enforcement stay, and the facts-only summary for a lawyer. | The official court claim form (*Keresetlevél*), list of rulings with one-line holdings from P0.4, CSV/JSON data export. |
| **Workspace** | Single active case with auto-save. | Multi-case client list in IndexedDB (search, tags, status, `.json` case bundle export/import). |

#### P1.3 Multi-Document Legal Generator + DOCX/PDF Export
- Offer these documents as selectable items, each built from the source named in the table below (the files in `prompts/` are not the source):
  1. **Tisztelt Hitelező** — **link only** to the BKFSZ form for the original bank: <https://bankikarosult.hu/wp-content/uploads/2026/02/Tisztelt-Hitelezo-nyomtatvany.pdf>
  2. **Tisztelt Engedményes** — **link only** to the BKFSZ form for a debt collector: <https://bankikarosult.hu/wp-content/uploads/2026/02/Tisztelt-Engedmenyes-nyomtatvany.pdf>
  3. **MNB Pénzügyi Fogyasztóvédelmi panasz** (Central Bank complaint)
  4. **PBT kérelem** (Financial Arbitration Board submission)
  5. **Ügyvédi / Jogsegély konzultációs összefoglaló** (Facts-only case summary to hand to a lawyer or a free legal-aid clinic: the confirmed loan facts, the list of documents, what was found in them with page numbers, and the three amounts. It contains no legal argument, so it needs no legal source.)
  6. **Végrehajtás felfüggesztése iránti kérelem** (the official court form, offered when a bailiff or foreclosure paper is detected)
  7. **Keresetlevél** (Lawyer mode only — the official court claim form)
- **Template sources — no template may be AI-written only.** Each template is built from a real, named source document; the model only fills in fields. The six files in `prompts/` (and the English "Dear Magyar Nemzeti Bank" samples in `static/index_hardcoded.html`) are AI-written instructions with no legal source and must not be used as the template text.

  | # | Template | Source to build from | Status (checked Dec 2026) |
  |---|---|---|---|
  | 1 | Tisztelt Hitelező | BKFSZ form `Tisztelt-Hitelezo-nyomtatvany.pdf` (1 page, dated 30 Jan 2026, `bankikarosult.hu/dokumentumok`) | Source found and read. Cites `C-565/23`, `C-932/19`, `C-26/13`, DH1 tv. 3–4. §, rPtk. 239. § (2); asks for a statement of payments within 15 days; signed before two witnesses. No author named. |
  | 2 | Tisztelt Engedményes | BKFSZ form `Tisztelt-Engedmenyes-nyomtatvany.pdf` (same page, same date) | Source found and read. Same citations; adds that a void contract could not be assigned and demands repayment of sums collected. |
  | — | Complaint to the bank (formal first step) | Official MNB form *"Fogyasztói panasz szolgáltatónak"* | Source found. MNB requires this step, and the bank's reply (or 30 days without one), before it accepts a request. |
  | 3 | MNB kérelem | Official MNB form *"Fogyasztói kérelem az MNB-hez"* | Source found. The form's own conditions include that fewer than five years have passed since the infringement — show this to the user. |
  | 4 | PBT kérelem | Official PBT form **150** (*Általános fogyasztói kérelem*); for disputes about the 2015 settlement, forms **151 / 152 / 153** with the MNB filling guide; **180** for equity requests | Source found. Form 150 already has applicant types *adós, készfizető kezes, zálogkötelezett, örökös* — reuse them in P1.5. |
  | 5 | Lawyer / legal-aid summary | The user's own confirmed case data | No legal source needed: facts only, no argument. `Precedents/hungary-expert.md` is not used (informal opinion, wrong case number). |
  | 6 | Enforcement stay request | Official court form *"Végrehajtás felfüggesztése iránti kérelem"* (`birosag.hu`, PDF dated 2024-03) | Source found. Legal basis pre-printed on the form: Vht. 48. § (3) and (5), 49. § (1). Fields: creditor, debtor, court case number, bailiff case number, reason. Signed before two witnesses, supporting papers attached. The form's own note says suspension is granted only in exceptional cases with a proven equitable circumstance — show this note to the user. |
  | 7 | Keresetlevél | Official court form *"Keresetlevél nyomtatvány"*, Annex 13 of IM Decree 17/2020. (XII. 23.) (`birosag.hu`, page last modified 2026-05-29) | Source found. Note for the user: claims up to HUF 3 million start with a notarial payment-order procedure, not with this form. |

  - The official forms are filled in, not rewritten: the app pre-fills the factual fields (names, dates, case numbers, amounts) from the user's confirmed data.
  - **Reason and argument fields `[AI-WRITTEN]`.** The enforcement-stay form has a "reason" field and the court claim form has fields for the facts, the right asserted and the legal reasoning. No official text exists for these. The app may offer a suggested text built from the rulings in P0.4, always marked with the AI flag, always editable, and never inserted without the user choosing it.
  - **MNB five-year condition — written into the user's assessment, not decided by the app.** When the MNB request is offered, the assessment shows: *„Az MNB űrlapja szerint a kérelem feltétele, hogy a jogsértés óta kevesebb mint öt év telt el. Régi szerződésnél az MNB a kérelmet emiatt elutasíthatja."* / "The MNB form says a request is only accepted if fewer than five years have passed since the infringement. For an old contract the MNB may refuse the request for this reason." The MNB form stays available either way.
  - **Decided (Bence, 2026-12-24): link to the BKFSZ forms.** The app does not copy, regenerate or edit their text; it shows the link to the right form and the user downloads and fills it in. Both links are checked at build time, since the files sit under a dated upload path.
  - The BKFSZ forms cite `C-565/23`, `C-932/19` and `C-26/13`, not `C-630/23`, `C-679/24` or `INFR(2026)4022`. Because they are linked as-is, the app adds nothing to them.
  - Correct the MNB address used in the current MNB-complaint prompt (`1013 Budapest, Krisztina krt. 39.`): the MNB customer service is at **1122 Budapest, Krisztina krt. 6.**, postal address 1534 Budapest BKKP Pf. 777; PBT postal address 1525 Budapest, Pf. 172.
- **Rich Document Export:** Generate properly formatted **`.docx`** (via `docx` JS library) and printable **PDF** (via clean print stylesheet / `pdf-lib`), preserving Hungarian diacritics, official letter headers, annex checklists, and mandatory review disclaimers.
- **Official Help Card:** Show a clear "Need immediate human help?" panel next to results linking to the official Hungarian consumer portals (MNB, PBT) so users facing active foreclosure/eviction don't rely solely on AI drafts.

#### P1.4 Full Local Case Persistence (IndexedDB)
- Upgrade IndexedDB (`DB_VERSION = 2`) with object stores:
  - `cases` (metadata, mode, timestamps, user overrides, status)
  - `files` (linked by `caseId`, including extracted text, page map, OCR status)
  - `analyses` (anonymized text, structured AI result, damage scenarios)
  - `documents` (generated drafts and versions)
- Add **Export Case Backup (`.json`)** and **Import Case**, plus a prominent **"Wipe All Local Data"** button for shared/public computers.

#### P1.5 "Nincsenek meg a papírjaim" — Guided Start Without Documents
- **Emphasized entry button.** On the first screen, next to the upload zone, a prominent second button — *„Nincsenek meg a papírjaim / Nem tudom, hol kezdjem"* — switches to this guided mode. The same button stays visible in the header so the user can switch at any time, and can switch back to upload without losing answers.
- **Short question flow, zero documents, zero model download:**
  1. Where does the loan stand now? Still paying · converted to forint in 2015 · terminated by the bank (*felmondás*) · sold to a debt collector (*engedményezés*) · under enforcement (*végrehajtás*) · property already sold, residual debt remains (*maradványtartozás*) · fully repaid or refinanced.
  2. Who are you in the contract? Borrower (*adós*) · co-borrower (*adóstárs*) · guarantor (*kezes*) · owner of the mortgaged property (*zálogkötelezett*) · heir (*örökös*).
  3. Which papers do you still have? Contract · 2015 settlement letter · payment history · termination letter · assignment notice · enforcement papers · none.
- **Output:** the matching path from P0.4 / P1.3 — which form to start with (the link to the BKFSZ form for the bank or the debt collector, or the official MNB complaint-to-the-bank form, to obtain the contract, the settlement statement and the full payment history), the emergency banner where enforcement is active, and the "Don't sign this yet" warning where a collector is involved.
- **No amount is shown in this mode** (P0.5): the answers carry no confirmed figures.
- Answers are saved to the case (P1.4) and pre-fill the override panel once documents arrive.

---

### P2 — Polish, Visualizations & Architecture Cleanup

#### P2.1 Interactive FX Rate & Legal Milestone Chart
- Render a lightweight client-side chart (Chart.js, zero external data calls) plotting monthly **CHF/HUF & EUR/HUF (2004–2026)** with vertical markers for:
  - User's contract signing date
  - 2008 financial crisis & 2011 peak
  - 2015 SNB shock & Hungarian *forintosítás*
  - April 2025 CJEU `C-630/23` & July 2025 Kúria `10/2025`
  - March 2026 CJEU `C-679/24` (limitation period) & Dec 2026 EC `INFR(2026)4022` (Hungary infringement)

#### P2.2 Modular Frontend Build + Automated Tests
- Split the 2,324-line single HTML file into clean TypeScript modules bundled with **Vite** (outputting directly to `dist/` so `static/index-browser.html` and `dist/index.html` can never drift again):
  - `src/web/ocr/` (PDF.js + Web Worker local Tesseract OCR + image pre-processing)
  - `src/web/pii/` (Hungarian detectors, optional GLiNER ONNX, local vault, highlighter)
  - `src/web/llm/` (WebLLM / Transformers.js WebGPU runtime, Ollama localhost adapter, deterministic fallback, chunked Zod extraction)
  - `src/web/calculator/` (MNB rates, restitution math, limitation checks)
  - `src/web/documents/` (Source-based Hungarian Handlebars templates + DOCX/PDF exporters)
  - `src/web/storage/` (Dexie/IndexedDB case workspace + OPFS model cache manager)
- **Automated Test Suite (Vitest + Playwright):**
  - Unit tests for Hungarian PII regexes (true positives + false-positive guards), MNB rate lookup, annuity/restitution math, Handlebars legal templates, and JSON schema parsing.
  - E2E smoke test covering upload → local extraction → PII review → deterministic/mocked local LLM analysis → override recalculation → DOCX download, verifying **zero outbound cloud AI requests**.

#### P2.3 Repository & Documentation Hygiene
- Clarify repository structure in `README.md`: clearly distinguish the **active 100% Local WebGPU Browser App** from the **archived Rust/SQLite backend (`src/`)**, and remove `api/anonymize.py` + `MISTRAL_API_KEY` requirements from the public web app.
- Add a **Device & Model Readiness Check** on startup (detects `navigator.gpu`, estimates available memory, shows model download size & cached status once, works offline afterwards).
- **Say clearly that this is a laptop app.** On the landing page and in the readiness check: *„Ez az alkalmazás laptopon vagy asztali gépen működik jól. Telefonon nem ajánlott."* / *"This app works well on a laptop or desktop. It is not recommended on a phone."* On a small-screen or touch-only device show this notice before anything else, with the suggestion to photograph paper documents on the phone and continue on a laptop (P0.1 backup path).
- Add a clean **HU / EN language switcher** instead of mixing both languages inline on every button and label.

#### P2.4 Victim-First Editorial UX & Launch Assets
- **Daylight, Non-Technical UI for Victims:** Use a warm, bright editorial palette (no dark/developer UI), plain everyday Hungarian in Victim mode (hide technical labels like `OCR`, `PII`, `WebGPU`, `IndexedDB` behind human wording such as *"Szöveg kiolvasása"*, *"Személyes adatok elrejtése"*, *"Helyi feldolgozás"*), and a calm one-step-at-a-time wizard instead of dense dashboards.
- **Hungarian Launch Teaser Assets (Created):** Interactive motion-graphics teaser (`teaser-hu.html`) and rendered 1080p shareable video (`devizahitel-copilot-elozetes.mp4`) for public outreach.

---

## 4. Recommended Stack, Dependencies & Local-Only Runtime Architecture

To make the public web app **100% free to host ($0 token bill, zero user API keys)** and **100% private (nothing ever leaves the browser)**, every cloud API is replaced with local WebGPU/WASM runtimes:

| Layer | Current | Recommended 100% Local Replacement | Why It's Better |
|---|---|---|---|
| **UI Framework & Build** | Vanilla HTML/JS monolith duplicated in `static/index-browser.html` & `dist/index.html` | **Vite + TypeScript + React 19 + Tailwind CSS v4** (the most widely used choices) | Single build source (`dist/`), typed state for multi-step flows, eliminates manual file drift. |
| **LLM Runtime & Models** | Raw `fetch` to paid cloud `mistral-small-latest` (requires API key & spends tokens) | **`@mlc-ai/web-llm`** (WebGPU) running **`gemma-4-E2B-it`** or **`Ministral-3-3B-Instruct-2512`** (default chosen by the P0.6 accuracy test) + optional local **Ollama / LM Studio** (`localhost:11434`) + deterministic rule fallback (no WebGPU) + **Zod** validation | **$0 cloud token cost forever**, zero API keys for victims, current-generation multilingual small models from non-Chinese vendors, works offline once cached, and degrades gracefully on older laptops without WebGPU. |
| **Legal Drafting Engine** | Free-form LLM prose generation | **Source-based Hungarian Handlebars templates** filled with structured local-LLM + user-verified JSON | Solves small-model Hungarian grammar/citation errors — produces spotless, legally structured Hungarian filings even with a 2B–3B WebGPU model. |
| **OCR Pipeline** | Paid cloud `mistral-ocr-latest` | **`pdfjs-dist`** (native text) + Web Worker **`Tesseract.js` (`hun` best)** with canvas pre-processing | Zero OCR token cost, scanned pages **never leave the user's device**, accurate Hungarian `ő/ű` diacritics with trained `hun` weights + binarization. |
| **Local PII Detection** | Client regex (misses Hungarian names) + unused Python Presidio (`api/anonymize.py`) | **Two-Tier 100% Browser-Local PII:** Expanded HU regex + opt-in **GLiNER Multilingual PII (`onnx-community/gliner_multi_pii-v1` INT8)** via **`onnxruntime-web`** (WebGPU/WASM in Web Worker). Trust check (Dec 2026): Apache-2.0; four named authors (Zaratiana, Tomeh, Holat, Charnois) from Laboratoire Informatique de Paris Nord, published at NAACL 2024; backbone is Microsoft's mDeBERTa. Who maintains the `onnx-community` export was not confirmed, so pin an exact revision. | Catches Hungarian person names & mother's maiden name locally before any export/sharing. Lets us **delete `api/anonymize.py` / Python Presidio completely**. |
| **PDF & Email Parsing** | Unpinned `unpkg.com` `pdfjs-dist@4.0.379`; raw `file.text()` for `.eml`/`.msg`; unsafe `innerHTML` for `.html` | Bundled **`pdfjs-dist`** + **`pdf-lib`** + **`postal-mime`** (`.eml`) + **`@kenjiuno/msgreader`** (`.msg`) + native `DOMParser` (`.html`) | Removes CDN supply-chain risk, fixes binary `.msg` corruption and MIME `.eml` encoding, eliminates HTML XSS vector. |
| **Document Export** | Plain `.txt` download only | **`docx`** (real Word `.docx` files) + print-ready **PDF** (via CSS `@media print` / `pdf-lib`) | Hungarian courts, MNB, PBT, and lawyers expect editable `.docx` or formatted `.pdf` filings with proper diacritics, headers, and annex tables. |
| **Browser Persistence** | Raw `indexedDB.open()` boilerplate for files only | **`Dexie.js`** (cases, OCR text, analyses, drafts) + **Cache API / OPFS** (cached WebGPU model weights) | Clean typed schema migrations, multi-case workspaces, offline model persistence, one-click "Wipe All Local Data". |
| **Visualization** | None | **Chart.js** (the most widely used charting library) | Lightweight, zero-network CHF/EUR-HUF (2004–2026) + legal milestone timeline chart. |
| **Hosting & Privacy** | Vercel static + Python serverless + Mistral cloud + Simple Analytics | **100% Pure Static Site** (GitHub Pages / Cloudflare Pages / Vercel Static) — **zero backend, zero API keys, zero third-party analytics** | $0 hosting, infinite scalability, air-gapped client-side privacy, works offline as a PWA. |
| **Testing** | None for browser app | **Vitest** + **Playwright** | Unit tests for HU PII, MNB math, templates + E2E test asserting **0 external AI network calls**. |

---

## 5. Suggested Implementation Phases

| Phase | Scope | Deliverables |
|---|---|---|
| **Phase 1: Foundation & Local OCR** | Vite/TS modularization, remove Mistral cloud & Python Presidio, fix HTML XSS & `.msg`, local Web Worker OCR (`pdfjs-dist` + `Tesseract.js hun`), Vitest unit suite | Pure static `dist/` build, $0 local OCR, zero cloud calls |
| **Phase 2: WebGPU LLM & Accuracy** | `@mlc-ai/web-llm` (`gemma-4-E2B-it` / `Ministral-3-3B-Instruct-2512`), accuracy test (P0.6) + Ollama localhost + no-WebGPU fallback, chunked Zod extraction, MNB historical rates (2004–2026), interactive override calculator, expanded HU PII + local vault, honest-results rules (P0.5), 2015 settlement-letter input | 100% on-device AI extraction & editable MNB restitution math, no amount without confirmed inputs |
| **Phase 3: Template-First Legal Docs & Modes** | Links to the BKFSZ `Hitelező` / `Engedményes` forms + pre-filled official forms (complaint to the bank, MNB, PBT, enforcement stay, court claim), facts-only lawyer summary, `[AI-WRITTEN]` / `[BEST GUESS]` flags + `.docx`/PDF export, distinct Victim vs. Lawyer views, Dexie multi-case persistence, guided start without documents (P1.5), "Don't sign this yet" warning | Spotless Hungarian filings even on 2B–3B local models |
| **Phase 4: Polish, PWA & Visuals** | Offline PWA support, model cache manager, interactive FX/milestone timeline chart, HU/EN switcher, MNB/PBT victim support card, laptop-first notice, photo backup input | Public-ready, $0-cost, offline-capable web app |

---

## 6. Acceptance Criteria (Definition of Done for v2.0)

- [ ] **Zero Cloud AI Calls & Zero Author Token Cost:** Playwright network monitor confirms **0 requests** to Mistral, OpenAI, Anthropic, or any third-party AI API during the entire upload → OCR → PII → analysis → `.docx` export flow (only initial static model weight fetch from Hugging Face CDN / self-hosted static files, cached locally thereafter).
- [ ] **Graceful Hardware Scaling:** Works with WebGPU (`gemma-4-E2B-it` or `Ministral-3-3B-Instruct-2512`), optional local Ollama (`localhost:11434`), and seamlessly falls back to deterministic Hungarian clause/MNB analysis on devices without WebGPU.
- [ ] **Spotless Hungarian Filings:** The pre-filled official forms (complaint to the bank, MNB, PBT, enforcement stay, court claim) and the facts-only lawyer summary export valid `.docx` files with accurate Hungarian diacritics. `Tisztelt Hitelező` and `Tisztelt Engedményes` are working links to the BKFSZ forms, not generated files.
- [ ] **Full-Document Coverage:** Uploading a 25-page scanned Hungarian mortgage contract extracts all pages locally with page citations and analyzes the full text without silent 15k truncation.
- [ ] **Instant Local Overrides:** Changing loan amount, signing date, or total paid in the Override panel updates all three amounts in <50ms locally.
- [ ] **Persistence & Clean Wipe:** Refreshing the browser preserves queued files, OCR text, redactions, analyses, and cached models; clicking "Wipe All Local Data" clears all IndexedDB + `localStorage` data.
- [ ] **No Guessed Amounts:** With any required input missing or unconfirmed, no forint figure appears anywhere (result card, breakdown, generated documents); a failed or unparseable analysis shows the missing-inputs list, never defaults. Every input displays its source tag.
- [ ] **No Case-Strength Score:** No percentage, strength label or traffic light exists in the UI, the extraction schema, the prompts or the exports.
- [ ] **Settlement Refund Applied:** Entering or extracting a 2015 settlement refund paid in cash reduces all three amounts by that sum; a refund credited to the balance changes nothing. Each amount shows the `[BEST GUESS]` flag and its formula in words.
- [ ] **"Don't Sign This Yet":** Uploading a debt acknowledgement or instalment agreement shows the warning above all other results.
- [ ] **Guided Start:** The emphasized button opens the no-documents flow from the first screen and the header; completing it yields a next-step path and the right form or link with no upload, no model download and no amount.
- [ ] **Laptop-First Is Stated:** The laptop notice is visible on the landing page; on a phone-sized screen it appears first. Photo files (`.jpg/.png/.heic`) are accepted and labelled as the backup path.
- [ ] **Dated-Law Disclaimer:** The December 2026 EU + Hungarian law statement and the "check with a lawyer" responsibility line appear on every screen and in every generated document, in HU and EN.
- [ ] **Accuracy Test Passed:** The answer-key test (P0.6) on the 20 made-up document sets meets the pass rule for the default model, the Right / Not found / Wrong table is recorded for the release, and the `[NOT MEASURED]` notice is visible in the app.
- [ ] **Every Document Has a Source or a Flag:** Each document names its official source form; every piece of text not taken from an official form carries the `[AI-WRITTEN]` flag on screen and in the export; every amount carries `[BEST GUESS]`. No BKFSZ contact appears as a help link.
