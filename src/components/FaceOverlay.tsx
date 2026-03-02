import React from 'react';
import { StyleSheet, View, type LayoutRectangle } from 'react-native';
import type { DetectedFace } from '../types';
import { colors } from '../theme';

interface Props {
  faces: DetectedFace[];
  isNewFace?: boolean[];
  cameraLayout: LayoutRectangle;
  mirrored?: boolean;
}

export function FaceOverlay({ faces, isNewFace, cameraLayout, mirrored = false }: Props) {
  if (!cameraLayout.width || !cameraLayout.height) return null;

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {faces.map((face, index) => {
        const { x, y, width, height } = face.bounds;
        const isNew = isNewFace?.[index] ?? false;
        const boxColor = isNew ? colors.overlay.faceBoxNew : colors.overlay.faceBox;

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

const cornerSize = 16;
const cornerWidth = 3;

const styles = StyleSheet.create({
  faceBox: {
    position: 'absolute',
    borderWidth: 1,
    borderStyle: 'dashed',
    borderRadius: 4,
  },
  cornerTL: {
    position: 'absolute',
    top: -1,
    left: -1,
    width: cornerSize,
    height: cornerSize,
    borderTopWidth: cornerWidth,
    borderLeftWidth: cornerWidth,
    borderRadius: 2,
  },
  cornerTR: {
    position: 'absolute',
    top: -1,
    right: -1,
    width: cornerSize,
    height: cornerSize,
    borderTopWidth: cornerWidth,
    borderRightWidth: cornerWidth,
    borderRadius: 2,
  },
  cornerBL: {
    position: 'absolute',
    bottom: -1,
    left: -1,
    width: cornerSize,
    height: cornerSize,
    borderBottomWidth: cornerWidth,
    borderLeftWidth: cornerWidth,
    borderRadius: 2,
  },
  cornerBR: {
    position: 'absolute',
    bottom: -1,
    right: -1,
    width: cornerSize,
    height: cornerSize,
    borderBottomWidth: cornerWidth,
    borderRightWidth: cornerWidth,
    borderRadius: 2,
  },
});
