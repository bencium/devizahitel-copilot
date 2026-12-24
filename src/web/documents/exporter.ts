import { Document, HeadingLevel, Packer, Paragraph, TextRun } from 'docx';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';

/**
 * Generate a real Microsoft Word .docx Blob preserving Hungarian UTF-8 diacritics (ő, ű, á, é, í, ó, ö, ú, ü).
 */
export async function buildDocxBlob(title: string, bodyText: string): Promise<Blob> {
  const lines = bodyText.split('\n');
  const children: Paragraph[] = [
    new Paragraph({
      text: title,
      heading: HeadingLevel.HEADING_1,
      spacing: { after: 200 },
    }),
  ];

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) {
      children.push(new Paragraph({ text: '', spacing: { after: 100 } }));
      continue;
    }
    const isSectionHeading =
      /^(?:[IVX]+\.|[0-9]+\.)\s+[A-ZÁÉÍÓÖŐÚÜŰ]/.test(trimmed) ||
      /^===+/.test(trimmed);

    const isWarningOrFlag =
      trimmed.includes('Becslés — jogász nem ellenőrizte') ||
      trimmed.includes('mesterséges intelligencia írta') ||
      trimmed.includes('FONTOS JOGI NYILATKOZAT') ||
      trimmed.includes('MNB 5 ÉVES FELTÉTEL');

    children.push(
      new Paragraph({
        spacing: { after: 90 },
        children: [
          new TextRun({
            text: line,
            bold: isSectionHeading || isWarningOrFlag,
            size: isSectionHeading ? 24 : 22,
            font: 'Calibri',
            color: isWarningOrFlag ? '9A3412' : '14171F',
          }),
        ],
      })
    );
  }

  const doc = new Document({
    sections: [
      {
        properties: {},
        children,
      },
    ],
  });

  return Packer.toBlob(doc);
}

/**
 * Helper to sanitize characters unsupported by WinAnsi StandardFonts when generating a quick offline PDF blob,
 * while also offering crisp browser print-to-PDF (@media print) with full Unicode font rendering.
 */
function toWinAnsiSafe(text: string): string {
  return text
    .replace(/ő/g, 'ö')
    .replace(/Ő/g, 'Ö')
    .replace(/ű/g, 'ü')
    .replace(/Ű/g, 'Ü')
    .replace(/[„”]/g, '"')
    .replace(/[–—]/g, '-')
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, ' ');
}

export async function buildPdfBlob(title: string, bodyText: string): Promise<Blob> {
  const pdfDoc = await PDFDocument.create();
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  const pageWidth = 595.28; // A4
  const pageHeight = 841.89;
  const margin = 48;
  const maxWidth = pageWidth - margin * 2;
  const fontSize = 10;
  const lineHeight = 14;

  let page = pdfDoc.addPage([pageWidth, pageHeight]);
  let y = pageHeight - margin;

  page.drawText(toWinAnsiSafe(title), {
    x: margin,
    y,
    size: 13,
    font: fontBold,
    color: rgb(0.08, 0.09, 0.12),
  });
  y -= 24;

  const rawLines = bodyText.split('\n');
  for (const rawLine of rawLines) {
    const safe = toWinAnsiSafe(rawLine);
    if (!safe.trim()) {
      y -= lineHeight * 0.7;
      if (y < margin) {
        page = pdfDoc.addPage([pageWidth, pageHeight]);
        y = pageHeight - margin;
      }
      continue;
    }

    // Word wrap
    const words = safe.split(/\s+/);
    let current = '';
    const wrapped: string[] = [];
    for (const w of words) {
      const candidate = current ? `${current} ${w}` : w;
      if (font.widthOfTextAtSize(candidate, fontSize) > maxWidth && current) {
        wrapped.push(current);
        current = w;
      } else {
        current = candidate;
      }
    }
    if (current) wrapped.push(current);

    for (const line of wrapped) {
      if (y < margin) {
        page = pdfDoc.addPage([pageWidth, pageHeight]);
        y = pageHeight - margin;
      }
      page.drawText(line, {
        x: margin,
        y,
        size: fontSize,
        font,
        color: rgb(0.08, 0.09, 0.12),
      });
      y -= lineHeight;
    }
  }

  const bytes = await pdfDoc.save();
  return new Blob([bytes.buffer as ArrayBuffer], { type: 'application/pdf' });
}

export function triggerBlobDownload(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
