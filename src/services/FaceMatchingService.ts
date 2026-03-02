import type { FaceMatch, HSLColor, PipelineConfig, TrackedFace } from '../types';
import { cosineSimilarity, hslDistance } from '../utils/math';

export function findBestMatch(
  embedding: Float32Array,
  garmentColor: HSLColor,
  trackedFaces: TrackedFace[],
  config: PipelineConfig
): FaceMatch {
  if (trackedFaces.length === 0) {
    return { matched: false, similarity: 0, colorDistance: 0 };
  }

  let bestSimilarity = -1;
  let bestColorDist = Infinity;
  let bestFaceId: string | undefined;
  let bestMatched = false;

  for (const tracked of trackedFaces) {
    const sim = cosineSimilarity(embedding, tracked.embedding);
    const colorDist = hslDistance(garmentColor, tracked.garmentColor);

    // Primary match: high face similarity
    // Secondary: color adds confidence but doesn't veto a strong face match
    if (sim > bestSimilarity) {
      bestSimilarity = sim;
      bestColorDist = colorDist;
      bestFaceId = tracked.id;

      // Match if face similarity exceeds threshold
      // Color distance is used as an additional signal
      if (sim >= config.similarityThreshold) {
        // Strong face match - accept if color is reasonably close,
        // or if face similarity is very high
        if (colorDist < config.colorDistanceThreshold || sim > 0.7) {
          bestMatched = true;
        }
      }
    }
  }

  return {
    matched: bestMatched,
    faceId: bestFaceId,
    similarity: bestSimilarity,
    colorDistance: bestColorDist,
  };
}
