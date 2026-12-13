import {FieldValue, type Firestore} from 'firebase-admin/firestore';
import {ApiError} from './errors.js';
import type {DareId} from './dareCatalog.js';
import {
  verificationResultSchema,
  type ManualReviewOutcome,
  type VerificationAttemptOutcome,
  type VerificationResult,
  type VerificationStore,
} from './verificationTypes.js';

type StoreSettings = {
  maxAttempts: number;
  unclearMaxAttempts: number;
  processingLockMs: number;
};

const defaultSettings: StoreSettings = {
  maxAttempts: 3,
  unclearMaxAttempts: 2,
  processingLockMs: 120_000,
};

export class FirestoreVerificationStore implements VerificationStore {
  constructor(
    private readonly firestore: Firestore,
    private readonly settings = defaultSettings,
  ) {}

  async beginAttempt(
    uid: string,
    dareId: DareId,
    submissionId: string,
  ): Promise<VerificationAttemptOutcome> {
    const verificationRef = this.verificationRef(uid, dareId);
    const submissionRef = verificationRef
      .collection('submissions')
      .doc(submissionId);

    return this.firestore.runTransaction(async transaction => {
      const [verificationSnapshot, submissionSnapshot] = await Promise.all([
        transaction.get(verificationRef),
        transaction.get(submissionRef),
      ]);
      const verification = verificationSnapshot.data() ?? {};
      const attemptCount = safeAttemptCount(verification.attemptCount);

      if (verification.status === 'verified' && verification.latestResult) {
        return {
          kind: 'already_verified',
          attemptCount,
          result: verificationResultSchema.parse(verification.latestResult),
          claimedCompletion: parseClaimedCompletion(
            verification.claimedCompletion,
          ),
        };
      }
      if (verification.status === 'pending_review') {
        return {kind: 'pending_review'};
      }

      const submission = submissionSnapshot.data();
      if (submission?.status === 'finished' && submission.result) {
        return {
          kind: 'cached',
          attemptCount,
          result: verificationResultSchema.parse(submission.result),
          claimedCompletion: parseClaimedCompletion(
            submission.claimedCompletion,
          ),
        };
      }

      const now = Date.now();
      const activeStartedAt = timestampToMillis(verification.processingStartedAt);
      if (
        verification.status === 'processing' &&
        activeStartedAt !== null &&
        now - activeStartedAt < this.settings.processingLockMs &&
        verification.activeSubmissionId !== submissionId
      ) {
        return {kind: 'processing'};
      }
      if (
        submission?.status === 'processing' &&
        timestampToMillis(submission.processingStartedAt) !== null &&
        now - timestampToMillis(submission.processingStartedAt)! <
          this.settings.processingLockMs
      ) {
        return {kind: 'processing'};
      }
      if (attemptCount >= this.settings.maxAttempts) {
        return {kind: 'retry_limit_reached', attemptCount};
      }
      if (
        verification.latestResult &&
        verificationResultSchema.parse(verification.latestResult).status ===
          'unclear' &&
        attemptCount >= this.settings.unclearMaxAttempts
      ) {
        return {kind: 'retry_limit_reached', attemptCount};
      }

      const processingStartedAt = new Date(now);
      transaction.set(
        submissionRef,
        {
          status: 'processing',
          processingStartedAt,
          updatedAt: FieldValue.serverTimestamp(),
        },
        {merge: true},
      );
      transaction.set(
        verificationRef,
        {
          status: 'processing',
          activeSubmissionId: submissionId,
          processingStartedAt,
          updatedAt: FieldValue.serverTimestamp(),
        },
        {merge: true},
      );

      return {kind: 'reserved', attemptNumber: attemptCount + 1};
    });
  }

