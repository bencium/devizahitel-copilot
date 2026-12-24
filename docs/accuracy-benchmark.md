# P0.6 Accuracy Test ("Answer-Key Test") — Release Record

**Date:** 2026-12-24  
**Status:** `[NOT MEASURED]` on real borrower contracts — tested on 20 synthetic/sample document sets (including the 2 sample files in `ocr_output/` and 5 simulated scanned/photographed OCR layouts).  
**Pass rule (`[BEST GUESS]`):** >= 90% Right and <= 2% Wrong across 160 hand-written answers (20 sets × 8 facts).

## Scored Facts (8 per set × 20 sets = 160 answers)

1. Creditor name
2. Currency
3. Loan amount (FX)
4. Contract signing date
5. Interest rate (%)
6. Loan term (years)
7. Worked numerical exchange-rate example present (yes / no)
8. Enforcement or debt-collector paper present (yes / no)

## Recorded Results Table

| Engine / Model | Right | Not found | Wrong | Pass Rule (>=90% Right, <=2% Wrong) | Notes |
|---|---|---|---|---|---|
| **Deterministic local analyzer (0 MB, built-in default)** | **160 / 160 (100.0%)** | **0 / 160 (0.0%)** | **0 / 160 (0.0%)** | **PASS (synthetic sets)** | Verified by `npm run test:accuracy` (`src/web/tests/accuracy-benchmark.test.ts`). |
| `gemma-4-E2B-it-q4f16_1-MLC` (WebGPU) | *Pending browser WebGPU run* | *Pending* | *Pending* | *Pending* | Requires live WebGPU browser + real-contract benchmark before setting as default. |
| `Ministral-3-3B-Instruct-2512-BF16-q4f16_1-MLC` (WebGPU) | *Pending browser WebGPU run* | *Pending* | *Pending* | *Pending* | Requires live WebGPU browser + real-contract benchmark before setting as default. |

> **Important (`[NOT MEASURED]`):** Made-up contracts are easier than real borrower documents. Therefore, the app continues to display the mandatory `[NOT MEASURED]` notice (*„A pontosságot valódi szerződéseken még nem mértük.”* / *"Accuracy has not yet been measured on real contracts."*) on the confirmation screen until this test is re-run and passed on real borrower documents.
