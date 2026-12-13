const readBoundedNumber = (
  name: string,
  fallback: number,
  minimum: number,
  maximum: number,
) => {
  const raw = process.env[name];
  if (raw === undefined || raw.trim() === '') {
    return fallback;
  }

  const value = Number(raw);
  if (!Number.isSafeInteger(value) || value < minimum || value > maximum) {
    throw new Error(`${name} must be an integer between ${minimum} and ${maximum}.`);
  }
  return value;
};

const confidenceThreshold = Number(
  process.env.VERIFICATION_CONFIDENCE_THRESHOLD ?? '0.8',
);
if (
  !Number.isFinite(confidenceThreshold) ||
  confidenceThreshold < 0 ||
  confidenceThreshold > 1
) {
  throw new Error('VERIFICATION_CONFIDENCE_THRESHOLD must be between 0 and 1.');
}

const groqChatCompletionsUrl =
  'https://api.groq.com/openai/v1/chat/completions';
const groqVisionModel = 'qwen/qwen3.8-27b';

export function resolveAiApiKey(environment: NodeJS.ProcessEnv = process.env) {
  return (
    environment.GROQ_API_KEY?.trim() ||
    environment.AI_API_KEY?.trim() ||
    ''
  );
}

export const config = {
  port: readBoundedNumber('PORT', 4000, 1, 65535),
  firebaseProjectId: process.env.FIREBASE_PROJECT_ID ?? '',
  aiEnabled: process.env.AI_ENABLED === 'true',
  aiChatCompletionsUrl:
    process.env.AI_CHAT_COMPLETIONS_URL?.trim() || groqChatCompletionsUrl,
  aiModel: process.env.AI_MODEL?.trim() || groqVisionModel,
  aiApiKey: resolveAiApiKey(),
  confidenceThreshold,
  maxPhotoBytes: readBoundedNumber(
    'MAX_PHOTO_BYTES',
    8 * 1024 * 1024,
    1024,
    20 * 1024 * 1024,
  ),
  maxVideoBytes: readBoundedNumber(
    'MAX_VIDEO_BYTES',
    15 * 1024 * 1024,
    1024,
    20 * 1024 * 1024,
  ),
  maxVideoSeconds: readBoundedNumber('MAX_VIDEO_SECONDS', 30, 1, 60),
  maxVerificationAttempts: readBoundedNumber(
    'MAX_VERIFICATION_ATTEMPTS',
    3,
    1,
    10,
  ),
  ffmpegPath: process.env.FFMPEG_PATH ?? 'ffmpeg',
  ffprobePath: process.env.FFPROBE_PATH ?? 'ffprobe',
};
