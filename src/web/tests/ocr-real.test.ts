import { describe, expect, it } from 'vitest';
import { PDFDocument, StandardFonts } from 'pdf-lib';
import {
  hasMeaningfulDigitalText,
  isCorruptedEmbeddedOcr,
  reconstructPageLinesFromPdfItems,
  type PdfTextLikeItem,
} from '../ocr/ingest';
import { preprocessImageData } from '../ocr/preprocess';

describe('Programmatic Digital PDF & Shadowed Photo Preprocessing Tests', () => {
  it('reconstructs exact top-to-bottom, left-to-right reading order from scrambled PDF text items', () => {
    // Intentionally scrambled PDF content stream order (bottom line first, right column before left)
    const scrambledItems: PdfTextLikeItem[] = [
      { str: '20 év', transform: [12, 0, 0, 12, 160, 620], width: 35, height: 12 },
      { str: 'Futamidő:', transform: [12, 0, 0, 12, 72, 620], width: 65, height: 12 },
      { str: '85 000 CHF', transform: [12, 0, 0, 12, 190, 680], width: 70, height: 12 },
      { str: 'Kölcsön összege:', transform: [12, 0, 0, 12, 72, 680], width: 105, height: 12 },
      { str: 'DEVIZAALAPÚ KÖLCSÖNSZERZŐDÉS', transform: [16, 0, 0, 16, 72, 760], width: 280, height: 16 },
      { str: 'Hitelező: Erste Bank Hungary Zrt.', transform: [12, 0, 0, 12, 72, 710], width: 200, height: 12 },
      { str: 'Ügyleti kamat: 4,5%', transform: [12, 0, 0, 12, 72, 650], width: 130, height: 12 },
    ];

    const text = reconstructPageLinesFromPdfItems(scrambledItems);
    const lines = text.split('\n').filter(Boolean);

    expect(lines[0]).toBe('DEVIZAALAPÚ KÖLCSÖNSZERZŐDÉS');
    expect(lines[1]).toBe('Hitelező: Erste Bank Hungary Zrt.');
    expect(lines[2]).toBe('Kölcsön összege: 85 000 CHF');
    expect(lines[3]).toBe('Ügyleti kamat: 4,5%');
    expect(lines[4]).toBe('Futamidő: 20 év');
    expect(hasMeaningfulDigitalText(text)).toBe(true);
  });

  it('extracts a real programmatically generated 3-page digital PDF via pdfjs-dist in exact page & line order', async () => {
    // Build a real 3-page digital PDF with out-of-order draw calls on Page 1
    const pdfDoc = await PDFDocument.create();
    const font = await pdfDoc.embedFont(StandardFonts.Helvetica);

    const p1 = pdfDoc.addPage([595, 842]);
    // Draw bottom line FIRST, top heading LAST to verify Y-sorting!
    p1.drawText('Futamido: 20 ev', { x: 60, y: 620, size: 12, font });
    p1.drawText('Kolcson osszege: 95 000 CHF', { x: 60, y: 680, size: 12, font });
    p1.drawText('Hitelezo: Erste Bank Hungary Zrt.', { x: 60, y: 740, size: 12, font });
    p1.drawText('PAGE ONE HEADER - DIGITAL CONTRACT', { x: 60, y: 790, size: 14, font });

    const p2 = pdfDoc.addPage([595, 842]);
    p2.drawText('PAGE TWO - PAYMENT HISTORY', { x: 60, y: 790, size: 14, font });
    p2.drawText('Osszes befizetes: 25 400 000 Ft', { x: 60, y: 740, size: 12, font });

    const p3 = pdfDoc.addPage([595, 842]);
    p3.drawText('PAGE THREE - CLOSING SIGNATURES', { x: 60, y: 790, size: 14, font });
    p3.drawText('Kelt: Budapest, 2007.06.15.', { x: 60, y: 740, size: 12, font });

    const pdfBytes = await pdfDoc.save();

    // Parse with pdfjs-dist legacy build in Node and verify exact page + line reading order
    const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
    const loadingTask = pdfjs.getDocument({ data: new Uint8Array(pdfBytes), useWorkerFetch: false, isEvalSupported: false });
    const parsed = await loadingTask.promise;

    expect(parsed.numPages).toBe(3);

    const extractedPages: string[] = [];
    for (let i = 1; i <= parsed.numPages; i++) {
      const page = await parsed.getPage(i);
      const content = await page.getTextContent();
      extractedPages.push(reconstructPageLinesFromPdfItems(content.items as PdfTextLikeItem[]));
    }

    // Verify Page 1 reading order is restored top-to-bottom despite reverse draw order!
    const p1Lines = extractedPages[0].split('\n').filter(Boolean);
    expect(p1Lines[0]).toContain('PAGE ONE HEADER');
    expect(p1Lines[1]).toContain('Erste Bank Hungary Zrt.');
    expect(p1Lines[2]).toContain('95 000 CHF');
    expect(p1Lines[3]).toContain('Futamido: 20 ev');

    expect(extractedPages[1]).toContain('PAGE TWO - PAYMENT HISTORY');
    expect(extractedPages[1]).toContain('25 400 000 Ft');
    expect(extractedPages[2]).toContain('PAGE THREE - CLOSING SIGNATURES');
  });

  it('flattens heavy shadow gradient on photographed pages while preserving dark ink contrast on BOTH sides', () => {
    // Synthesize a 240x120 photo with dark shadow on left (paper=90, ink=25) and bright right (paper=240, ink=70)
    const width = 240;
    const height = 120;
    const data = new Uint8ClampedArray(width * height * 4);

    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const shade = 0.38 + 0.62 * (x / width); // dark left shadow -> bright right
        const isInkStroke =
          (x >= 35 && x <= 42 && y >= 40 && y <= 80) || // ink bar in dark shadow (left)
          (x >= 195 && x <= 202 && y >= 40 && y <= 80); // ink bar in bright light (right)
        const baseLum = isInkStroke ? 65 : 242;
        const val = Math.round(baseLum * shade);
        const idx = (y * width + x) * 4;
        data[idx] = val;
        data[idx + 1] = val;
        data[idx + 2] = val;
        data[idx + 3] = 255;
      }
    }

    preprocessImageData({ data, width, height });

    const lumAt = (x: number, y: number) => data[(y * width + x) * 4];

    // Paper in BOTH dark shadow (left) and bright light (right) must now be clean bright white (>= 230)
    expect(lumAt(15, 60)).toBeGreaterThanOrEqual(230);
    expect(lumAt(225, 60)).toBeGreaterThanOrEqual(230);

    // Ink strokes in BOTH dark shadow (left) and bright light (right) must remain crisp dark ink (<= 80)
    expect(lumAt(38, 60)).toBeLessThanOrEqual(80);
    expect(lumAt(198, 60)).toBeLessThanOrEqual(80);
  });

  it('rejects corrupted legacy scanner OCR text layers while accepting clean Hungarian digital PDFs', () => {
    const corruptedLegacyOcr = `
      Hitelazonos[6 szdm: H0317243 AEGON MagyaroBzag H(et Z.t. INGATLANT TERHEL6 JELzALoGSzERz6DFS
      Amely l€lrejott egy.€sr6l.z AEGON Magy oF2lg Hitet Z1'tk6.ii€n MOk6d6 R6sv6ny6Basag Gzekhety
      Zabckdlelczetl Ad6s Lakc&arr kdl6dnszez6d€sr kdtdtt
    `;
    const cleanHungarianDigital = `
      DEVIZAALAPÚ JELZÁLOGKÖLCSÖN-SZERZŐDÉS
      Amely létrejött egyrészről az AEGON Magyarország Hitel Zártkörűen Működő Részvénytársaság,
      másrészről az Adós között 2010. év 09. hó 03. napján. A Kölcsön összege 103.847,8 EUR,
      éves 5,71% ügyleti kamat, futamidő 35 év.
    `;

    expect(isCorruptedEmbeddedOcr(corruptedLegacyOcr)).toBe(true);
    expect(hasMeaningfulDigitalText(corruptedLegacyOcr)).toBe(false);
    expect(isCorruptedEmbeddedOcr(cleanHungarianDigital)).toBe(false);
    expect(hasMeaningfulDigitalText(cleanHungarianDigital)).toBe(true);
  });
});
