import { describe, expect, it } from 'vitest';
import {
  extractTextFromEml,
  extractTextFromHtml,
  extractTextFromMsg,
  isPhotoFile,
} from '../ocr/ingest';

describe('Safe file ingestion (P0.1)', () => {
  it('strips HTML safely via DOMParser without executing scripts or keeping script tags', () => {
    const malicious = `
      <html>
        <head><style>body{color:red}</style><script>window.__xss = true; alert(1);</script></head>
        <body>
          <h1>Kölcsönszerződés</h1>
          <img src="https://evil.example/track.png" onerror="window.__xss=true" />
          <p>Hitelező: Erste Bank Hungary Zrt.</p>
        </body>
      </html>
    `;
    const text = extractTextFromHtml(malicious);
    expect(text).toContain('Kölcsönszerződés');
    expect(text).toContain('Erste Bank Hungary Zrt.');
    expect(text).not.toContain('alert(1)');
    expect(text).not.toContain('color:red');
  });

  it('parses UTF-8 / quoted-printable .eml messages cleanly', async () => {
    const rawEml = [
      'From: Bank <info@bank.hu>',
      'Subject: =?UTF-8?Q?Elsz=C3=A1mol=C3=B3_lev=C3=A9l?=',
      'Content-Type: text/plain; charset="utf-8"',
      'Content-Transfer-Encoding: quoted-printable',
      '',
      'Tisztelt =C3=9Cgyfel=C3=BCnk! A 2015-=C3=B6s elsz=C3=A1mol=C3=A1s =C3=B6sszege 450 000 Ft.',
    ].join('\r\n');
    const buf = new TextEncoder().encode(rawEml).buffer;
    const text = await extractTextFromEml(buf);
    expect(text).toContain('Elszámoló levél');
    expect(text).toContain('Tisztelt Ügyfelünk!');
    expect(text).toContain('450 000 Ft');
  });

  it('cleanly rejects corrupt/unsupported binary .msg files instead of dumping garbage', async () => {
    const garbage = new Uint8Array([0x00, 0x01, 0x02, 0xff, 0xfe]).buffer;
    await expect(extractTextFromMsg(garbage)).rejects.toThrow(/sikertelen/i);
  });

  it('identifies backup photo formats (.jpg/.png/.heic) vs primary PDFs', () => {
    expect(isPhotoFile('page1.jpg')).toBe(true);
    expect(isPhotoFile('IMG_001.HEIC')).toBe(true);
    expect(isPhotoFile('scan.png')).toBe(true);
    expect(isPhotoFile('szerzodes.pdf', 'application/pdf')).toBe(false);
  });
});
