import { InferenceSession, Tensor } from 'onnxruntime-react-native';
import { Asset } from 'expo-asset';
import { EMBEDDING_DIM, MODEL_INPUT_SIZE } from '../types';
import { normalizeEmbedding } from '../utils/math';

let session: InferenceSession | null = null;

export async function loadModel(): Promise<void> {
  if (session) return;

  const asset = Asset.fromModule(require('../../assets/models/mobilefacenet.onnx'));
  await asset.downloadAsync();

  if (!asset.localUri) {
    throw new Error('Failed to download ONNX model');
  }

  session = await InferenceSession.create(asset.localUri);
}

export function isModelLoaded(): boolean {
  return session !== null;
}

export function preprocessFacePixels(
  pixels: Uint8Array,
  srcWidth: number,
  srcHeight: number
): Float32Array {
  // Resize to MODEL_INPUT_SIZE x MODEL_INPUT_SIZE and normalize to [-1, 1]
  const size = MODEL_INPUT_SIZE;
  const result = new Float32Array(3 * size * size);

  const scaleX = srcWidth / size;
  const scaleY = srcHeight / size;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const srcX = Math.min(Math.floor(x * scaleX), srcWidth - 1);
      const srcY = Math.min(Math.floor(y * scaleY), srcHeight - 1);
      const srcIdx = (srcY * srcWidth + srcX) * 4; // RGBA

      // NCHW format: channel-first, normalized to [-1, 1]
      const pixelIdx = y * size + x;
      result[0 * size * size + pixelIdx] = (pixels[srcIdx] / 255.0 - 0.5) / 0.5;     // R
      result[1 * size * size + pixelIdx] = (pixels[srcIdx + 1] / 255.0 - 0.5) / 0.5; // G
      result[2 * size * size + pixelIdx] = (pixels[srcIdx + 2] / 255.0 - 0.5) / 0.5; // B
    }
  }

  return result;
}

export async function generateEmbedding(
  preprocessedInput: Float32Array
): Promise<Float32Array> {
  if (!session) {
    throw new Error('Model not loaded. Call loadModel() first.');
  }

  const inputTensor = new Tensor('float32', preprocessedInput, [1, 3, MODEL_INPUT_SIZE, MODEL_INPUT_SIZE]);

  const feeds: Record<string, Tensor> = {};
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
