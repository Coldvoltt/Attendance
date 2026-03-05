import React from 'react';
import { StyleSheet, View, type LayoutRectangle } from 'react-native';
import type { DetectedFace, FaceDisplayInfo, FaceTrackState } from '../types';
import { colors } from '../theme';

interface Props {
  faces: DetectedFace[];
  faceStates?: FaceDisplayInfo[];
  cameraLayout: LayoutRectangle;
  frameDims: { width: number; height: number };
  mirrored?: boolean;
}

function getBoxColor(state?: FaceTrackState): string {
  switch (state) {
    case 'analyzing':  return colors.overlay.faceAnalyzing;
    case 'counted':    return colors.overlay.faceCounted;
    case 'recognized': return colors.overlay.faceRecognized;
    default:           return colors.overlay.faceAnalyzing;
  }
}

function getBoxFill(state?: FaceTrackState): string {
  switch (state) {
    case 'analyzing':  return 'rgba(252, 188, 92, 0.08)';
    case 'counted':    return 'rgba(76, 239, 160, 0.10)';
    case 'recognized': return 'rgba(252, 92, 92, 0.08)';
    default:           return 'rgba(252, 188, 92, 0.08)';
  }
}

export function FaceOverlay({ faces, faceStates, cameraLayout, frameDims, mirrored = false }: Props) {
  if (!cameraLayout.width || !cameraLayout.height || !frameDims.width || !frameDims.height) return null;

  // Handle landscape frame → portrait screen mismatch
  // On Android, camera frame is often landscape (w>h) but screen is portrait (h>w)
  let effectiveFrameW = frameDims.width;
  let effectiveFrameH = frameDims.height;
  if (frameDims.width > frameDims.height && cameraLayout.height > cameraLayout.width) {
    effectiveFrameW = frameDims.height;
    effectiveFrameH = frameDims.width;
  }

  // "Cover" scaling: scale to fill, with offset for cropped edges
  const frameAspect = effectiveFrameW / effectiveFrameH;
  const layoutAspect = cameraLayout.width / cameraLayout.height;

  let scale: number;
  let offsetX = 0;
  let offsetY = 0;

  if (frameAspect > layoutAspect) {
    // Frame wider than layout — scale by height, crop sides
    scale = cameraLayout.height / effectiveFrameH;
    offsetX = (cameraLayout.width - effectiveFrameW * scale) / 2;
  } else {
    // Frame taller than layout — scale by width, crop top/bottom
    scale = cameraLayout.width / effectiveFrameW;
    offsetY = (cameraLayout.height - effectiveFrameH * scale) / 2;
  }

  return (
    <View style={styles.overlay} pointerEvents="none">
      {faces.map((face, index) => {
        const x = face.bounds.x * scale + offsetX;
        const y = face.bounds.y * scale + offsetY;
        const width = face.bounds.width * scale;
        const height = face.bounds.height * scale;

        const state = faceStates?.[index]?.state;
        const boxColor = getBoxColor(state);
        const fillColor = getBoxFill(state);

        const left = mirrored ? cameraLayout.width - x - width : x;

        return (
          <View
            key={index}
            style={[
              styles.faceBox,
              {
                left,
                top: y,
                width,
                height,
                borderColor: boxColor,
                backgroundColor: fillColor,
              },
            ]}
          >
            <View style={[styles.cornerTL, { borderColor: boxColor }]} />
            <View style={[styles.cornerTR, { borderColor: boxColor }]} />
            <View style={[styles.cornerBL, { borderColor: boxColor }]} />
            <View style={[styles.cornerBR, { borderColor: boxColor }]} />
          </View>
        );
      })}
    </View>
  );
}

const cornerSize = 20;
const cornerWidth = 4;

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 999,
    elevation: 10,
  },
  faceBox: {
    position: 'absolute',
    borderWidth: 2,
    borderStyle: 'solid',
    borderRadius: 4,
  },
  cornerTL: {
    position: 'absolute',
    top: -2,
    left: -2,
    width: cornerSize,
    height: cornerSize,
    borderTopWidth: cornerWidth,
    borderLeftWidth: cornerWidth,
    borderRadius: 2,
  },
  cornerTR: {
    position: 'absolute',
    top: -2,
    right: -2,
    width: cornerSize,
    height: cornerSize,
    borderTopWidth: cornerWidth,
    borderRightWidth: cornerWidth,
    borderRadius: 2,
  },
  cornerBL: {
    position: 'absolute',
    bottom: -2,
    left: -2,
    width: cornerSize,
    height: cornerSize,
    borderBottomWidth: cornerWidth,
    borderLeftWidth: cornerWidth,
    borderRadius: 2,
  },
  cornerBR: {
    position: 'absolute',
    bottom: -2,
    right: -2,
    width: cornerSize,
    height: cornerSize,
    borderBottomWidth: cornerWidth,
    borderRightWidth: cornerWidth,
    borderRadius: 2,
  },
});
