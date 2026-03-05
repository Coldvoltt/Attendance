export interface BoundingBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface DetectedFace {
  bounds: BoundingBox;
  rollAngle: number;
  yawAngle: number;
  pitchAngle: number;
  trackingId?: number;
  smilingProbability?: number;
  leftEyeOpenProbability?: number;
  rightEyeOpenProbability?: number;
  hasLandmarks?: boolean;
}

export interface HSLColor {
  h: number; // 0-360
  s: number; // 0-1
  l: number; // 0-1
}

export interface TrackedFace {
  id: string;
  embedding: Float32Array;
  garmentColor: HSLColor;
  detectedAt: number;
  thumbnailUri?: string;
}

export interface FaceMatch {
  matched: boolean;
  faceId?: string;
  similarity: number;
  colorDistance: number;
}

export interface Session {
  id: string;
  date: string;
  uniqueCount: number;
  durationSeconds: number;
  createdAt: number;
}

export interface SessionFace {
  id: string;
  sessionId: string;
  embeddingBlob: ArrayBuffer;
  garmentColor: string; // JSON-serialized HSLColor
  thumbnailUri?: string;
  detectedAt: number;
}

export interface FrameProcessorResult {
  faces: DetectedFace[];
  timestamp: number;
}

export interface PipelineConfig {
  similarityThreshold: number;   // cosine similarity threshold (0-1)
  colorDistanceThreshold: number; // HSL distance threshold
  minFaceSize: number;           // minimum face size in pixels
  maxYawAngle: number;           // max yaw for quality filter
  maxRollAngle: number;          // max roll for quality filter
}

export const DEFAULT_PIPELINE_CONFIG: PipelineConfig = {
  similarityThreshold: 0.55,
  colorDistanceThreshold: 0.5,
  minFaceSize: 60,
  maxYawAngle: 35,
  maxRollAngle: 30,
};

export const EMBEDDING_DIM = 512;
export const MODEL_INPUT_SIZE = 112;

// Face tracking state machine
export type FaceTrackState = 'analyzing' | 'counted' | 'recognized';

export interface ActiveTrackedFace {
  id: string;
  mlKitTrackingId?: number;
  cx: number;
  cy: number;
  size: number;
  firstSeen: number;
  lastSeen: number;
  frameCount: number;
  state: FaceTrackState;
  stateChangedAt: number;
}

export interface FaceDisplayInfo {
  state: FaceTrackState;
}

// Position-based tracking constants
export const CONFIRMATION_FRAME_THRESHOLD = 8;
export const COUNTED_DISPLAY_DURATION_MS = 2000;
export const FACE_STALE_TIMEOUT_MS = 3000;
export const POSITION_MATCH_THRESHOLD_RATIO = 0.20;
