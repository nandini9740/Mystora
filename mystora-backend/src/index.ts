import 'dotenv/config';
import {applicationDefault, initializeApp} from 'firebase-admin/app';
import {getAuth} from 'firebase-admin/auth';
import {getFirestore} from 'firebase-admin/firestore';
import {createApp} from './app.js';
import {config} from './config.js';
import {FirestoreVerificationStore} from './firestoreStore.js';
import {createVisionAnalyzer} from './provider.js';

if (config.firebaseProjectId) {
  initializeApp({
    credential: applicationDefault(),
    projectId: config.firebaseProjectId,
  });
} else {
  initializeApp({credential: applicationDefault()});
}

const app = createApp({
  auth: {
    verifyIdToken: async token => {
      const decoded = await getAuth().verifyIdToken(token, true);
      return {uid: decoded.uid};
    },
  },
  store: new FirestoreVerificationStore(getFirestore(), {
    maxAttempts: config.maxVerificationAttempts,
    unclearMaxAttempts: 2,
    processingLockMs: 120_000,
  }),
  analyzer: createVisionAnalyzer(),
});

app.listen(config.port, '0.0.0.0', () => {
  console.info(`Mystora dare backend listening on port ${config.port}.`);
});
