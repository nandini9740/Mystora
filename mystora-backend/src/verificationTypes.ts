import {z} from 'zod';
import type {DareId} from './dareCatalog.js';

export const verificationResultSchema = z
  .object({
    completed: z.boolean().nullable(),
    confidence: z.number().finite().min(0).max(1),
    status: z.enum(['completed', 'not_completed', 'unclear']),
    explanation: z.string().trim().min(1).max(400),
    retry_suggestion: z.string().trim().max(240).optional(),
  })
  .strict();

export type VerificationResult = z.infer<typeof verificationResultSchema>;

export type SubmissionType = 'photo' | 'video';
export type ClaimedCompletion = 'Complete' | 'Partial';

export type VerifyRequest = {
  uid: string;
  dareId: DareId;
  submissionId: string;
  submissionType: SubmissionType;
  claimedCompletion: ClaimedCompletion;
  responseText: string;
  evidenceDataUrls: string[];
};

export type VerificationAttemptOutcome =
  | {
      kind: 'reserved';
      attemptNumber: number;
    }
  | {
      kind: 'cached';
      attemptCount: number;
      result: VerificationResult;
      claimedCompletion: ClaimedCompletion;
    }
  | {
      kind: 'already_verified';
      attemptCount: number;
      result: VerificationResult;
      claimedCompletion: ClaimedCompletion;
    }
  | {kind: 'pending_review'}
  | {kind: 'processing'}
  | {kind: 'retry_limit_reached'; attemptCount: number};

export type ManualReviewOutcome =
  | {kind: 'pending'; reviewId: string}
  | {kind: 'not_eligible'; attemptCount: number}
  | {kind: 'already_verified'};

export interface VerificationStore {
  beginAttempt(
    uid: string,
    dareId: DareId,
    submissionId: string,
  ): Promise<VerificationAttemptOutcome>;
  saveResult(
    uid: string,
    dareId: DareId,
    submissionId: string,
    result: VerificationResult,
    claimedCompletion: ClaimedCompletion,
  ): Promise<number>;
  markAttemptFailed(
    uid: string,
    dareId: DareId,
    submissionId: string,
    errorCode: string,
  ): Promise<void>;
  requestManualReview(
    uid: string,
    dareId: DareId,
  ): Promise<ManualReviewOutcome>;
}

export interface IdTokenVerifier {
  verifyIdToken(token: string): Promise<{uid: string}>;
}

export interface EvidenceAnalyzer {
  readonly available: boolean;
  analyze(input: {
    dareDescription: string;
    claimedCompletion: ClaimedCompletion;
    responseText: string;
    submissionType: SubmissionType;
    evidenceDataUrls: string[];
  }): Promise<VerificationResult>;
}
