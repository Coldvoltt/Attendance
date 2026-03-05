import React, { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Camera, useFrameProcessor } from 'react-native-vision-camera';
import Animated, { FadeIn } from 'react-native-reanimated';
import { useRunOnJS } from 'react-native-worklets-core';
import { useFaceDetector } from 'react-native-vision-camera-face-detector';

import { useCamera } from '../hooks/useCamera';
import { CounterDisplay } from '../components/CounterDisplay';
import { FaceOverlay } from '../components/FaceOverlay';
import { GlassCard } from '../components/GlassCard';
import type { DetectedFace, ActiveTrackedFace, FaceDisplayInfo } from '../types';
import {
  DEFAULT_PIPELINE_CONFIG,
  CONFIRMATION_FRAME_THRESHOLD,
  COUNTED_DISPLAY_DURATION_MS,
  FACE_STALE_TIMEOUT_MS,
  POSITION_MATCH_THRESHOLD_RATIO,
} from '../types';
import { uuid } from '../utils/math';
import { filterQualityFaces, computeFaceQualityScore } from '../services/FaceDetectionService';
import * as SessionService from '../services/SessionService';
import { colors, spacing, typography, borderRadius } from '../theme';

function formatTimer(seconds: number): string {
  const m = Math.floor(seconds / 60).toString().padStart(2, '0');
  const s = Math.floor(seconds % 60).toString().padStart(2, '0');
  return `${m}:${s}`;
}

