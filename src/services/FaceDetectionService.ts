import type { BoundingBox, DetectedFace, PipelineConfig } from '../types';

export function filterQualityFaces(
  faces: DetectedFace[],
  config: PipelineConfig
): DetectedFace[] {
  return faces.filter((face) => {
    // Filter by minimum face size
    if (face.bounds.width < config.minFaceSize || face.bounds.height < config.minFaceSize) {
      return false;
    }

    // Filter by head pose angles
    if (Math.abs(face.yawAngle) > config.maxYawAngle) {
      return false;
    }
    if (Math.abs(face.rollAngle) > config.maxRollAngle) {
      return false;
    }

    // Require facial landmarks (eyes + nose) — objects detected as faces
    // won't have identifiable landmark positions
    if (!face.hasLandmarks) {
      return false;
    }

    return true;
  });
}

export function computeFaceQualityScore(face: DetectedFace, config: PipelineConfig): number {
  const sizeScore = Math.min(1, Math.max(face.bounds.width, face.bounds.height) / (config.minFaceSize * 2));
  const yawScore = Math.max(0, 1 - Math.abs(face.yawAngle) / config.maxYawAngle);
  const rollScore = Math.max(0, 1 - Math.abs(face.rollAngle) / config.maxRollAngle);
  return (sizeScore + yawScore + rollScore) / 3;
}

export function computeGarmentRegion(faceBounds: BoundingBox, frameWidth: number, frameHeight: number): BoundingBox {
  // The garment region is below the face, roughly the torso area
  const garmentTop = faceBounds.y + faceBounds.height;
  const garmentHeight = faceBounds.height * 0.8;
  const garmentWidth = faceBounds.width * 1.4;
  const garmentX = faceBounds.x - (garmentWidth - faceBounds.width) / 2;

  return {
    x: Math.max(0, Math.round(garmentX)),
    y: Math.min(frameHeight, Math.round(garmentTop)),
    width: Math.min(Math.round(garmentWidth), frameWidth - Math.max(0, Math.round(garmentX))),
    height: Math.min(
      Math.round(garmentHeight),
      frameHeight - Math.min(frameHeight, Math.round(garmentTop))
    ),
  };
}

export function computeFaceCropRegion(faceBounds: BoundingBox, frameWidth: number, frameHeight: number): BoundingBox {
  // Expand face region slightly for better embedding quality
  const padding = Math.max(faceBounds.width, faceBounds.height) * 0.2;
  const x = Math.max(0, Math.round(faceBounds.x - padding));
  const y = Math.max(0, Math.round(faceBounds.y - padding));
  const right = Math.min(frameWidth, Math.round(faceBounds.x + faceBounds.width + padding));
  const bottom = Math.min(frameHeight, Math.round(faceBounds.y + faceBounds.height + padding));

  // Make it square (use the larger dimension)
  let size = Math.max(right - x, bottom - y);
  size = Math.min(size, frameWidth - x, frameHeight - y);

  return {
    x,
    y,
    width: size,
    height: size,
  };
}
