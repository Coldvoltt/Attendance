import type { HSLColor } from '../types';
import { rgbToHsl } from '../utils/math';

const HUE_BINS = 12;
const SAT_BINS = 5;
const LIGHT_BINS = 5;

interface ColorBin {
  h: number;
  s: number;
  l: number;
  count: number;
  totalR: number;
  totalG: number;
  totalB: number;
}

export function extractDominantColor(
  pixels: Uint8Array,
  width: number,
  height: number
): HSLColor {
  if (width === 0 || height === 0) {
    return { h: 0, s: 0, l: 0.5 };
  }

  // Create histogram bins
  const bins: ColorBin[] = [];
  for (let h = 0; h < HUE_BINS; h++) {
    for (let s = 0; s < SAT_BINS; s++) {
      for (let l = 0; l < LIGHT_BINS; l++) {
        bins.push({ h, s, l, count: 0, totalR: 0, totalG: 0, totalB: 0 });
      }
    }
  }

  // Sample pixels (skip every other pixel for performance)
  const step = 2;
  for (let y = 0; y < height; y += step) {
    for (let x = 0; x < width; x += step) {
      const idx = (y * width + x) * 4;
      const r = pixels[idx];
      const g = pixels[idx + 1];
      const b = pixels[idx + 2];

      const hsl = rgbToHsl(r, g, b);

      const hBin = Math.min(Math.floor(hsl.h / (360 / HUE_BINS)), HUE_BINS - 1);
      const sBin = Math.min(Math.floor(hsl.s * SAT_BINS), SAT_BINS - 1);
      const lBin = Math.min(Math.floor(hsl.l * LIGHT_BINS), LIGHT_BINS - 1);

      const binIdx = hBin * SAT_BINS * LIGHT_BINS + sBin * LIGHT_BINS + lBin;
      bins[binIdx].count++;
      bins[binIdx].totalR += r;
      bins[binIdx].totalG += g;
      bins[binIdx].totalB += b;
    }
  }

  // Find dominant bin
  let maxBin = bins[0];
  for (const bin of bins) {
    if (bin.count > maxBin.count) {
      maxBin = bin;
    }
  }

  if (maxBin.count === 0) {
    return { h: 0, s: 0, l: 0.5 };
  }

  // Compute average color of dominant bin
  const avgR = maxBin.totalR / maxBin.count;
  const avgG = maxBin.totalG / maxBin.count;
  const avgB = maxBin.totalB / maxBin.count;

  return rgbToHsl(avgR, avgG, avgB);
}
