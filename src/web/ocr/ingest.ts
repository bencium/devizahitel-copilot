import type { DocumentPage, ExtractionMethod, UploadedDoc } from '../types';
import { preprocessCanvasForOcr } from './preprocess';

export const ACCEPTED_PRIMARY_EXTENSIONS = ['.pdf', '.txt', '.eml', '.msg', '.html', '.htm'] as const;
export const ACCEPTED_PHOTO_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.heic'] as const;
export const ALL_ACCEPTED_EXTENSIONS = [
  ...ACCEPTED_PRIMARY_EXTENSIONS,
  ...ACCEPTED_PHOTO_EXTENSIONS,
] as const;

export interface OcrController {
  isPaused: () => boolean;
  isCancelled: () => boolean;
  waitWhilePaused: () => Promise<void>;
}

export interface IngestProgress {
  fileName: string;
  pageNumber: number;
  totalPages: number;
  stage: 'reading' | 'pdf-native' | 'local-ocr' | 'email' | 'done';
  percent: number;
}

export interface PdfTextLikeItem {
  str: string;
  transform: number[]; // [a, b, c, d, x, y]
  width?: number;
  height?: number;
  hasEOL?: boolean;
}

/**
 * Reconstruct exact top-to-bottom, left-to-right reading order from raw PDF.js text items.
 * Fixes scrambled PDF content streams and preserves real line & paragraph breaks!
 */
export function reconstructPageLinesFromPdfItems(items: PdfTextLikeItem[]): string {
  const positioned = items
    .filter((it) => typeof it.str === 'string' && it.str.length > 0 && Array.isArray(it.transform) && it.transform.length >= 6)
    .map((it) => {
      const x = it.transform[4];
      const y = it.transform[5];
      const fontHeight = Math.max(
        6,
        Math.abs(it.height || 0) || Math.hypot(it.transform[2], it.transform[3]) || Math.hypot(it.transform[0], it.transform[1]) || 11
      );
      const width = Math.max(0, it.width ?? it.str.length * fontHeight * 0.5);
      return { str: it.str, x, y, width, fontHeight };
    })
    .filter((it) => it.str.trim().length > 0);

  if (positioned.length === 0) return '';

  // Estimate median font height for line-grouping tolerance
  const heights = positioned.map((p) => p.fontHeight).sort((a, b) => a - b);
  const medianHeight = heights[Math.floor(heights.length / 2)] || 11;
  const lineTolerance = Math.max(3, medianHeight * 0.55);

  // Sort primarily top-to-bottom (higher PDF Y = higher on page), then left-to-right (lower X)
  positioned.sort((a, b) => {
    if (Math.abs(b.y - a.y) > lineTolerance) return b.y - a.y;
    return a.x - b.x;
  });

  // Group into visual lines
  const lines: Array<{ y: number; height: number; items: typeof positioned }> = [];
  for (const item of positioned) {
    const existing = lines.find((line) => Math.abs(line.y - item.y) <= lineTolerance);
    if (existing) {
      existing.items.push(item);
      existing.height = Math.max(existing.height, item.fontHeight);
    } else {
      lines.push({ y: item.y, height: item.fontHeight, items: [item] });
    }
  }

  // Sort lines strictly top-to-bottom, and items inside each line strictly left-to-right
  lines.sort((a, b) => b.y - a.y);

  const outputLines: string[] = [];
  let prevY: number | null = null;
  let prevHeight = medianHeight;

  for (const line of lines) {
    line.items.sort((a, b) => a.x - b.x);
    let lineText = '';
    let prevRightX: number | null = null;

    for (const part of line.items) {
      const token = part.str;
      if (prevRightX !== null) {
        const gap = part.x - prevRightX;
        const avgCharWidth = Math.max(2, part.fontHeight * 0.42);
        const needsSpace =
          gap > avgCharWidth * 0.35 &&
          !lineText.endsWith(' ') &&
          !token.startsWith(' ') &&
          !/^[,.;:!?)]/.test(token);
        if (needsSpace) lineText += ' ';
      }
      lineText += token;
      prevRightX = part.x + part.width;
    }

    const cleaned = lineText.replace(/\s{2,}/g, ' ').trim();
    if (!cleaned) continue;

    // Insert paragraph gap when vertical jump exceeds 1.8x line height
    if (prevY !== null && prevY - line.y > Math.max(prevHeight, line.height) * 1.85) {
      outputLines.push('');
    }
    outputLines.push(cleaned);
    prevY = line.y;
    prevHeight = line.height;
  }

  return outputLines.join('\n').trim();
}

