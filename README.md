# Devizahitel Copilot (v2.0 — 100% Local Browser App)

**System architected, designed, programmed & ideated by [https://www.bencium.io/](https://www.bencium.io/)**

> **FONTOS JOGI NYILATKOZAT / IMPORTANT LEGAL DISCLAIMER**
>
> **HU:** Ez az eszköz az Európai Unió és Magyarország 2026. decemberi jogállapotára épül. A felhasználó felelőssége, hogy mielőtt bármit tesz, ügyvéddel egyeztessen. Ez a szoftver **nem jogi tanácsadás**.
>
> **EN:** This tool is built on EU and Hungarian law as of December 2026. You are responsible for checking with a lawyer before you act. This software is **not legal advice**.

---

## What Changed in v2.0

Devizahitel Copilot v2.0 is a **100% local, zero-cloud, zero-API-key, pure-static web application** built with React 19, TypeScript, Vite, Tailwind CSS v4, Chart.js, Dexie (IndexedDB), `pdfjs-dist`, `Tesseract.js` (`hun`), `docx`, `pdf-lib`, and `@mlc-ai/web-llm`.

- **Zero cloud AI / $0 operating cost:** No Mistral API key, no Python serverless backend (`api/anonymize.py` retired), no third-party analytics. Once loaded, all reading, PII masking, analysis, MNB math, and `.docx`/`.pdf` export run strictly on the user's laptop.
- **Laptop-first:** Works well on a laptop or desktop; not recommended on a phone (phones can be used to photograph paper pages as a backup input path).
- **Honest results:**
  - **No guessed amounts:** Zero silent defaults. No forint amount is displayed anywhere until every required input (including 2015 settlement refund handling) is explicitly confirmed by the user.
  - **No winning-chance score:** No percentages, strength labels, or traffic lights. Only factual findings with file and page citations.
  - **Visible flags everywhere:** `[BEST GUESS]` on all three calculations, `[AI-WRITTEN]` on any optional AI-drafted text, `[NOT MEASURED]` until tested on real borrower contracts.
- **2026 EU & Hungarian legal corpus:**
  - European Commission infringement procedure **`INFR(2026)4022`** (16 Dec 2026) with status banner noting it does not automatically overturn rulings yet.
  - CJEU **`C-679/24`** (19 Mar 2026 — limitation period holdings), **`C-565/23`** (18 Dec 2025 — full restitution + statutory default interest), **`C-630/23`** (30 Apr 2025 — consequences of invalidity), **`C-26/13`**, **`C-186/16`**, **`C-51/17`**, **`C-520/21`**, **`C-705/21`**, **`Kúria 10/2025 JEH`** (7 Jul 2025), and pending referrals **`C-351/25`** & **`C-1/26`**.
  - **"NE ÍRJA ALÁ MÉG!"** warning above all other results when debt acknowledgements, instalment agreements, settlement offers, or amendments are detected (Ptk. 6:25 § (1)).
- **Source-based official forms & BKFSZ links:**
  - Direct links only (never copied/edited) to the two BKFSZ forms (`Tisztelt Hitelező` & `Tisztelt Engedményes`).
  - Pre-filled official templates for Complaint to the Bank, MNB request (1122 Budapest, Krisztina krt. 6. / 1534 Budapest BKKP Pf. 777), PBT Form 150 (1525 Budapest, Pf. 172), Enforcement Stay (`birosag.hu`, Vht. 48–49. §), Lawyer-mode `Keresetlevél` (Annex 13 of 17/2020 IM Decree), and facts-only Lawyer/Legal-Aid Summary.
  - Official help card links strictly to official MNB and PBT portals.
- **Guided Start ("Nincsenek meg a papírjaim"):** 3-question no-documents flow with zero upload, zero model download, and zero amounts.
- **Distinct Victim Mode & Lawyer Mode:** Plain everyday Hungarian wizard for borrowers; full 9-category evidence table, editable notes, CJEU/Kúria citation matrix, pending watchlist, CSV/JSON export, `Keresetlevél`, and multi-case Dexie workspace for lawyers.
- **Non-Chinese local AI options only:** Built-in 0 MB deterministic analyzer (default), optional WebGPU (`gemma-4-E2B-it-q4f16_1-MLC`, `Ministral-3-3B-Instruct-2512-BF16-q4f16_1-MLC`, `gemma3-1b-it-q4f16_1-MLC`), or user's own local Ollama / LM Studio (`http://localhost:11434/v1`).

---

## Quick Start (Active Web App v2.0)

```bash
npm install
npm run dev       # Local dev server
npm run build     # TypeScript check + pure static build into dist/
npm test          # Vitest unit tests + P0.6 accuracy benchmark
npm run test:e2e  # Playwright end-to-end tests (asserts 0 cloud AI calls)
```

Static output is written directly to `dist/` and deploys as a 100% static site (GitHub Pages, Cloudflare Pages, or Vercel Static via `vercel.json`).

---

## Repository Structure

| Path | Status | Purpose |
|---|---|---|
| `src/web/` | **Active (v2.0)** | Modular TypeScript/React local browser app (`ocr/`, `pii/`, `llm/`, `legal/`, `calculator/`, `documents/`, `storage/`, `components/`, `tests/`) |
| `dist/` | **Active (Build Output)** | Generated 100% static production bundle (`npm run build`) |
| `e2e/` | **Active** | Playwright end-to-end tests asserting zero cloud AI requests |
| `docs/accuracy-benchmark.md` | **Active** | P0.6 Answer-Key accuracy test record |
| `spec.md` | **Active** | Full v2.0 product & engineering specification |
| `src/*.rs`, `Cargo.toml`, `migrations/`, `mistral_ocr_processor/`, `start*.sh`, `static/` | **Legacy / Archived (v1)** | Original Rust/Actix-web/SQLite + Python OCR prototype — superseded by `src/web/` |

---

## Accuracy Benchmark (P0.6)

See [docs/accuracy-benchmark.md](./docs/accuracy-benchmark.md) for the recorded 20-set (160-answer) benchmark results and `[NOT MEASURED]` notice.
