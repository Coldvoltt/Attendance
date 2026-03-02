import React, { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Camera, useFrameProcessor } from 'react-native-vision-camera';
import Animated, { FadeIn } from 'react-native-reanimated';
import { runOnJS } from 'react-native-reanimated';
import { useFaceDetector, type Face } from 'react-native-vision-camera-face-detector';
import { useResizePlugin } from 'vision-camera-resize-plugin';

import { useCamera } from '../hooks/useCamera';
import { CounterDisplay } from '../components/CounterDisplay';
import { FaceOverlay } from '../components/FaceOverlay';
import { GlassCard } from '../components/GlassCard';
import type { DetectedFace, HSLColor, TrackedFace } from '../types';
import { DEFAULT_PIPELINE_CONFIG } from '../types';
import { uuid, embeddingToBlob } from '../utils/math';
import { filterQualityFaces, computeFaceCropRegion, computeGarmentRegion } from '../services/FaceDetectionService';
import { generateEmbedding, preprocessFacePixels, isModelLoaded } from '../services/EmbeddingService';
import { extractDominantColor } from '../services/ColorExtractionService';
import { findBestMatch } from '../services/FaceMatchingService';
import * as SessionService from '../services/SessionService';
import { colors, spacing, typography, borderRadius } from '../theme';

function formatTimer(seconds: number): string {
  const m = Math.floor(seconds / 60).toString().padStart(2, '0');
  const s = Math.floor(seconds % 60).toString().padStart(2, '0');
  return `${m}:${s}`;
}

export default function CameraScreen() {
  const router = useRouter();
  const { hasPermission, device } = useCamera();
  const cameraRef = useRef<Camera>(null);
  const faceDetector = useFaceDetector({
    performanceMode: 'fast',
    classificationMode: 'all',
  });
  const { resize } = useResizePlugin();

  const [count, setCount] = useState(0);
  const [detectedFaces, setDetectedFaces] = useState<DetectedFace[]>([]);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [cameraLayout, setCameraLayout] = useState({ x: 0, y: 0, width: 0, height: 0 });

  const trackedFacesRef = useRef<TrackedFace[]>([]);
  const isProcessingRef = useRef(false);
  const sessionIdRef = useRef<string | null>(null);
  const sessionStartRef = useRef<number>(0);
  const countRef = useRef(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Start session on mount
  useEffect(() => {
    const id = uuid();
    const now = Date.now();
    sessionIdRef.current = id;
    sessionStartRef.current = now;
    countRef.current = 0;

    SessionService.createSession({
      id,
      date: new Date(now).toISOString(),
      uniqueCount: 0,
      durationSeconds: 0,
      createdAt: now,
    }).catch(console.error);

    timerRef.current = setInterval(() => {
      setElapsedSeconds((Date.now() - now) / 1000);
    }, 1000);

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, []);

  const stopSession = useCallback(async () => {
    if (timerRef.current) clearInterval(timerRef.current);

    const duration = (Date.now() - sessionStartRef.current) / 1000;
    const sid = sessionIdRef.current;

    if (sid) {
      await SessionService.finalizeSession(sid, countRef.current, duration);
      router.replace(`/session/${sid}`);
    } else {
      router.back();
    }
  }, [router]);

  const processFrame = useCallback(
    async (faces: DetectedFace[], frameData: Uint8Array, frameWidth: number, frameHeight: number) => {
      if (!isModelLoaded() || !sessionIdRef.current) return;

      const qualityFaces = filterQualityFaces(faces, DEFAULT_PIPELINE_CONFIG);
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

          const match = findBestMatch(embedding, garmentColor, trackedFacesRef.current, DEFAULT_PIPELINE_CONFIG);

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
    []
  );

  const handleDetectedFaces = useCallback(
    (mlkitFaces: Face[], frameWidth: number, frameHeight: number, frameData: Uint8Array) => {
      if (isProcessingRef.current || !sessionIdRef.current) return;

      const faces: DetectedFace[] = mlkitFaces.map((f) => ({
        bounds: {
          x: f.bounds.x,
          y: f.bounds.y,
          width: f.bounds.width,
          height: f.bounds.height,
        },
        rollAngle: f.rollAngle ?? 0,
        yawAngle: f.yawAngle ?? 0,
        pitchAngle: f.pitchAngle ?? 0,
      }));

      setDetectedFaces(faces);

      if (faces.length === 0) return;

      isProcessingRef.current = true;

      processFrame(faces, frameData, frameWidth, frameHeight).finally(() => {
        isProcessingRef.current = false;
      });
    },
    [processFrame]
  );

  const frameProcessor = useFrameProcessor((frame) => {
    'worklet';
    const faces = faceDetector.detectFaces(frame);

    if (faces && faces.length > 0) {
      const resized = resize(frame, {
        scale: {
          width: frame.width,
          height: frame.height,
        },
        pixelFormat: 'rgba',
        dataType: 'uint8',
      });

      runOnJS(handleDetectedFaces)(faces, frame.width, frame.height, new Uint8Array(resized));
    } else {
      runOnJS(setDetectedFaces)([]);
    }
  }, [handleDetectedFaces, faceDetector, resize]);

  if (!hasPermission) {
    return (
      <View style={styles.permissionContainer}>
        <Text style={styles.permissionText}>Camera permission is required</Text>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Text style={styles.backButtonText}>Go Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  if (!device) {
    return (
      <View style={styles.permissionContainer}>
        <Text style={styles.permissionText}>No camera device found</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Camera
        ref={cameraRef}
        style={StyleSheet.absoluteFill}
        device={device}
        isActive={true}
        frameProcessor={frameProcessor}
        pixelFormat="yuv"
        onLayout={(e) => setCameraLayout(e.nativeEvent.layout)}
      />

      <FaceOverlay
        faces={detectedFaces}
        cameraLayout={cameraLayout}
      />

      <Animated.View style={styles.topHud} entering={FadeIn}>
        <GlassCard style={styles.timerCard}>
          <Text style={styles.timerText}>{formatTimer(elapsedSeconds)}</Text>
        </GlassCard>
      </Animated.View>

      <Animated.View style={styles.bottomHud} entering={FadeIn}>
        <CounterDisplay count={count} />

        <TouchableOpacity
          onPress={stopSession}
          style={styles.stopButton}
          activeOpacity={0.8}
        >
          <View style={styles.stopButtonInner} />
        </TouchableOpacity>
      </Animated.View>
    </View>
  );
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

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000',
  },
  topHud: {
    position: 'absolute',
    top: 50,
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  timerCard: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
  },
  timerText: {
    ...typography.subtitle,
    color: colors.text.primary,
    fontVariant: ['tabular-nums'],
  },
  bottomHud: {
    position: 'absolute',
    bottom: 40,
    left: 0,
    right: 0,
    alignItems: 'center',
    paddingBottom: spacing.lg,
  },
  stopButton: {
    width: 72,
    height: 72,
    borderRadius: 36,
    borderWidth: 4,
    borderColor: colors.text.primary,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: spacing.lg,
  },
  stopButtonInner: {
    width: 28,
    height: 28,
    borderRadius: 4,
    backgroundColor: colors.accent.danger,
  },
  permissionContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: colors.background.primary,
    padding: spacing.xl,
  },
  permissionText: {
    ...typography.body,
    color: colors.text.secondary,
    textAlign: 'center',
    marginBottom: spacing.lg,
  },
  backButton: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.md,
    backgroundColor: colors.glass.background,
    borderWidth: 1,
    borderColor: colors.glass.border,
  },
  backButtonText: {
    ...typography.body,
    color: colors.text.primary,
  },
});
