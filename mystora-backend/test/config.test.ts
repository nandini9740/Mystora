import assert from 'node:assert/strict';
import test from 'node:test';
import {resolveAiApiKey} from '../src/config.js';

test('Groq API key takes precedence over the legacy AI key', () => {
  assert.equal(
    resolveAiApiKey({
      GROQ_API_KEY: 'groq-test-key',
      AI_API_KEY: 'legacy-test-key',
    }),
    'groq-test-key',
  );
});

test('legacy AI API key remains supported when no Groq key is set', () => {
  assert.equal(
    resolveAiApiKey({GROQ_API_KEY: ' ', AI_API_KEY: 'legacy-test-key'}),
    'legacy-test-key',
  );
});
