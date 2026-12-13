import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildVerificationPrompt,
  normalizeVerificationResult,
} from '../src/verificationLogic.js';

test('low confidence results are normalized to unclear', () => {
  const result = normalizeVerificationResult(
    {
      completed: true,
      confidence: 0.4,
      status: 'completed',
      explanation: 'The evidence may fit.',
    },
    0.8,
  );

  assert.equal(result.status, 'unclear');
  assert.equal(result.completed, null);
});

test('video prompt accurately describes sampled frames, not a full-video review', () => {
  const prompt = buildVerificationPrompt({
    dareDescription: 'Write a funny two-line advertisement for a talking potato!',
    claimedCompletion: 'Complete',
    responseText: 'A tiny ad response.',
    submissionType: 'video',
    frameCount: 3,
  });

  assert.match(prompt, /3 selected still frames/);
  assert.match(prompt, /not seen the full video/);
  assert.match(prompt, /Do not claim to identify the person/);
});

test('malformed provider results are rejected', () => {
  assert.throws(() =>
    normalizeVerificationResult(
      {
        completed: true,
        confidence: 2,
        status: 'completed',
        explanation: 'Invalid confidence.',
      },
      0.8,
    ),
  );
});
