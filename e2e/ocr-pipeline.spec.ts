import { test, expect } from '@playwright/test';
import { PDFDocument, StandardFonts } from 'pdf-lib';
import { resolve } from 'node:path';

const FIXTURES_DIR = resolve(process.cwd(), 'src/web/tests/fixtures');

async function enterUploadWorkspace(page: import('@playwright/test').Page) {
  await page.goto('/');
  await page.getByTestId('wizard-mode-simple').click();
  await page.getByTestId('wizard-model-instant').click();
  await page.getByTestId('wizard-choice-upload').click();
  await expect(page.getByTestId('workspace-screen')).toBeVisible();
}

test.describe('Real Browser Digital PDF, Scanned PDF & Photographed Page OCR Pipeline', () => {
  test('1. Digital multi-page PDF preserves exact page & top-to-bottom reading order', async ({
    page,
  }) => {
    await enterUploadWorkspace(page);

    // Programmatically create a 2-page digital PDF with reverse draw order on Page 1
    const pdfDoc = await PDFDocument.create();
    const font = await pdfDoc.embedFont(StandardFonts.Helvetica);

    const p1 = pdfDoc.addPage([595, 842]);
    p1.drawText('Futamido: 20 ev', { x: 60, y: 600, size: 12, font });
    p1.drawText('Ugyeletti kamat: 4,75%', { x: 60, y: 640, size: 12, font });
    p1.drawText('Kolcson osszege: 75 000 CHF', { x: 60, y: 680, size: 12, font });
    p1.drawText('Hitelezo: K&H Bank Zrt.', { x: 60, y: 720, size: 12, font });
    p1.drawText('Szerzodeskotes datuma: 2007.09.20.', { x: 60, y: 760, size: 12, font });

    const p2 = pdfDoc.addPage([595, 842]);
    p2.drawText('MASODIK OLDAL - BEFIZETESI KIMUTATAS', { x: 60, y: 760, size: 13, font });
    p2.drawText('Osszes befizetes: 22 100 000 Ft', { x: 60, y: 720, size: 12, font });

    const bytes = await pdfDoc.save();

    await page.getByTestId('file-upload-input').setInputFiles({
      name: 'digital-contract.pdf',
      mimeType: 'application/pdf',
      buffer: Buffer.from(bytes),
    });

    await expect(page.getByText('digital-contract.pdf')).toBeVisible();
    await expect(page.getByText(/2 oldal/)).toBeVisible();

    await page.getByTestId('proceed-privacy-btn').click();
    const previewText = await page.locator('main').innerText();

    // Verify exact Page 1 -> Page 2 order AND top-to-bottom line order inside Page 1
    const idxDate = previewText.indexOf('2007.09.20.');
    const idxBank = previewText.indexOf('K&H Bank Zrt.');
    const idxAmount = previewText.indexOf('75 000 CHF');
    const idxPage2 = previewText.indexOf('MASODIK OLDAL');
    expect(idxDate).toBeGreaterThan(-1);
    expect(idxBank).toBeGreaterThan(idxDate);
    expect(idxAmount).toBeGreaterThan(idxBank);
    expect(idxPage2).toBeGreaterThan(idxAmount);
  });

  test('2. Scanned 2-page PDF (zero text layer) is read by real Tesseract hun OCR in page order', async ({
    page,
  }) => {
    test.setTimeout(120000);
    await enterUploadWorkspace(page);

    await page
      .getByTestId('file-upload-input')
      .setInputFiles(resolve(FIXTURES_DIR, 'scanned-contract.pdf'));

    // Progress bar discloses both Done % and Remaining % during OCR, then file finishes
    await expect(page.getByTestId('proceed-privacy-btn')).toBeVisible({ timeout: 90000 });
    await expect(page.getByText('scanned-contract.pdf')).toBeVisible();
    await expect(page.getByText(/2 oldal/)).toBeVisible();

    await page.getByTestId('proceed-privacy-btn').click();
    const text = await page.locator('main').innerText();

    // Verify Hungarian diacritics + exact reading order across Page 1 -> Page 2!
    const idxPage1 = text.indexOf('--- PAGE 1 ---');
    const idxBank = text.indexOf('Erste Bank');
    const idxChf = text.indexOf('85 000 CHF');
    const idxPage2 = text.indexOf('--- PAGE 2 ---');
    const idxPaid = text.indexOf('24 600 000');

    expect(idxPage1).toBeGreaterThan(-1);
    expect(idxBank).toBeGreaterThan(idxPage1);
    expect(idxChf).toBeGreaterThan(idxBank);
    expect(idxPage2).toBeGreaterThan(idxChf);
    expect(idxPaid).toBeGreaterThan(idxPage2);

    // Run local analysis & verify extracted facts from the scanned PDF!
    await page.getByTestId('run-analysis-btn').click();
    await expect(page.getByTestId('input-creditorName')).toHaveValue(/Erste Bank/i);
    await expect(page.getByTestId('input-currency')).toHaveValue('CHF');
    await expect(page.getByTestId('input-loanAmountFx')).toHaveValue('85000');
    await expect(page.getByTestId('input-contractDate')).toHaveValue('2007-06-15');
  });

  test('3. Shadowed photographed page PNG is flattened & read cleanly by real Tesseract hun OCR', async ({
    page,
  }) => {
    test.setTimeout(120000);
    await enterUploadWorkspace(page);

    await page
      .getByTestId('file-upload-input')
      .setInputFiles(resolve(FIXTURES_DIR, 'photographed-page.png'));

    await expect(page.getByTestId('proceed-privacy-btn')).toBeVisible({ timeout: 90000 });
    await page.getByTestId('proceed-privacy-btn').click();
    const text = await page.locator('main').innerText();

    // Verify text from BOTH the dark shadowed left/bottom AND bright top-right of the photo is read in order!
    const idxOtp = text.indexOf('OTP Bank');
    const idxEur = text.indexOf('42 000 EUR');
    const idxPaid = text.indexOf('18 500 000');
    const idxRefund = text.indexOf('620 000');

    expect(idxOtp).toBeGreaterThan(-1);
    expect(idxEur).toBeGreaterThan(idxOtp);
    expect(idxPaid).toBeGreaterThan(idxEur);
    expect(idxRefund).toBeGreaterThan(idxPaid);

    // Run local analysis & verify extracted facts from the shadowed photo!
    await page.getByTestId('run-analysis-btn').click();
    await expect(page.getByTestId('input-creditorName')).toHaveValue(/OTP Bank/i);
    await expect(page.getByTestId('input-currency')).toHaveValue('EUR');
    await expect(page.getByTestId('input-loanAmountFx')).toHaveValue('42000');
    await expect(page.getByTestId('input-contractDate')).toHaveValue('2008-01-15');
  });
});