export default function CameraScreen() {
  const router = useRouter();
  const { sessionId: resumeSessionId } = useLocalSearchParams<{ sessionId?: string }>();
  const { hasPermission, device } = useCamera();
  const cameraRef = useRef<Camera>(null);
  const faceDetector = useFaceDetector({
    performanceMode: 'accurate',
    classificationMode: 'all',
    landmarkMode: 'all',
    trackingEnabled: true,
    minFaceSize: 0.25,
  });

  const [count, setCount] = useState(0);
  const [detectedFaces, setDetectedFaces] = useState<DetectedFace[]>([]);
  const [faceDisplayInfos, setFaceDisplayInfos] = useState<FaceDisplayInfo[]>([]);
  const [frameDims, setFrameDims] = useState({ width: 0, height: 0 });
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [cameraLayout, setCameraLayout] = useState({ x: 0, y: 0, width: 0, height: 0 });

  const activeFacesRef = useRef<ActiveTrackedFace[]>([]);
  // Permanent memory of all tracking IDs ever counted — prevents recounting
  const countedTrackingIdsRef = useRef<Set<number>>(new Set());
  const sessionIdRef = useRef<string | null>(null);
  const sessionStartRef = useRef<number>(0);
  const countRef = useRef(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const prevDurationRef = useRef(0);

  // Start or resume session on mount
  useEffect(() => {
    const now = Date.now();
    sessionStartRef.current = now;

    if (resumeSessionId) {
      // Resume existing session — load previous count and duration
      sessionIdRef.current = resumeSessionId;
      SessionService.getSession(resumeSessionId).then((session) => {
        if (session) {
          countRef.current = session.uniqueCount;
          prevDurationRef.current = session.durationSeconds;
          setCount(session.uniqueCount);
        }
      }).catch(console.error);
    } else {
      // New session
      const id = uuid();
      sessionIdRef.current = id;
      countRef.current = 0;

      SessionService.createSession({
        id,
        date: new Date(now).toISOString(),
        uniqueCount: 0,
        durationSeconds: 0,
        createdAt: now,
      }).catch(console.error);
    }

    timerRef.current = setInterval(() => {
      setElapsedSeconds(prevDurationRef.current + (Date.now() - now) / 1000);
    }, 1000);

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [resumeSessionId]);

  const stopSession = useCallback(async () => {
    if (timerRef.current) clearInterval(timerRef.current);

    const duration = prevDurationRef.current + (Date.now() - sessionStartRef.current) / 1000;
    const sid = sessionIdRef.current;

    if (sid) {
      await SessionService.finalizeSession(sid, countRef.current, duration);
      router.replace(`/session/${sid}`);
    } else {
      router.back();
    }
  }, [router]);

  // Bridge from worklet to JS — receives face data as JSON string
  const handleFaceData = useRunOnJS(
    (faceJson: string, frameWidth: number, frameHeight: number) => {
      const parsed = JSON.parse(faceJson) as Array<{
        x: number; y: number; w: number; h: number;
        roll: number; yaw: number; pitch: number;
        tid: number; smile: number; leye: number; reye: number;
        lm: number;
      }>;

      const faces: DetectedFace[] = parsed.map((f) => ({
        bounds: { x: f.x, y: f.y, width: f.w, height: f.h },
        rollAngle: f.roll,
        yawAngle: f.yaw,
        pitchAngle: f.pitch,
        trackingId: f.tid >= 0 ? f.tid : undefined,
        smilingProbability: f.smile >= 0 ? f.smile : undefined,
        leftEyeOpenProbability: f.leye >= 0 ? f.leye : undefined,
        rightEyeOpenProbability: f.reye >= 0 ? f.reye : undefined,
        hasLandmarks: f.lm === 1,
      }));

      const now = Date.now();

      // 1. Remove only ANALYZING faces that went stale
      //    Counted/recognized faces persist for the ENTIRE session
      activeFacesRef.current = activeFacesRef.current.filter(
        (f) => f.state !== 'analyzing' || now - f.lastSeen < FACE_STALE_TIMEOUT_MS
      );

      // 2. Transition counted → recognized after green display duration
      for (const active of activeFacesRef.current) {
        if (active.state === 'counted' && now - active.stateChangedAt > COUNTED_DISPLAY_DURATION_MS) {
          active.state = 'recognized';
          active.stateChangedAt = now;
        }
      }

      // 3. Two match thresholds:
      //    - Tight for matching analyzing faces (20% diagonal)
      //    - Very generous for counted/recognized faces (60% diagonal)
      //      because ML Kit tracking IDs reset often and we must not recount
      const frameDiag = Math.sqrt(frameWidth * frameWidth + frameHeight * frameHeight);
      const analyzingThreshold = frameDiag * POSITION_MATCH_THRESHOLD_RATIO;
      const countedThreshold = frameDiag * 0.60;

      // 4. Process each detected face
      const displayInfos: FaceDisplayInfo[] = [];

      for (const face of faces) {
        const cx = face.bounds.x + face.bounds.width / 2;
        const cy = face.bounds.y + face.bounds.height / 2;
        const size = Math.max(face.bounds.width, face.bounds.height);

        // Quality gate
        const passesQuality = filterQualityFaces([face], DEFAULT_PIPELINE_CONFIG).length > 0;

        // Quick check: if this tracking ID was already counted
        if (face.trackingId !== undefined && countedTrackingIdsRef.current.has(face.trackingId)) {
          const existing = activeFacesRef.current.find(
            (a) => a.mlKitTrackingId === face.trackingId
          );
          if (existing) {
            existing.cx = existing.cx * 0.6 + cx * 0.4;
            existing.cy = existing.cy * 0.6 + cy * 0.4;
            existing.lastSeen = now;
          }
          displayInfos.push({ state: 'recognized' });
          continue;
        }

        // Try to match to existing tracked face
        let matched: ActiveTrackedFace | null = null;

        // First: match by ML Kit tracking ID
        if (face.trackingId !== undefined) {
          matched = activeFacesRef.current.find(
            (a) => a.mlKitTrackingId === face.trackingId
          ) ?? null;
        }

        // Second: position match — try counted/recognized faces first with generous threshold
        if (!matched) {
          let bestDist = Infinity;
          // Priority pass: match against counted/recognized faces (generous threshold)
          for (const active of activeFacesRef.current) {
            if (active.state === 'analyzing') continue;
            const dist = Math.sqrt((cx - active.cx) ** 2 + (cy - active.cy) ** 2);
            if (dist < bestDist && dist < countedThreshold) {
              bestDist = dist;
              matched = active;
            }
          }
          // If no counted match, try analyzing faces (tighter threshold)
          if (!matched) {
            bestDist = Infinity;
            for (const active of activeFacesRef.current) {
              if (active.state !== 'analyzing') continue;
              const dist = Math.sqrt((cx - active.cx) ** 2 + (cy - active.cy) ** 2);
              if (dist < bestDist && dist < analyzingThreshold) {
                bestDist = dist;
                matched = active;
              }
            }
          }
        }

        if (matched) {
          // Update existing track
          matched.cx = matched.cx * 0.6 + cx * 0.4;
          matched.cy = matched.cy * 0.6 + cy * 0.4;
          matched.size = size;
          matched.lastSeen = now;
          // Adopt the new tracking ID so future frames match by ID
          if (face.trackingId !== undefined) {
            // Also remember the new ID if this face was already counted
            if (matched.state === 'counted' || matched.state === 'recognized') {
              countedTrackingIdsRef.current.add(face.trackingId);
            }
            matched.mlKitTrackingId = face.trackingId;
          }

          if (passesQuality && matched.state === 'analyzing') {
            matched.frameCount += 1;

            if (matched.frameCount >= CONFIRMATION_FRAME_THRESHOLD) {
              matched.state = 'counted';
              matched.stateChangedAt = now;
              countRef.current += 1;
              setCount(countRef.current);

              if (matched.mlKitTrackingId !== undefined) {
                countedTrackingIdsRef.current.add(matched.mlKitTrackingId);
              }
            }
          }

          displayInfos.push({ state: matched.state });
        } else {
          // Truly new face — start analyzing
          const newTrack: ActiveTrackedFace = {
            id: uuid(),
            mlKitTrackingId: face.trackingId,
            cx,
            cy,
            size,
            firstSeen: now,
            lastSeen: now,
            frameCount: passesQuality ? 1 : 0,
            state: 'analyzing',
            stateChangedAt: now,
          };
          activeFacesRef.current.push(newTrack);
          displayInfos.push({ state: 'analyzing' });
        }
      }

      setDetectedFaces(faces);
      setFaceDisplayInfos(displayInfos);
      setFrameDims({ width: frameWidth, height: frameHeight });
    },
    [setDetectedFaces, setFaceDisplayInfos, setFrameDims, setCount]
  );

  const clearFaces = useRunOnJS(() => {
    setDetectedFaces([]);
    setFaceDisplayInfos([]);
  }, [setDetectedFaces, setFaceDisplayInfos]);

  const frameProcessor = useFrameProcessor((frame) => {
    'worklet';
    const faces = faceDetector.detectFaces(frame);

    if (faces && faces.length > 0) {
      // Extract only primitive data as JSON string — worklet serialization
      // can't handle complex Face objects or typed arrays
      var json = '[';
      for (var i = 0; i < faces.length; i++) {
        var f = faces[i];
        if (i > 0) json += ',';
        // Check if landmarks exist (eyes + nose = real face, not an object)
        var hasLm = (f.landmarks && f.landmarks.LEFT_EYE && f.landmarks.RIGHT_EYE && f.landmarks.NOSE_BASE) ? 1 : 0;
        json += '{"x":' + f.bounds.x
          + ',"y":' + f.bounds.y
          + ',"w":' + f.bounds.width
          + ',"h":' + f.bounds.height
          + ',"roll":' + (f.rollAngle ?? 0)
          + ',"yaw":' + (f.yawAngle ?? 0)
          + ',"pitch":' + (f.pitchAngle ?? 0)
          + ',"tid":' + (f.trackingId ?? -1)
          + ',"smile":' + (f.smilingProbability ?? -1)
          + ',"leye":' + (f.leftEyeOpenProbability ?? -1)
          + ',"reye":' + (f.rightEyeOpenProbability ?? -1)
          + ',"lm":' + hasLm + '}';
      }
      json += ']';
      handleFaceData(json, frame.width, frame.height);
    } else {
      clearFaces();
    }
  }, [handleFaceData, clearFaces, faceDetector]);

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
        faceStates={faceDisplayInfos}
        cameraLayout={cameraLayout}
        frameDims={frameDims}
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