/**
 * Detect corrupted legacy scanner OCR layers embedded inside scanned PDFs
 * (e.g. "TERHEL6", "JELzALoGSzERz6DFS", "l€lrejott", "Z1'tk6.ii€n", "MOk6d6").
 * When detected, we MUST discard the broken text layer and run clean 300 DPI Tesseract `hun`.
 */
export function isCorruptedEmbeddedOcr(text: string): boolean {
  const tokens = text
    .split(/\s+/)
    .map((t) => t.replace(/^[^A-Za-zÁÉÍÓÖŐÚÜŰáéíóöőúüű0-9€]+|[^A-Za-zÁÉÍÓÖŐÚÜŰáéíóöőúüű0-9€]+$/g, ''))
    .filter((t) => t.length >= 4);

  if (tokens.length < 15) return false;

  let corrupted = 0;
  for (const tok of tokens) {
    // Skip legitimate contract IDs / alphanumeric codes (all uppercase + digits like H0317243, CHF2007, 123456AB)
    if (/^[A-Z0-9/\-_.]+$/.test(tok)) continue;

    // 1. Digit embedded inside mixed/lowercase alphabetic word (e.g. "MOk6d6", "Ad6s", "TERHEL6", "Z1'tk6", "oF2lg")
    const digitInWord =
      /[a-záéíóöőúüű]\d|\d[a-záéíóöőúüű]|[A-ZÁÉÍÓÖŐÚÜŰ]{3,}6[A-ZÁÉÍÓÖŐÚÜŰ]*/.test(tok);
    // 2. Stray currency/bracket/symbol embedded inside letters (e.g. "l€lrejott", "H(et", "Hitelazonos[6", "Lakc&arr")
    const symbolInWord = /[A-Za-zÁÉÍÓÖŐÚÜŰáéíóöőúüű][€\[\]{}()$&|\\][A-Za-zÁÉÍÓÖŐÚÜŰáéíóöőúüű0-9]/.test(tok);
    // 3. Chaotic internal mixed case like "JELzALoGSzERz6DFS" or "MagyaroBzag" (not camelCase abbreviations like Nyrt/Zrt)
    const weirdCase = /[a-z][A-Z][a-z]/.test(tok) && !/^(?:Mc|Mac|iPhone|eBank|mBank)/.test(tok);

    if (digitInWord || symbolInWord || weirdCase) {
      corrupted++;
    }
  }

  return corrupted / tokens.length >= 0.04;
}

/**
 * Determine if a PDF page has a genuine, clean digital text layer vs. a scanned/image-only
 * or corrupted-embedded-OCR page.
 */
export function hasMeaningfulDigitalText(text: string): boolean {
  const trimmed = text.trim();
  if (trimmed.length < 30) return false;
  const alnum = trimmed.match(/[A-Za-zÁÉÍÓÖŐÚÜŰáéíóöőúüű0-9]/g) ?? [];
  if (alnum.length < 25) return false;
  const replacementCount = (trimmed.match(/\uFFFD/g) ?? []).length;
  if (replacementCount / trimmed.length >= 0.1) return false;
  if (isCorruptedEmbeddedOcr(trimmed)) return false;
  return true;
}

export function isPhotoFile(fileName: string, mimeType = ''): boolean {
  const lower = fileName.toLowerCase();
  if (ACCEPTED_PHOTO_EXTENSIONS.some((ext) => lower.endsWith(ext))) return true;
  return mimeType.startsWith('image/');
}

/**
 * Safe HTML-to-text extraction using DOMParser (never innerHTML — eliminates XSS & external resource fetch).
 */
