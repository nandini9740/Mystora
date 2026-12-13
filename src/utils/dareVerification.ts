import type {Asset} from 'react-native-image-picker';
import {
  DARE_MAX_PHOTO_BYTES,
  DARE_MAX_VIDEO_BYTES,
  DARE_MAX_VIDEO_SECONDS,
} from '../config/dareVerification';

export type DareEvidenceType = 'photo' | 'video';

export type DareEvidence = {
  uri: string;
  type: DareEvidenceType;
  mimeType: string;
  fileName: string;
  fileSize: number;
  durationSeconds?: number;
};

export type DareVerificationResult = {
  completed: boolean | null;
  confidence: number;
  status: 'completed' | 'not_completed' | 'unclear';
  explanation: string;
  retry_suggestion?: string;
};

export type DareVerificationResponse = {
  result: DareVerificationResult;
  claimedCompletion: 'Complete' | 'Partial';
  attemptCount: number;
  maxAttempts: number;
  retryAllowed: boolean;
  alreadyVerified: boolean;
};

const dareIdsByDescription: Record<string, string> = {
  'Write a funny two-line advertisement for a talking potato!':
    'talking-potato-ad',
  'Imagine your shoes can talk. What would they complain about?':
    'talking-shoes',
  'Create a funny slogan for a lazy superhero.': 'lazy-superhero-slogan',
  'Write a two-line conversation between a cat and a robot.': 'cat-and-robot',
  'Describe how you would sell invisible sunglasses.': 'invisible-sunglasses',
  'Invent a funny name for a flying elephant.': 'flying-elephant',
  'Write a short advertisement for a magical banana.': 'magical-banana-ad',
  'Imagine your school bag is alive. What would it say?': 'living-school-bag',
};

export function getDareId(description: string) {
  return dareIdsByDescription[description] ?? null;
}

export function validateDareEvidence(
  asset: Asset | null | undefined,
  type: DareEvidenceType,
): {evidence?: DareEvidence; error?: string} {
  if (!asset?.uri) {
    return {error: 'Mystora could not access that file. Please choose another.'};
  }

  const fileSize = asset.fileSize;
  const maxBytes =
    type === 'photo' ? DARE_MAX_PHOTO_BYTES : DARE_MAX_VIDEO_BYTES;
  if (
    typeof fileSize !== 'number' ||
    !Number.isFinite(fileSize) ||
    fileSize <= 0
  ) {
    return {error: 'The file size could not be checked. Please choose another file.'};
  }
  if (fileSize > maxBytes) {
    return {
      error:
        type === 'photo'
          ? 'Photos must be 8 MB or smaller.'
          : 'Videos must be 15 MB or smaller.',
    };
  }

  const mimeType = getMimeType(asset);
  const allowedTypes =
    type === 'photo'
      ? ['image/jpeg', 'image/png', 'image/webp']
      : ['video/mp4', 'video/quicktime'];
  if (!mimeType || !allowedTypes.includes(mimeType)) {
    return {
      error:
        type === 'photo'
          ? 'Choose a JPEG, PNG, or WebP photo.'
          : 'Choose an MP4 or MOV video.',
    };
  }

  const durationSeconds =
    typeof asset.duration === 'number' ? asset.duration : undefined;
  if (
    type === 'video' &&
    (durationSeconds === undefined ||
      !Number.isFinite(durationSeconds) ||
      durationSeconds <= 0 ||
      durationSeconds > DARE_MAX_VIDEO_SECONDS)
  ) {
    return {error: 'Videos must be between 1 and 30 seconds long.'};
  }

  return {
    evidence: {
      uri: asset.uri,
      type,
      mimeType,
      fileName: getFileName(asset, mimeType),
      fileSize,
      ...(durationSeconds === undefined ? {} : {durationSeconds}),
    },
  };
}

export function createDareSubmissionId() {
  return `${Date.now().toString(36)}_${Math.random().toString(36).slice(2)}_${Math.random()
    .toString(36)
    .slice(2)}`;
}

export function parseDareVerificationResponse(
  value: unknown,
): DareVerificationResponse | null {
  if (!isRecord(value) || !isRecord(value.result)) {
    return null;
  }

  const result = value.result;
  if (
    !(result.completed === true ||
      result.completed === false ||
      result.completed === null) ||
    typeof result.confidence !== 'number' ||
    !Number.isFinite(result.confidence) ||
    result.confidence < 0 ||
    result.confidence > 1 ||
    !isVerificationStatus(result.status) ||
    typeof result.explanation !== 'string'
  ) {
    return null;
  }

  const attemptCount = value.attemptCount;
  const maxAttempts = value.maxAttempts;
  const claimedCompletion = value.claimedCompletion;
  if (
    (claimedCompletion !== 'Complete' && claimedCompletion !== 'Partial') ||
    typeof attemptCount !== 'number' ||
    !Number.isSafeInteger(attemptCount) ||
    attemptCount < 0 ||
    typeof maxAttempts !== 'number' ||
    !Number.isSafeInteger(maxAttempts) ||
    maxAttempts < 1 ||
    typeof value.retryAllowed !== 'boolean' ||
    typeof value.alreadyVerified !== 'boolean'
  ) {
    return null;
  }

  return {
    result: {
      completed: result.completed,
      confidence: result.confidence,
      status: result.status,
      explanation: result.explanation,
      ...(typeof result.retry_suggestion === 'string'
        ? {retry_suggestion: result.retry_suggestion}
        : {}),
    },
    claimedCompletion,
    attemptCount,
    maxAttempts,
    retryAllowed: value.retryAllowed,
    alreadyVerified: value.alreadyVerified,
  };
}

function getMimeType(asset: Asset) {
  if (asset.type) {
    return asset.type.toLowerCase();
  }
  const extension = asset.fileName?.split('.').pop()?.toLowerCase();
  switch (extension) {
    case 'jpg':
    case 'jpeg':
      return 'image/jpeg';
    case 'png':
      return 'image/png';
    case 'webp':
      return 'image/webp';
    case 'mp4':
      return 'video/mp4';
    case 'mov':
      return 'video/quicktime';
    default:
      return null;
  }
}

function getFileName(asset: Asset, mimeType: string) {
  if (asset.fileName?.trim()) {
    return asset.fileName.trim().replace(/[^\w.-]/g, '_').slice(0, 100);
  }
  const extension = mimeType.split('/')[1] === 'quicktime'
    ? 'mov'
    : mimeType.split('/')[1];
  return `dare-evidence.${extension}`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isVerificationStatus(
  value: unknown,
): value is DareVerificationResult['status'] {
  return (
    value === 'completed' || value === 'not_completed' || value === 'unclear'
  );
}
