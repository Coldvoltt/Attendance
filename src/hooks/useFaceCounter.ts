import { useCallback, useRef, useState } from 'react';
import type { DetectedFace, HSLColor, PipelineConfig, TrackedFace } from '../types';
import { DEFAULT_PIPELINE_CONFIG } from '../types';
import { uuid, embeddingToBlob } from '../utils/math';
import { filterQualityFaces, computeFaceCropRegion, computeGarmentRegion } from '../services/FaceDetectionService';
import { generateEmbedding, preprocessFacePixels, isModelLoaded } from '../services/EmbeddingService';
import { extractDominantColor } from '../services/ColorExtractionService';
import { findBestMatch } from '../services/FaceMatchingService';
import * as SessionService from '../services/SessionService';

interface UseFaceCounterResult {
  count: number;
  detectedFaces: DetectedFace[];
  isProcessing: boolean;
  sessionId: string | null;
  startSession: () => void;
  stopSession: () => Promise<{ uniqueCount: number; durationSeconds: number }>;
  processFaces: (faces: DetectedFace[], frameData: Uint8Array, frameWidth: number, frameHeight: number) => void;
}

export function useFaceCounter(
  config: PipelineConfig = DEFAULT_PIPELINE_CONFIG
): UseFaceCounterResult {
  const [count, setCount] = useState(0);
  const [detectedFaces, setDetectedFaces] = useState<DetectedFace[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [sessionId, setSessionId] = useState<string | null>(null);

  const trackedFacesRef = useRef<TrackedFace[]>([]);
  const isProcessingRef = useRef(false);
  const sessionStartRef = useRef<number>(0);
  const sessionIdRef = useRef<string | null>(null);
  const countRef = useRef(0);

  const startSession = useCallback(() => {
    const id = uuid();
    const now = Date.now();

    trackedFacesRef.current = [];
    isProcessingRef.current = false;
    countRef.current = 0;
    sessionStartRef.current = now;
    sessionIdRef.current = id;

    setCount(0);
    setDetectedFaces([]);
    setSessionId(id);

    SessionService.createSession({
      id,
      date: new Date(now).toISOString(),
      uniqueCount: 0,
      durationSeconds: 0,
      createdAt: now,
    }).catch(console.error);
  }, []);

  const stopSession = useCallback(async () => {
    const duration = (Date.now() - sessionStartRef.current) / 1000;
    const uniqueCount = countRef.current;
    const sid = sessionIdRef.current;

    if (sid) {
      await SessionService.finalizeSession(sid, uniqueCount, duration);
    }

    sessionIdRef.current = null;
    setSessionId(null);

    return { uniqueCount, durationSeconds: duration };
  }, []);

  const processFrameAsync = useCallback(
    async (faces: DetectedFace[], frameData: Uint8Array, frameWidth: number, frameHeight: number) => {
      if (!isModelLoaded() || !sessionIdRef.current) return;

      const qualityFaces = filterQualityFaces(faces, config);
      if (qualityFaces.length === 0) return;

      for (const face of qualityFaces) {
        try {
          const cropRegion = computeFaceCropRegion(face.bounds, frameWidth, frameHeight);
          const cropPixels = extractRegionPixels(frameData, frameWidth, cropRegion.x, cropRegion.y, cropRegion.width, cropRegion.height);
          const preprocessed = preprocessFacePixels(cropPixels, cropRegion.width, cropRegion.height);
          const embedding = await generateEmbedding(preprocessed);

          const garmentRegion = computeGarmentRegion(face.bounds, frameWidth, frameHeight);
          let garmentColor: HSLColor = { h: 0, s: 0, l: 0.5 };
          if (garmentRegion.width > 0 && garmentRegion.height > 0) {
            const garmentPixels = extractRegionPixels(frameData, frameWidth, garmentRegion.x, garmentRegion.y, garmentRegion.width, garmentRegion.height);
            garmentColor = extractDominantColor(garmentPixels, garmentRegion.width, garmentRegion.height);
          }

          const match = findBestMatch(embedding, garmentColor, trackedFacesRef.current, config);

          if (!match.matched) {
            const faceId = uuid();
            trackedFacesRef.current.push({
              id: faceId,
              embedding,
              garmentColor,
              detectedAt: Date.now(),
            });

            countRef.current += 1;
            setCount(countRef.current);

            if (sessionIdRef.current) {
              SessionService.saveFace({
                id: faceId,
                sessionId: sessionIdRef.current,
                embeddingBlob: embeddingToBlob(embedding),
                garmentColor: JSON.stringify(garmentColor),
                detectedAt: Date.now(),
              }).catch(console.error);
            }
          }
        } catch (e) {
          console.error('Face processing error:', e);
        }
      }
    },
    [config]
  );

  const processFaces = useCallback(
    (faces: DetectedFace[], frameData: Uint8Array, frameWidth: number, frameHeight: number) => {
      if (isProcessingRef.current || !sessionIdRef.current) return;

      setDetectedFaces(faces);

      if (faces.length === 0) return;

      isProcessingRef.current = true;
      setIsProcessing(true);

      processFrameAsync(faces, frameData, frameWidth, frameHeight).finally(() => {
        isProcessingRef.current = false;
        setIsProcessing(false);
      });
    },
    [processFrameAsync]
  );

  return {
    count,
    detectedFaces,
    isProcessing,
    sessionId,
    startSession,
    stopSession,
    processFaces,
  };
}

function extractRegionPixels(
  frameData: Uint8Array,
  frameWidth: number,
  x: number,
  y: number,
  width: number,
  height: number
): Uint8Array {
  const pixels = new Uint8Array(width * height * 4);
  for (let row = 0; row < height; row++) {
    const srcOffset = ((y + row) * frameWidth + x) * 4;
    const dstOffset = row * width * 4;
    pixels.set(frameData.subarray(srcOffset, srcOffset + width * 4), dstOffset);
  }
  return pixels;
}
