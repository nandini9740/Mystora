import assert from 'node:assert/strict';
import test from 'node:test';
import {createVisionAnalyzer} from '../src/provider.js';

const settings = {
  enabled: true,
  url: 'https://provider.example/v1/chat/completions',
  model: 'vision-test-model',
  apiKey: 'test-key',
  confidenceThreshold: 0.8,
  timeoutMs: 1000,
};

test('provider remains unavailable without explicit enablement', async () => {
  const analyzer = createVisionAnalyzer({...settings, enabled: false});
  assert.equal(analyzer.available, false);
  await assert.rejects(() =>
    analyzer.analyze({
      dareDescription: 'A safe dare.',
      claimedCompletion: 'Complete',
      responseText: 'A response.',
      submissionType: 'photo',
      evidenceDataUrls: ['data:image/jpeg;base64,ZmFrZQ=='],
    }),
  );
});

test('provider accepts structured results and applies the threshold', async () => {
  const analyzer = createVisionAnalyzer(
    settings,
    async () =>
      new Response(
        JSON.stringify({
          choices: [
            {
              message: {
                content: JSON.stringify({
                  completed: true,
                  confidence: 0.92,
                  status: 'completed',
                  explanation: 'The visible evidence appears consistent.',
                }),
              },
            },
          ],
        }),
        {status: 200},
      ),
  );

  const result = await analyzer.analyze({
    dareDescription: 'A safe dare.',
    claimedCompletion: 'Complete',
    responseText: 'A response.',
    submissionType: 'photo',
    evidenceDataUrls: ['data:image/jpeg;base64,ZmFrZQ=='],
  });

  assert.equal(result.status, 'completed');
  assert.equal(result.completed, true);
});

test('provider errors are surfaced instead of fabricated successes', async () => {
  const analyzer = createVisionAnalyzer(
    settings,
    async () => new Response('unavailable', {status: 503}),
  );
  await assert.rejects(
    () =>
      analyzer.analyze({
        dareDescription: 'A safe dare.',
        claimedCompletion: 'Complete',
        responseText: 'A response.',
        submissionType: 'photo',
        evidenceDataUrls: ['data:image/jpeg;base64,ZmFrZQ=='],
      }),
    /provider returned an error/,
  );
});