export function extractTextFromHtml(html: string): string {
  const parser = new DOMParser();
  const doc = parser.parseFromString(html, 'text/html');
  doc.querySelectorAll('script, style, noscript').forEach((el) => el.remove());
  const raw = doc.body?.textContent ?? doc.documentElement?.textContent ?? '';
  return raw
    .replace(/\r\n/g, '\n')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export async function extractTextFromEml(buffer: ArrayBuffer): Promise<string> {
  const { default: PostalMime } = await import('postal-mime');
  const parser = new PostalMime();
  const email = await parser.parse(buffer);
  const headers: string[] = [];
  if (email.subject) headers.push(`Tárgy: ${email.subject}`);
  if (email.from?.address || email.from?.name) {
    headers.push(`Feladó: ${[email.from.name, email.from.address].filter(Boolean).join(' ')}`);
  }
  if (email.date) headers.push(`Dátum: ${email.date}`);
  const body = email.text?.trim() || (email.html ? extractTextFromHtml(email.html) : '');
  return [...headers, '', body].join('\n').trim();
}

export async function extractTextFromMsg(buffer: ArrayBuffer): Promise<string> {
  try {
    const { default: MsgReader } = await import('@kenjiuno/msgreader');
    const reader = new MsgReader(buffer);
    const data = reader.getFileData();
    if (!data || data.error) {
      throw new Error(data?.error || 'Érvénytelen vagy nem támogatott .msg fájl.');
    }
    const headers: string[] = [];
    if (data.subject) headers.push(`Tárgy: ${data.subject}`);
    if (data.senderName || data.senderEmail) {
      headers.push(`Feladó: ${[data.senderName, data.senderEmail].filter(Boolean).join(' ')}`);
    }
    if (data.messageDeliveryTime) headers.push(`Dátum: ${data.messageDeliveryTime}`);
    const body = data.body?.trim() || (data.bodyHtml ? extractTextFromHtml(data.bodyHtml) : '');
    const combined = [...headers, '', body].join('\n').trim();
    if (!combined) {
      throw new Error('Az .msg fájl nem tartalmaz kiolvasható szöveget.');
    }
    return combined;
  } catch (err) {
    throw new Error(
      `Az .msg fájl feldolgozása sikertelen (sérült vagy nem támogatott formátum): ${
        err instanceof Error ? err.message : String(err)
      }`
    );
  }
}

/**
 * Direct Tesseract.js Web Worker pool.
 * Note: Tesseract.js already spawns its own dedicated Web Worker internally!
 * Double-wrapping createWorker() inside an ES-module Worker breaks importScripts() in browsers.
 */
class LocalOcrPool {
  private workerPromise: Promise<import('tesseract.js').Worker> | null = null;
  private activeProgressCb: ((p: number) => void) | null = null;

  private ensureWorker(): Promise<import('tesseract.js').Worker> {
    if (!this.workerPromise) {
      this.workerPromise = (async () => {
        const { createWorker, OEM, PSM } = await import('tesseract.js');
        const worker = await createWorker('hun', OEM.LSTM_ONLY, {
          langPath: 'https://tessdata.projectnaptha.com/4.0.0_best',
          logger: (m) => {
            if (typeof m.progress === 'number' && m.status === 'recognizing text') {
              this.activeProgressCb?.(m.progress);
            }
          },
        });
        await worker.setParameters({
          tessedit_pageseg_mode: PSM.AUTO,
          preserve_interword_spaces: '1',
          user_defined_dpi: '300',
        });
        return worker;
      })();
    }
    return this.workerPromise;
  }

  async recognizeBlob(blob: Blob, onProgress?: (p: number) => void): Promise<string> {
    this.activeProgressCb = onProgress ?? null;
    try {
      const worker = await this.ensureWorker();
      const result = await worker.recognize(blob);
      return result.data.text ?? '';
    } finally {
      this.activeProgressCb = null;
    }
  }

  async terminate(): Promise<void> {
    if (this.workerPromise) {
      try {
        const w = await this.workerPromise;
        await w.terminate();
      } catch {
        // ignore
      }
      this.workerPromise = null;
    }
  }
}

export const localOcrPool = new LocalOcrPool();

async function canvasToBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('Nem sikerült a kép előkészítése helyi szövegfelismeréshez.'));
    }, 'image/png');
  });
}

async function preprocessImageFileForOcr(file: File): Promise<Blob> {
  if (typeof document === 'undefined' || typeof createImageBitmap === 'undefined') {
    return file;
  }
  try {
    const bitmap = await createImageBitmap(file);
    const canvas = document.createElement('canvas');
    // Normalize target width to ~1800–2400px (upscales tiny low-res photos, downscales huge 12MP phone photos)
    const maxDim = Math.max(bitmap.width, bitmap.height);
    let scale = 1;
    if (maxDim > 2400) scale = 2400 / maxDim;
    else if (maxDim < 1200) scale = Math.min(1.8, 1600 / maxDim);

    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return file;

    // Always fill opaque white first so transparent PNGs never turn black
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    preprocessCanvasForOcr(canvas);
    return await canvasToBlob(canvas);
  } catch {
    return file;
  }
}

