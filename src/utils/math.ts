import type { HSLColor } from '../types';

export function cosineSimilarity(a: Float32Array, b: Float32Array): number {
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  if (denom === 0) return 0;
  return dot / denom;
}

export function hslDistance(a: HSLColor, b: HSLColor): number {
  // Hue is circular (0-360), normalize to 0-1 for distance
  const hueDiff = Math.min(
    Math.abs(a.h - b.h) / 360,
    1 - Math.abs(a.h - b.h) / 360
  );
  const satDiff = Math.abs(a.s - b.s);
  const lightDiff = Math.abs(a.l - b.l);

  // Weighted distance: hue most important, then saturation, then lightness
  return Math.sqrt(
    hueDiff * hueDiff * 2.0 +
    satDiff * satDiff * 1.0 +
    lightDiff * lightDiff * 0.5
  );
}

export function rgbToHsl(r: number, g: number, b: number): HSLColor {
  r /= 255;
  g /= 255;
  b /= 255;

  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;

  if (max === min) {
    return { h: 0, s: 0, l };
  }

  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);

  let h: number;
  switch (max) {
    case r:
      h = ((g - b) / d + (g < b ? 6 : 0)) / 6;
      break;
    case g:
      h = ((b - r) / d + 2) / 6;
      break;
    default:
      h = ((r - g) / d + 4) / 6;
      break;
  }

  return { h: h * 360, s, l };
}

export function uuid(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export function embeddingToBlob(embedding: Float32Array): ArrayBuffer {
  const copy = new ArrayBuffer(embedding.byteLength);
  new Uint8Array(copy).set(new Uint8Array(embedding.buffer, embedding.byteOffset, embedding.byteLength));
  return copy;
}

export function blobToEmbedding(blob: ArrayBuffer): Float32Array {
  return new Float32Array(blob);
}

export function normalizeEmbedding(embedding: Float32Array): Float32Array {
  let norm = 0;
  for (let i = 0; i < embedding.length; i++) {
    norm += embedding[i] * embedding[i];
  }
  norm = Math.sqrt(norm);
  if (norm === 0) return embedding;

  const normalized = new Float32Array(embedding.length);
  for (let i = 0; i < embedding.length; i++) {
    normalized[i] = embedding[i] / norm;
  }
  return normalized;
}
