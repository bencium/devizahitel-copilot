import { test, expect } from '@playwright/test';

const CLOUD_AI_HOST_RE =
  /(mistral\.ai|openai\.com|anthropic\.com|generativelanguage\.googleapis\.com|openrouter\.ai|api\.cohere|huggingface\.co\/api)/i;

test.describe('Devizahitel Copilot v2.0 — Calm 4-Screen Wizard & Local E2E', () => {
  test('full wizard + back/restart + 25-page upload -> PII -> data/amounts -> forms -> FX rates -> persistence -> wipe -> ZERO cloud AI calls', async ({
    page,
  }) => {
    const forbiddenRequests: string[] = [];
    page.on('request', (req) => {
      const url = req.url();
      if (CLOUD_AI_HOST_RE.test(url)) {
        forbiddenRequests.push(url);
      }
    });

    await page.goto('/');

    // SCREEN 1: Egyszerű / Bonyolult + laptop notice + dated Dec 2026 disclaimer
    await expect(page.getByTestId('wizard-screen-mode')).toBeVisible();
    await expect(page.getByTestId('landing-laptop-notice')).toContainText('laptopon');
    await expect(page.getByTestId('dated-law-disclaimer')).toContainText('2026. decemberi');
    await expect(page.getByTestId('dated-law-disclaimer')).toContainText('December 2026');

    // Pick Egyszerű -> advances to Screen 2 (Gemma 4 / Ministral 3)
    await page.getByTestId('wizard-mode-simple').click();
    await expect(page.getByTestId('wizard-screen-model')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Gemma 4' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Ministral 3' })).toBeVisible();
    await expect(page.getByText(/Nagyon korlátozott • Nem ajánlott/i)).toBeVisible();

    // Test Back button on Screen 2 -> returns to Screen 1
    await page.getByTestId('wizard-back-btn').click();
    await expect(page.getByTestId('wizard-screen-mode')).toBeVisible();

    // Pick Egyszerű again -> Screen 2 -> Instant continue -> Screen 3
    await page.getByTestId('wizard-mode-simple').click();
    await page.getByTestId('wizard-model-instant').click();
    await expect(page.getByTestId('wizard-screen-choice')).toBeVisible();

    // Test Restart button on Screen 3 -> returns to Screen 1
    await page.getByTestId('wizard-restart-btn').click();
    await expect(page.getByTestId('wizard-screen-mode')).toBeVisible();

    // Walk cleanly through Screen 1 -> Screen 2 -> Screen 3 -> Upload
    await page.getByTestId('wizard-mode-simple').click();
    await page.getByTestId('wizard-model-instant').click();
    await page.getByTestId('wizard-choice-upload').click();

    // SCREEN 4: Final workspace (Upload -> Privacy -> Review -> Forms -> FX rates)
    await expect(page.getByTestId('workspace-screen')).toBeVisible();

    // Test Workspace Back button returns to Screen 3, then re-enter Upload
    await page.getByTestId('workspace-back-btn').click();
    await expect(page.getByTestId('wizard-screen-choice')).toBeVisible();
    await page.getByTestId('wizard-choice-upload').click();

    // Build 25-page synthetic Hungarian mortgage contract (>18,000 chars) + debt acknowledgement trap
    const fillerPage = (n: number) =>
      `--- PAGE ${n} ---\nÁltalános szerződési feltételek ${n}. oldal. A törlesztőrészletek devizában kerülnek nyilvántartásra és forintban fizetendők. `.repeat(
        8
      );
    const pages: string[] = [
      `--- PAGE 1 ---
DEVIZAALAPÚ JELZÁLOGKÖLCSÖN-SZERZŐDÉS
Hitelező: Erste Bank Hungary Zrt.
Adós: Kovács János
Anyja neve: Szabó Mária
Személyi igazolvány: 123456AB
Adóazonosító jel: 8345678901
Szerződésszám: CHF-2007/554433
Kölcsön összege: 100 000 CHF
Folyósított forintösszeg: 16 820 000 Ft
Szerződéskötés dátuma: 2007.06.15.
Ügyleti kamat: 4,5%
Futamidő: 20 év
Összes befizetés: 28 000 000 Ft`,
    ];
    for (let i = 2; i <= 24; i++) pages.push(fillerPage(i));
    pages.push(
      `--- PAGE 25 ---
MELLÉKLET: Tartozáselismerő nyilatkozat tervezet és végrehajtási lap hivatkozás (bírósági ügyszám: 12.Vh.998/2025).`
    );
    const fullContractText = pages.join('\n\n');

    await page.getByTestId('file-upload-input').setInputFiles({
      name: '25-oldalas-szerzodes.txt',
      mimeType: 'text/plain',
      buffer: Buffer.from(fullContractText, 'utf-8'),
    });
    await expect(page.getByText('25-oldalas-szerzodes.txt')).toBeVisible();

    // Step 2: Privacy (PII)
    await page.getByTestId('proceed-privacy-btn').click();
    await expect(page.getByText('[BORROWER_1]').first()).toBeVisible();
    await expect(page.getByText('[MOTHERS_NAME_1]').first()).toBeVisible();

    // Step 3: Local analysis -> Data & Amounts
    await page.getByTestId('run-analysis-btn').click();
    await expect(page.getByTestId('dont-sign-warning')).toBeVisible();
    await expect(page.getByTestId('enforcement-emergency-banner')).toBeVisible();
    await expect(page.getByTestId('not-measured-notice')).toContainText('valódi szerződéseken még nem mértük');

    // Honest no-defaults gate before confirmation
    await expect(page.getByTestId('missing-inputs-notice')).toBeVisible();
    await expect(page.getByTestId('calculated-amounts')).toHaveCount(0);

    // Confirm all extracted fields + 2015 settlement handling
    await page.getByTestId('confirm-all-btn').click();
    await page.getByTestId('input-settlementRefundMode').selectOption('not_received');
    await expect(page.getByTestId('calculated-amounts')).toBeVisible();
    await expect(page.getByTestId('amount-card-fx_difference')).toBeVisible();
    await expect(page.getByTestId('amount-card-full_restitution')).toBeVisible();
    await expect(page.getByTestId('amount-card-full_restitution_with_interest')).toHaveCount(0);

    // Add demand date D -> Amount 3 appears
    await page.getByTestId('input-demandDeliveryDate').fill('2025-07-01');
    await expect(page.getByTestId('amount-card-full_restitution_with_interest')).toBeVisible();

    // 2015 cash refund lowers Amount 2
    const beforeCash = await page.getByTestId('amount-value-full_restitution').textContent();
    await page.getByTestId('input-settlementRefundMode').selectOption('cash');
    await page.getByTestId('input-settlementRefundHuf').fill('1000000');
    const afterCash = await page.getByTestId('amount-value-full_restitution').textContent();
    expect(afterCash).not.toBe(beforeCash);

    // Switch to Detailed (Lawyer) mode & check precedent matrix
    await page.getByTestId('mode-lawyer-btn').click();
    await expect(page.getByTestId('lawyer-precedent-matrix')).toBeVisible();

    // Step 4: Forms (BKFSZ links + Keresetlevél .docx export + MNB/PBT-only help card)
    await page.getByTestId('nav-documents').click();
    await expect(page.getByTestId('bkfsz-bank-link')).toHaveAttribute(
      'href',
      'https://bankikarosult.hu/wp-content/uploads/2026/02/Tisztelt-Hitelezo-nyomtatvany.pdf'
    );
    await expect(page.getByTestId('bkfsz-collector-link')).toHaveAttribute(
      'href',
      'https://bankikarosult.hu/wp-content/uploads/2026/02/Tisztelt-Engedmenyes-nyomtatvany.pdf'
    );
    await expect(page.getByTestId('official-help-card')).not.toContainText('bankikarosult');

    await page.getByTestId('template-tab-court_claim').click();
    const downloadPromise = page.waitForEvent('download');
    await page.getByTestId('download-docx-btn').click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toMatch(/^court_claim-.*\.docx$/);

    // Step 5: FX Rates chart
    await page.getByTestId('nav-chart').click();
    await expect(page.locator('canvas')).toBeVisible();

    // Persistence across refresh -> stays in workspace with uploaded file preserved
    await page.reload();
    await expect(page.getByTestId('workspace-screen')).toBeVisible();
    await expect(page.getByText('25-oldalas-szerzodes.txt')).toBeVisible();

    // Header Restart returns to Screen 1 cleanly
    await page.getByTestId('header-restart-btn').click();
    await expect(page.getByTestId('wizard-screen-mode')).toBeVisible();

    // Re-enter workspace & wipe all local data
    await page.getByTestId('wizard-mode-simple').click();
    await page.getByTestId('wizard-model-instant').click();
    await page.getByTestId('wizard-choice-upload').click();
    await page.getByTestId('nav-cases').click();
    page.once('dialog', (dialog) => dialog.accept());
    await page.getByTestId('wipe-all-btn').click();
    await expect(page.getByTestId('wizard-screen-mode')).toBeVisible();

    expect(forbiddenRequests).toEqual([]);
  });

  test('Wizard Screen 3 -> Option 1 ("Nincsenek meg a papírjaim") works with 0 files & 0 amounts', async ({
    page,
  }) => {
    await page.goto('/');
    await page.getByTestId('wizard-mode-simple').click();
    await page.getByTestId('wizard-model-instant').click();
    await page.getByTestId('landing-guided-btn').click();

    await expect(page.getByTestId('guided-start-flow')).toBeVisible();
    await page.getByRole('button', { name: /Követeléskezelőnek adták el/i }).click();
    await page.getByRole('button', { name: /^Adós$/i }).click();
    await page.getByLabel(/Egyik sincs meg/i).check();

    const result = page.getByTestId('guided-start-result');
    await expect(result).toBeVisible();
    await expect(result).toContainText('NE ÍRJA ALÁ MÉG');
    await expect(result).toContainText('Tisztelt Engedményes');
    await expect(result).not.toContainText('000 Ft');
  });

  test('Phone viewport displays laptop-first notice first', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    await expect(page.getByTestId('mobile-laptop-notice')).toBeVisible();
    await expect(page.getByTestId('mobile-laptop-notice')).toContainText('laptopon');
  });

  test('Already-downloaded model is detected automatically — no forced re-download loop, zero 1px borders', async ({
    page,
  }) => {
    await page.goto('/');

    // Seed real browser Cache API entries matching WebLLM's webllm/model cache for gemma-4-E2B-it-q4f16_1-MLC
    await page.evaluate(async () => {
      const baseUrl =
        'https://huggingface.co/mlc-ai/gemma-4-E2B-it-q4f16_1-MLC/resolve/main/';
      const cache = await caches.open('webllm/model');
      const manifest = { records: [{ dataPath: 'params_shard_0.bin' }] };
      await cache.put(
        new URL('tensor-cache.json', baseUrl).href,
        new Response(JSON.stringify(manifest), {
          headers: { 'Content-Type': 'application/json' },
        })
      );
      await cache.put(
        new URL('params_shard_0.bin', baseUrl).href,
        new Response(new Uint8Array([1, 2, 3, 4]))
      );
      localStorage.setItem('dh_cached_models', JSON.stringify(['gemma-4-E2B-it-q4f16_1-MLC']));
    });

    await page.reload();

    // Screen 1 detects cached Gemma 4 and displays zero 1px borders on primary cards
    const simpleCard = page.getByTestId('wizard-mode-simple');
    await expect(simpleCard).toBeVisible();
    await expect(page.getByTestId('cached-model-detected-pill')).toContainText('Gemma 4');
    const borderWidth = await simpleCard.evaluate((el) => getComputedStyle(el).borderTopWidth);
    expect(borderWidth).toBe('0px');

    // Selecting Egyszerű skips straight to Screen 3 without forcing re-download
    await simpleCard.click();
    await expect(page.getByTestId('wizard-screen-choice')).toBeVisible();
    await expect(page.getByText('Gemma 4')).toBeVisible();

    // Opening model screen via "Csere" shows Gemma 4 as already downloaded (no download loop)
    await page.getByTestId('change-model-link').click();
    await expect(page.getByTestId('gemma4-cached-badge')).toBeVisible();
    await page.getByTestId('wizard-model-gemma4-ready').click();
    await expect(page.getByTestId('wizard-screen-choice')).toBeVisible();
  });
});