export function formatPagesWithMarkers(pages: DocumentPage[]): string {
  return pages.map((p) => `--- PAGE ${p.pageNumber} ---\n${p.text.trim()}`).join('\n\n');
}

/**
 * Full 100% local file ingestion pipeline. Zero cloud calls.
 * Supports digital PDFs (exact Y/X reading order), scanned PDFs (300 DPI + local illumination flattening + Tesseract hun),
 * photographed pages, emails (.eml/.msg), HTML, and plain text.
 */
export async function ingestDocumentFile(
  file: File,
  caseId: string,
  options?: {
    controller?: OcrController;
    onProgress?: (progress: IngestProgress) => void;
    ocrRecognizer?: (blob: Blob, onProgress?: (p: number) => void) => Promise<string>;
  }
): Promise<UploadedDoc> {
  const id = `doc-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const lower = file.name.toLowerCase();
  const photoBackup = isPhotoFile(file.name, file.type);
  const controller = options?.controller;
  const recognize = options?.ocrRecognizer ?? ((b, cb) => localOcrPool.recognizeBlob(b, cb));
  let maxPercentEmitted = 0;
  const emitProgress = (progress: IngestProgress) => {
    const monotonic = Math.max(maxPercentEmitted, Math.min(100, Math.max(0, Math.round(progress.percent))));
    maxPercentEmitted = monotonic;
    options?.onProgress?.({ ...progress, percent: monotonic });
  };

  const baseDoc: UploadedDoc = {
    id,
    caseId,
    fileName: file.name,
    mimeType: file.type || 'application/octet-stream',
    sizeBytes: file.size,
    isPhotoBackup: photoBackup,
    uploadedAt: new Date().toISOString(),
    extractionMethod: 'text',
    pageCount: 1,
    pages: [],
    fullText: '',
    status: 'extracting',
  };

  try {
    if (lower.endsWith('.txt') || lower.endsWith('.md')) {
      const text = await file.text();
      const pages: DocumentPage[] = [{ pageNumber: 1, text, method: 'text' }];
      return {
        ...baseDoc,
        extractionMethod: 'text',
        pageCount: 1,
        pages,
        fullText: formatPagesWithMarkers(pages),
        status: 'done',
      };
    }

    if (lower.endsWith('.html') || lower.endsWith('.htm')) {
      const rawHtml = await file.text();
      const text = extractTextFromHtml(rawHtml);
      const pages: DocumentPage[] = [{ pageNumber: 1, text, method: 'text' }];
      return {
        ...baseDoc,
        extractionMethod: 'text',
        pageCount: 1,
        pages,
        fullText: formatPagesWithMarkers(pages),
        status: 'done',
      };
    }

    if (lower.endsWith('.eml')) {
      options?.onProgress?.({
        fileName: file.name,
        pageNumber: 1,
        totalPages: 1,
        stage: 'email',
        percent: 40,
      });
      const buf = await file.arrayBuffer();
      const text = await extractTextFromEml(buf);
      const pages: DocumentPage[] = [{ pageNumber: 1, text, method: 'email' }];
      return {
        ...baseDoc,
        extractionMethod: 'email',
        pageCount: 1,
        pages,
        fullText: formatPagesWithMarkers(pages),
        status: 'done',
      };
    }

    if (lower.endsWith('.msg')) {
      options?.onProgress?.({
        fileName: file.name,
        pageNumber: 1,
        totalPages: 1,
        stage: 'email',
        percent: 40,
      });
      const buf = await file.arrayBuffer();
      const text = await extractTextFromMsg(buf);
      const pages: DocumentPage[] = [{ pageNumber: 1, text, method: 'email' }];
      return {
        ...baseDoc,
        extractionMethod: 'email',
        pageCount: 1,
        pages,
        fullText: formatPagesWithMarkers(pages),
        status: 'done',
      };
    }

    if (photoBackup) {
      if (controller?.isCancelled()) {
        return { ...baseDoc, status: 'cancelled' };
      }
      await controller?.waitWhilePaused();
      emitProgress({
        fileName: file.name,
        pageNumber: 1,
        totalPages: 1,
        stage: 'local-ocr',
        percent: 10,
      });
      const processedBlob = await preprocessImageFileForOcr(file);
      const text = await recognize(processedBlob, (p) => {
        emitProgress({
          fileName: file.name,
          pageNumber: 1,
          totalPages: 1,
          stage: 'local-ocr',
          percent: Math.round(10 + p * 89),
        });
      });
      const pages: DocumentPage[] = [{ pageNumber: 1, text: text.trim(), method: 'local-ocr' }];
      return {
        ...baseDoc,
        extractionMethod: 'local-ocr',
        pageCount: 1,
        pages,
        fullText: formatPagesWithMarkers(pages),
        status: 'done',
      };
    }

    // PDF: Step 1 digital text layer (exact Y/X reading order) -> Step 2 300-DPI grayscale local Tesseract hun OCR
    if (lower.endsWith('.pdf') || file.type === 'application/pdf') {
      const pdfjs = await import('pdfjs-dist');
      const workerUrl = new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url).toString();
      if (!pdfjs.GlobalWorkerOptions.workerSrc) {
        pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
      }

      const data = new Uint8Array(await file.arrayBuffer());
      const pdfDoc = await pdfjs.getDocument({ data }).promise;
      const totalPages = pdfDoc.numPages;
      const pages: DocumentPage[] = [];
      let nativePages = 0;
      let ocrPages = 0;

      for (let pageNum = 1; pageNum <= totalPages; pageNum++) {
        if (controller?.isCancelled()) {
          return {
            ...baseDoc,
            pageCount: totalPages,
            pages,
            fullText: formatPagesWithMarkers(pages),
            status: 'cancelled',
          };
        }
        await controller?.waitWhilePaused();

        emitProgress({
          fileName: file.name,
          pageNumber: pageNum,
          totalPages,
          stage: 'pdf-native',
          percent: Math.round(((pageNum - 1) / totalPages) * 100),
        });

        const page = await pdfDoc.getPage(pageNum);
        const textContent = await page.getTextContent();
        const nativeText = reconstructPageLinesFromPdfItems(
          textContent.items as PdfTextLikeItem[]
        );

        if (hasMeaningfulDigitalText(nativeText)) {
          nativePages++;
          pages.push({ pageNumber: pageNum, text: nativeText, method: 'native' });
        } else {
          // Scanned page -> render at ~280-300 DPI with white background + adaptive preprocessing + Tesseract hun best
          emitProgress({
            fileName: file.name,
            pageNumber: pageNum,
            totalPages,
            stage: 'local-ocr',
            percent: Math.round(((pageNum - 1) / totalPages) * 100) + 1,
          });
          const baseViewport = page.getViewport({ scale: 1.0 });
          // Target ~280-300 DPI (~2200px A4 width) so dense 8-9pt Hungarian accents (ő, ű) read crisply
          const targetScale = Math.min(3.6, Math.max(2.6, 2250 / Math.max(1, baseViewport.width)));
          const viewport = page.getViewport({ scale: targetScale });
          const canvas = document.createElement('canvas');
          canvas.width = Math.round(viewport.width);
          canvas.height = Math.round(viewport.height);
          const ctx = canvas.getContext('2d', { willReadFrequently: true });
          if (!ctx) {
            pages.push({ pageNumber: pageNum, text: nativeText, method: 'native' });
            continue;
          }
          // Fill white background BEFORE rendering PDF (prevents black-on-transparent scan bugs!)
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          await page.render({ canvasContext: ctx, viewport }).promise;
          preprocessCanvasForOcr(canvas);
          const blob = await canvasToBlob(canvas);
          const ocrText = await recognize(blob, (p) => {
            emitProgress({
              fileName: file.name,
              pageNumber: pageNum,
              totalPages,
              stage: 'local-ocr',
              percent: Math.round(((pageNum - 1 + p) / totalPages) * 100),
            });
          });
          ocrPages++;
          pages.push({
            pageNumber: pageNum,
            text: ocrText.trim() || nativeText,
            method: 'local-ocr',
          });
        }
      }

      const extractionMethod: ExtractionMethod =
        ocrPages === 0 ? 'native' : nativePages === 0 ? 'local-ocr' : 'hybrid';

      options?.onProgress?.({
        fileName: file.name,
        pageNumber: totalPages,
        totalPages,
        stage: 'done',
        percent: 100,
      });

      return {
        ...baseDoc,
        extractionMethod,
        pageCount: totalPages,
        pages,
        fullText: formatPagesWithMarkers(pages),
        status: 'done',
      };
    }

    throw new Error(
      `Nem támogatott fájltípus: ${file.name}. Támogatott: PDF, TXT, EML, MSG, HTML, illetve tartalék fotóként JPG/PNG/HEIC.`
    );
  } catch (err) {
    return {
      ...baseDoc,
      status: 'error',
      errorMessage: err instanceof Error ? err.message : String(err),
    };
  }
}
