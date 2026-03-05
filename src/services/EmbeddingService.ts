import { Asset } from 'expo-asset';
import { EMBEDDING_DIM, MODEL_INPUT_SIZE } from '../types';
import { normalizeEmbedding } from '../utils/math';

// Lazy-load onnxruntime to avoid crash if native binding isn't ready at import time
let ort: typeof import('onnxruntime-react-native') | null = null;
let session: any = null;
let modelError: string | null = null;

async function getOrt() {
  if (ort) return ort;
  try {
    const mod = require('onnxruntime-react-native');
    if (!mod || !mod.InferenceSession) {
      throw new Error('ONNX native module not available — app needs a dev build with onnxruntime-react-native linked');
    }
    ort = mod;
    return ort;
  } catch (e) {
    modelError = e instanceof Error ? e.message : 'Failed to load ONNX runtime';
    throw e;
  }
}

export async function loadModel(): Promise<void> {
  if (session) return;

  const runtime = await getOrt();

  const asset = Asset.fromModule(require('../../assets/models/mobilefacenet.onnx'));
  await asset.downloadAsync();

  if (!asset.localUri) {
    throw new Error('Failed to download ONNX model');
  }

  session = await runtime!.InferenceSession.create(asset.localUri);
}

export function isModelLoaded(): boolean {
  return session !== null;
}

export function getModelError(): string | null {
  return modelError;
}

export function preprocessFacePixels(
  pixels: Uint8Array,
  srcWidth: number,
  srcHeight: number
): Float32Array {
  const size = MODEL_INPUT_SIZE;
  const result = new Float32Array(3 * size * size);

  const scaleX = srcWidth / size;
  const scaleY = srcHeight / size;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const srcX = Math.min(Math.floor(x * scaleX), srcWidth - 1);
      const srcY = Math.min(Math.floor(y * scaleY), srcHeight - 1);
      const srcIdx = (srcY * srcWidth + srcX) * 4;

      const pixelIdx = y * size + x;
      result[0 * size * size + pixelIdx] = (pixels[srcIdx] / 255.0 - 0.5) / 0.5;
      result[1 * size * size + pixelIdx] = (pixels[srcIdx + 1] / 255.0 - 0.5) / 0.5;
      result[2 * size * size + pixelIdx] = (pixels[srcIdx + 2] / 255.0 - 0.5) / 0.5;
    }
  }

  return result;
}

export async function generateEmbedding(
  preprocessedInput: Float32Array
): Promise<Float32Array> {
  if (!session || !ort) {
    throw new Error('Model not loaded. Call loadModel() first.');
  }

  const inputTensor = new ort.Tensor('float32', preprocessedInput, [1, 3, MODEL_INPUT_SIZE, MODEL_INPUT_SIZE]);

  const feeds: Record<string, any> = {};
  const inputName = session.inputNames[0];
  feeds[inputName] = inputTensor;

  const results = await session.run(feeds);
  const outputName = session.outputNames[0];
  const output = results[outputName];

  const embedding = new Float32Array(EMBEDDING_DIM);
  const data = output.data as Float32Array;
  for (let i = 0; i < EMBEDDING_DIM; i++) {
    embedding[i] = data[i];
  }

  return normalizeEmbedding(embedding);
}

export async function releaseModel(): Promise<void> {
  if (session) {
    await session.release();
    session = null;
  }
}
