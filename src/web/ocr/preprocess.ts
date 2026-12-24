/**
 * Adaptive document image preprocessing for Tesseract 5 LSTM (`hun`, tessdata_best):
 * - Detects whether the image has uneven lighting / phone-photo shadows (via 4-quadrant paper brightness spread).
 * - If shadowed (phone photo): runs O(N) integral-image local background illumination flattening so both dark
 *   and bright regions become evenly lit crisp grayscale.
 * - If evenly lit (flatbed scan): preserves full anti-aliased grayscale with only gentle luminance normalization,
 *   avoiding stroke erosion on dense 8-9pt Hungarian legal text (ő, ű, é, á).
 */

export interface RawRgbaImage {
  data: Uint8ClampedArray;
  width: number;
  height: number;
}

function estimateUnevenLightingSpread(gray: Float32Array, width: number, height: number): number {
  const halfW = Math.max(1, Math.floor(width / 2));
  const halfH = Math.max(1, Math.floor(height / 2));
  const quadrants = [
    { x0: 0, x1: halfW, y0: 0, y1: halfH },
    { x0: halfW, x1: width, y0: 0, y1: halfH },
    { x0: 0, x1: halfW, y0: halfH, y1: height },
    { x0: halfW, x1: width, y0: halfH, y1: height },
  ];

  // Estimate 85th-percentile (paper background) luminance in each quadrant using a fast stride sample
  const stepX = Math.max(1, Math.floor(width / 80));
  const stepY = Math.max(1, Math.floor(height / 80));
  const bgValues: number[] = [];

  for (const q of quadrants) {
    const samples: number[] = [];
    for (let y = q.y0; y < q.y1; y += stepY) {
      const row = y * width;
      for (let x = q.x0; x < q.x1; x += stepX) {
        samples.push(gray[row + x]);
      }
    }
    if (samples.length === 0) continue;
    samples.sort((a, b) => a - b);
    bgValues.push(samples[Math.floor(samples.length * 0.85)]);
  }

  if (bgValues.length < 2) return 0;
  return Math.max(...bgValues) - Math.min(...bgValues);
}

export function preprocessImageData<T extends RawRgbaImage>(imageData: T): T {
  const { data, width, height } = imageData;
  const pixelCount = width * height;
  if (pixelCount === 0) return imageData;

  const gray = new Float32Array(pixelCount);
  for (let i = 0; i < pixelCount; i++) {
    const idx = i * 4;
    gray[i] = 0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2];
  }

  const lightingSpread = estimateUnevenLightingSpread(gray, width, height);

  // Evenly lit scan (spread <= 24): gentle grayscale preservation (optimal for dense 8pt legal text)
  if (lightingSpread <= 24) {
    for (let i = 0; i < pixelCount; i++) {
      const v = Math.min(255, Math.max(0, Math.round(gray[i])));
      const idx = i * 4;
      data[idx] = v;
      data[idx + 1] = v;
      data[idx + 2] = v;
      data[idx + 3] = 255;
    }
    return imageData;
  }

  // Unevenly lit / shadowed phone photograph: O(N) integral-image local illumination flattening
  const stride = width + 1;
  const integral = new Float64Array(stride * (height + 1));
  for (let y = 0; y < height; y++) {
    let rowSum = 0;
    const rowOffset = (y + 1) * stride;
    const prevRowOffset = y * stride;
    const srcOffset = y * width;
    for (let x = 0; x < width; x++) {
      rowSum += gray[srcOffset + x];
      integral[rowOffset + x + 1] = integral[prevRowOffset + x + 1] + rowSum;
    }
  }

  const radius = Math.min(55, Math.max(18, Math.round(Math.min(width, height) * 0.03)));
  const normalized = new Uint8ClampedArray(pixelCount);

  for (let y = 0; y < height; y++) {
    const y0 = Math.max(0, y - radius);
    const y1 = Math.min(height - 1, y + radius);
    const r0 = y0 * stride;
    const r1 = (y1 + 1) * stride;
    const rowStart = y * width;

    for (let x = 0; x < width; x++) {
      const x0 = Math.max(0, x - radius);
      const x1 = Math.min(width - 1, x + radius);
      const area = (x1 - x0 + 1) * (y1 - y0 + 1);
      const sum =
        integral[r1 + x1 + 1] -
        integral[r0 + x1 + 1] -
        integral[r1 + x0] +
        integral[r0 + x0];
      const localMean = Math.max(20, sum / area);
      const ratio = gray[rowStart + x] / localMean;

      let val: number;
      if (ratio >= 0.94) {
        val = 255;
      } else if (ratio <= 0.45) {
        val = Math.round((ratio / 0.45) * 45);
      } else {
        const t = (ratio - 0.45) / (0.94 - 0.45);
        val = Math.round(45 + t * 210);
      }
      normalized[rowStart + x] = val;
    }
  }

  for (let y = 0; y < height; y++) {
    const rowStart = y * width;
    for (let x = 0; x < width; x++) {
      const i = rowStart + x;
      let out = normalized[i];
      if (x > 0 && x < width - 1 && y > 0 && y < height - 1) {
        const blur =
          (normalized[i - width] +
            normalized[i + width] +
            normalized[i - 1] +
            normalized[i + 1] +
            normalized[i] * 4) /
          8;
        out = Math.min(255, Math.max(0, Math.round(out + 0.4 * (out - blur))));
      }
      const idx = i * 4;
      data[idx] = out;
      data[idx + 1] = out;
      data[idx + 2] = out;
      data[idx + 3] = 255;
    }
  }

  return imageData;
}

export function preprocessCanvasForOcr(canvas: HTMLCanvasElement): HTMLCanvasElement {
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return canvas;
  const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const processed = preprocessImageData(imageData);
  ctx.putImageData(processed, 0, 0);
  return canvas;
}