  async saveResult(
    uid: string,
    dareId: DareId,
    submissionId: string,
    result: VerificationResult,
    claimedCompletion: 'Complete' | 'Partial',
  ) {
    const verificationRef = this.verificationRef(uid, dareId);
    const submissionRef = verificationRef
      .collection('submissions')
      .doc(submissionId);

    return this.firestore.runTransaction(async transaction => {
      const [verificationSnapshot, submissionSnapshot] = await Promise.all([
        transaction.get(verificationRef),
        transaction.get(submissionRef),
      ]);
      if (
        !verificationSnapshot.exists ||
        !submissionSnapshot.exists ||
        verificationSnapshot.get('activeSubmissionId') !== submissionId
      ) {
        throw new ApiError(
          409,
          'submission_superseded',
          'This verification attempt is no longer active. Please submit again.',
        );
      }

      const attemptCount =
        safeAttemptCount(verificationSnapshot.get('attemptCount')) + 1;
      const status =
        result.status === 'completed'
          ? 'verified'
          : result.status === 'unclear' &&
              attemptCount >= this.settings.unclearMaxAttempts
            ? 'retry_limit_reached'
            : attemptCount >= this.settings.maxAttempts
            ? 'retry_limit_reached'
            : 'awaiting_retry';
      transaction.update(submissionRef, {
        status: 'finished',
        result,
        claimedCompletion,
        attemptNumber: attemptCount,
        finishedAt: FieldValue.serverTimestamp(),
      });
      transaction.update(verificationRef, {
        status,
        attemptCount,
        latestResult: result,
        claimedCompletion,
        activeSubmissionId: null,
        processingStartedAt: null,
        updatedAt: FieldValue.serverTimestamp(),
      });

      return attemptCount;
    });
  }

  async markAttemptFailed(
    uid: string,
    dareId: DareId,
    submissionId: string,
    errorCode: string,
  ) {
    const verificationRef = this.verificationRef(uid, dareId);
    const submissionRef = verificationRef
      .collection('submissions')
      .doc(submissionId);

    await this.firestore.runTransaction(async transaction => {
      const verificationSnapshot = await transaction.get(verificationRef);
      const submissionSnapshot = await transaction.get(submissionRef);
      if (!submissionSnapshot.exists) {
        return;
      }

      transaction.set(
        submissionRef,
        {
          status: 'failed',
          errorCode,
          finishedAt: FieldValue.serverTimestamp(),
        },
        {merge: true},
      );
      if (
        verificationSnapshot.exists &&
        verificationSnapshot.get('activeSubmissionId') === submissionId
      ) {
        const attemptCount = safeAttemptCount(
          verificationSnapshot.get('attemptCount'),
        );
        transaction.update(verificationRef, {
          status: attemptCount > 0 ? 'awaiting_retry' : 'ready',
          activeSubmissionId: null,
          processingStartedAt: null,
          updatedAt: FieldValue.serverTimestamp(),
        });
      }
    });
  }

  async requestManualReview(
    uid: string,
    dareId: DareId,
  ): Promise<ManualReviewOutcome> {
    const verificationRef = this.verificationRef(uid, dareId);
    const reviewRef = this.firestore
      .collection('users')
      .doc(uid)
      .collection('dareReviews')
      .doc(dareId);

    return this.firestore.runTransaction(async transaction => {
      const [verificationSnapshot, reviewSnapshot] = await Promise.all([
        transaction.get(verificationRef),
        transaction.get(reviewRef),
      ]);
      const verification = verificationSnapshot.data() ?? {};

      if (verification.status === 'verified') {
        return {kind: 'already_verified'};
      }
      if (reviewSnapshot.exists) {
        return {kind: 'pending', reviewId: dareId};
      }

      const attemptCount = safeAttemptCount(verification.attemptCount);
      if (
        verification.status !== 'retry_limit_reached'
      ) {
        return {kind: 'not_eligible', attemptCount};
      }

      transaction.set(reviewRef, {
        dareId,
        status: 'pending',
        attemptCount,
        latestResult: verification.latestResult ?? null,
        evidenceRetained: false,
        reviewInterfaceAvailable: false,
        createdAt: FieldValue.serverTimestamp(),
      });
      transaction.update(verificationRef, {
        status: 'pending_review',
        reviewRequestedAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
      });

      return {kind: 'pending', reviewId: dareId};
    });
  }

  private verificationRef(uid: string, dareId: DareId) {
    return this.firestore
      .collection('users')
      .doc(uid)
      .collection('dareVerifications')
      .doc(dareId);
  }
}

function safeAttemptCount(value: unknown) {
  return typeof value === 'number' && Number.isSafeInteger(value) && value > 0
    ? value
    : 0;
}

function parseClaimedCompletion(value: unknown): 'Complete' | 'Partial' {
  if (value === 'Complete' || value === 'Partial') {
    return value;
  }
  throw new ApiError(
    500,
    'invalid_verification_record',
    'The saved verification record is incomplete.',
  );
}

function timestampToMillis(value: unknown): number | null {
  if (value instanceof Date) {
    return value.getTime();
  }
  if (
    typeof value === 'object' &&
    value !== null &&
    'toMillis' in value &&
    typeof value.toMillis === 'function'
  ) {
    return value.toMillis();
  }
  return null;
}
