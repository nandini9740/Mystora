import {verificationResultSchema} from './verificationTypes.js';
import type {
  ClaimedCompletion,
  VerificationResult,
} from './verificationTypes.js';

export function normalizeVerificationResult(
  value: unknown,
  confidenceThreshold: number,
): VerificationResult {
  const parsed = verificationResultSchema.parse(value);
  const explanation = parsed.explanation.replace(/[\u0000-\u001f]/g, ' ').trim();
  const retrySuggestion = parsed.retry_suggestion
    ?.replace(/[\u0000-\u001f]/g, ' ')
    .trim();

  if (parsed.confidence < confidenceThreshold || parsed.completed === null) {
    return {
      completed: null,
      confidence: parsed.confidence,
      status: 'unclear',
      explanation,
      ...(retrySuggestion ? {retry_suggestion: retrySuggestion} : {}),
    };
  }

  return {
    completed: parsed.completed,
    confidence: parsed.confidence,
    status: parsed.completed ? 'completed' : 'not_completed',
    explanation,
    ...(retrySuggestion ? {retry_suggestion: retrySuggestion} : {}),
  };
}

export function buildVerificationPrompt(input: {
  dareDescription: string;
  claimedCompletion: ClaimedCompletion;
  responseText: string;
  submissionType: 'photo' | 'video';
  frameCount: number;
}) {
  const evidenceNote =
    input.submissionType === 'video'
      ? `This video is represented by ${input.frameCount} selected still frames. You have not seen the full video or heard its audio.`
      : 'You are viewing one still photo.';

  return [
    'Assess only whether the visible evidence appears to support this safe creative dare and the user’s claimed completion level.',
    `Dare: ${input.dareDescription}`,
    `Claimed level: ${input.claimedCompletion}`,
    `User response: ${input.responseText}`,
    evidenceNote,
    'Do not claim to identify the person, prove who performed an action, or infer facts that are not visible.',
    'Use unclear and a confidence below the configured threshold when evidence is ambiguous, incomplete, or does not show enough context.',
    'Return only a JSON object with completed (boolean or null), confidence (0 to 1), status (completed, not_completed, or unclear), explanation (brief and friendly), and optional retry_suggestion.',
  ].join('\n');
}
