import assert from 'node:assert/strict';
import {createServer, type Server} from 'node:http';
import test from 'node:test';
import type {
  EvidenceAnalyzer,
  IdTokenVerifier,
  VerificationStore,
} from '../src/verificationTypes.js';
import {createApp} from '../src/app.js';

const pngBytes = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/l7sAAAAASUVORK5CYII=',
  'base64',
);

function createTestDependencies(options?: {
  providerAvailable?: boolean;
  unclearResult?: boolean;
}) {
  const usedUids: string[] = [];
  const auth: IdTokenVerifier = {
    verifyIdToken: async token => {
      if (token !== 'valid-token') {
        throw new Error('Invalid test token.');
      }
      return {uid: 'verified-firebase-user'};
    },
  };
  const store: VerificationStore = {
    beginAttempt: async (uid, dareId, submissionId) => {
      usedUids.push(uid);
      assert.equal(dareId, 'talking-potato-ad');
      assert.ok(submissionId);
      return {kind: 'reserved', attemptNumber: 1};
    },
    saveResult: async (uid, _dareId, _submissionId, _result, claim) => {
      usedUids.push(uid);
      assert.equal(claim, 'Complete');
      return 1;
    },
    markAttemptFailed: async () => {},
    requestManualReview: async uid => {
      usedUids.push(uid);
      return {kind: 'pending', reviewId: 'talking-potato-ad'};
    },
  };
  const analyzer: EvidenceAnalyzer = {
    available: options?.providerAvailable ?? true,
    analyze: async () =>
      options?.unclearResult
        ? {
            completed: null,
            confidence: 0.55,
            status: 'unclear',
            explanation: 'The evidence is not clear enough for verification.',
            retry_suggestion: 'Choose a brighter, closer image.',
          }
        : {
            completed: true,
            confidence: 0.9,
            status: 'completed',
            explanation: 'The submitted image appears consistent with the dare.',
          },
  };

  return {auth, store, analyzer, usedUids};
}

async function startTestServer(dependencies: {
  auth: IdTokenVerifier;
  store: VerificationStore;
  analyzer: EvidenceAnalyzer;
}) {
  const server: Server = createServer(createApp(dependencies));
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  assert.ok(address && typeof address !== 'string');
  return {
    server,
    baseUrl: `http://127.0.0.1:${address.port}`,
  };
}

async function stopTestServer(server: Server) {
  await new Promise<void>((resolve, reject) => {
    server.close(error => (error ? reject(error) : resolve()));
  });
}

function createVerifyForm(uid?: string) {
  const form = new FormData();
  form.append('dareId', 'talking-potato-ad');
  form.append(
    'description',
    'Write a funny two-line advertisement for a talking potato!',
  );
  form.append('submissionType', 'photo');
  form.append('claimedCompletion', 'Complete');
  form.append('responseText', 'A cheerful sample response.');
  form.append('submissionId', 'testsubmission_123456789');
  if (uid) {
    form.append('uid', uid);
  }
  form.append('evidence', new Blob([pngBytes], {type: 'image/png'}), 'photo.png');
  return form;
}

test('verification requires a valid Firebase token before accepting evidence', async () => {
  const dependencies = createTestDependencies();
  const {server, baseUrl} = await startTestServer(dependencies);
  try {
    const response = await fetch(`${baseUrl}/api/dare/verify`, {
      method: 'POST',
      body: createVerifyForm(),
    });
    assert.equal(response.status, 401);
    assert.equal(dependencies.usedUids.length, 0);
  } finally {
    await stopTestServer(server);
  }
});

test('verification returns unavailable rather than a fabricated result when disabled', async () => {
  const dependencies = createTestDependencies({providerAvailable: false});
  const {server, baseUrl} = await startTestServer(dependencies);
  try {
    const response = await fetch(`${baseUrl}/api/dare/verify`, {
      method: 'POST',
      headers: {Authorization: 'Bearer valid-token'},
      body: createVerifyForm(),
    });
    const body = await response.json();
    assert.equal(response.status, 503);
    assert.equal(body.error.code, 'provider_not_configured');
    assert.equal(dependencies.usedUids.length, 0);
  } finally {
    await stopTestServer(server);
  }
});

test('verification persists progress under the UID from the verified token', async () => {
  const dependencies = createTestDependencies();
  const {server, baseUrl} = await startTestServer(dependencies);
  try {
    const response = await fetch(`${baseUrl}/api/dare/verify`, {
      method: 'POST',
      headers: {Authorization: 'Bearer valid-token'},
      body: createVerifyForm(),
    });
    const body = await response.json();
    assert.equal(response.status, 200);
    assert.equal(body.result.status, 'completed');
    assert.equal(body.claimedCompletion, 'Complete');
    assert.equal(body.maxAttempts, 3);
    assert.deepEqual(dependencies.usedUids, [
      'verified-firebase-user',
      'verified-firebase-user',
    ]);
  } finally {
    await stopTestServer(server);
  }
});

test('verification rejects extra client-supplied UID form fields', async () => {
  const dependencies = createTestDependencies();
  const {server, baseUrl} = await startTestServer(dependencies);
  try {
    const response = await fetch(`${baseUrl}/api/dare/verify`, {
      method: 'POST',
      headers: {Authorization: 'Bearer valid-token'},
      body: createVerifyForm('attacker-controlled-uid'),
    });
    assert.equal(response.status, 400);
    assert.equal(dependencies.usedUids.length, 0);
  } finally {
    await stopTestServer(server);
  }
});

test('unclear evidence allows one retry and reports the retry limit', async () => {
  const dependencies = createTestDependencies({unclearResult: true});
  const {server, baseUrl} = await startTestServer(dependencies);
  try {
    const response = await fetch(`${baseUrl}/api/dare/verify`, {
      method: 'POST',
      headers: {Authorization: 'Bearer valid-token'},
      body: createVerifyForm(),
    });
    const body = await response.json();
    assert.equal(response.status, 200);
    assert.equal(body.result.status, 'unclear');
    assert.equal(body.attemptCount, 1);
    assert.equal(body.maxAttempts, 2);
    assert.equal(body.retryAllowed, true);
  } finally {
    await stopTestServer(server);
  }
});

test('manual review records pending status without suggesting approval', async () => {
  const dependencies = createTestDependencies();
  const {server, baseUrl} = await startTestServer(dependencies);
  try {
    const response = await fetch(`${baseUrl}/api/dare/review`, {
      method: 'POST',
      headers: {
        Authorization: 'Bearer valid-token',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({dareId: 'talking-potato-ad'}),
    });
    const body = await response.json();
    assert.equal(response.status, 202);
    assert.equal(body.status, 'pending');
    assert.equal(body.evidenceRetained, false);
    assert.match(body.message, /no human approval or XP award/);
    assert.deepEqual(dependencies.usedUids, ['verified-firebase-user']);
  } finally {
    await stopTestServer(server);
  }
});
