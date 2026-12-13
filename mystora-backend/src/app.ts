import {randomUUID} from 'node:crypto';
import {promises as fs} from 'node:fs';
import {tmpdir} from 'node:os';
import express, {
  type ErrorRequestHandler,
  type NextFunction,
  type Request,
  type Response,
} from 'express';
import {rateLimit} from 'express-rate-limit';
import helmet from 'helmet';
import multer from 'multer';
import {z} from 'zod';
import {config} from './config.js';
import {dareCatalog, isDareId} from './dareCatalog.js';
import {ApiError, ProviderUnavailableError} from './errors.js';
import {inspectEvidence} from './media.js';
import type {
  EvidenceAnalyzer,
  IdTokenVerifier,
  VerificationStore,
} from './verificationTypes.js';

type AppDependencies = {
  auth: IdTokenVerifier;
  store: VerificationStore;
  analyzer: EvidenceAnalyzer;
};

const formSchema = z.object({
  dareId: z.string().min(1).max(80),
  description: z.string().trim().min(1).max(300),
  submissionType: z.enum(['photo', 'video']),
  claimedCompletion: z.enum(['Complete', 'Partial']),
  responseText: z.string().trim().min(1).max(500),
  submissionId: z.string().regex(/^[A-Za-z0-9_-]{16,80}$/),
});

const reviewSchema = z.object({
  dareId: z.string().min(1).max(80),
});

const upload = multer({
  storage: multer.diskStorage({
    destination: (_request, _file, callback) => callback(null, tmpdir()),
    filename: (_request, _file, callback) => callback(null, randomUUID()),
  }),
  limits: {
    fileSize: config.maxVideoBytes,
    files: 1,
    fields: 6,
    fieldSize: 1024,
  },
});

export function createApp(dependencies: AppDependencies) {
  const app = express();
  app.disable('x-powered-by');
  app.use(helmet());
  app.use(express.json({limit: '16kb'}));

  const apiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 30,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
  });
  app.use('/api/dare', apiLimiter);

  app.get('/health', (_request, response) => {
    response.json({
      status: 'ok',
      verificationEnabled: dependencies.analyzer.available,
    });
  });

  const authenticate = createAuthenticationMiddleware(dependencies.auth);
  app.post(
    '/api/dare/verify',
    authenticate,
    requireConfiguredProvider(dependencies.analyzer),
    upload.single('evidence'),
    async (request, response) => {
      const uid = response.locals.authUid as string;
      const file = request.file;
      if (!file) {
        throw new ApiError(400, 'evidence_required', 'Choose a photo or video first.');
      }

      try {
        const input = formSchema.safeParse(request.body);
        if (!input.success) {
          throw new ApiError(
            400,
            'invalid_submission',
            'The submission details are incomplete or invalid.',
          );
        }
        if (!isDareId(input.data.dareId)) {
          throw new ApiError(400, 'unknown_dare', 'This dare is not available.');
        }
        if (input.data.description !== dareCatalog[input.data.dareId]) {
          throw new ApiError(
            400,
            'dare_description_mismatch',
            'The dare description does not match the selected dare.',
          );
        }

        const evidenceDataUrls = await inspectEvidence(
          file.path,
          input.data.submissionType,
          {
            maxPhotoBytes: config.maxPhotoBytes,
            maxVideoBytes: config.maxVideoBytes,
            maxVideoSeconds: config.maxVideoSeconds,
            ffmpegPath: process.env.FFMPEG_PATH ?? 'ffmpeg',
            ffprobePath: process.env.FFPROBE_PATH ?? 'ffprobe',
          },
        );

        const begin = await dependencies.store.beginAttempt(
          uid,
          input.data.dareId,
          input.data.submissionId,
        );
        if (begin.kind === 'already_verified' || begin.kind === 'cached') {
          response.json({
            result: begin.result,
            claimedCompletion: begin.claimedCompletion,
            attemptCount: begin.attemptCount,
            maxAttempts: begin.result.status === 'unclear'
              ? Math.min(2, config.maxVerificationAttempts)
              : config.maxVerificationAttempts,
            retryAllowed: begin.result.status !== 'completed' &&
              (begin.result.status === 'unclear'
                ? begin.attemptCount < Math.min(2, config.maxVerificationAttempts)
                : begin.attemptCount < config.maxVerificationAttempts),
            alreadyVerified: begin.kind === 'already_verified',
          });
          return;
        }
        if (begin.kind === 'pending_review') {
          response.status(202).json({
            status: 'pending_review',
            message:
              'Your request is pending. This app has no administrator review screen, so no approval or XP award has occurred.',
          });
          return;
        }
        if (begin.kind === 'processing') {
          throw new ApiError(
            409,
            'verification_in_progress',
            'This submission is already being analyzed.',
          );
        }
        if (begin.kind === 'retry_limit_reached') {
          throw new ApiError(
            409,
            'retry_limit_reached',
            'The verification retry limit has been reached. Request manual review.',
          );
        }

        let result;
        try {
          result = await dependencies.analyzer.analyze({
            dareDescription: dareCatalog[input.data.dareId],
            claimedCompletion: input.data.claimedCompletion,
            responseText: input.data.responseText,
            submissionType: input.data.submissionType,
            evidenceDataUrls,
          });
        } catch (error) {
          await dependencies.store.markAttemptFailed(
            uid,
            input.data.dareId,
            input.data.submissionId,
            error instanceof ProviderUnavailableError
              ? 'provider_unavailable'
              : 'analysis_failed',
          );
          throw error;
        }

        const attemptCount = await dependencies.store.saveResult(
          uid,
          input.data.dareId,
          input.data.submissionId,
          result,
          input.data.claimedCompletion,
        );
        response.json({
          result,
          claimedCompletion: input.data.claimedCompletion,
          attemptCount,
          maxAttempts: result.status === 'unclear'
            ? Math.min(2, config.maxVerificationAttempts)
            : config.maxVerificationAttempts,
          retryAllowed:
            result.status !== 'completed' &&
            (result.status === 'unclear'
              ? attemptCount < Math.min(2, config.maxVerificationAttempts)
              : attemptCount < config.maxVerificationAttempts),
          alreadyVerified: false,
        });
      } finally {
        await removeTemporaryFile(file.path);
      }
    },
  );

  app.post(
    '/api/dare/review',
    authenticate,
    async (request, response) => {
      const parsed = reviewSchema.safeParse(request.body);
      if (!parsed.success || !isDareId(parsed.data.dareId)) {
        throw new ApiError(400, 'unknown_dare', 'This dare is not available.');
      }

      const uid = response.locals.authUid as string;
      const review = await dependencies.store.requestManualReview(
        uid,
        parsed.data.dareId,
      );
      if (review.kind === 'already_verified') {
        throw new ApiError(
          409,
          'already_verified',
          'This dare already has a verified completion.',
        );
      }
      if (review.kind === 'not_eligible') {
        throw new ApiError(
          409,
          'review_not_available',
          'Manual review is available after the verification retries are used.',
        );
      }

      response.status(202).json({
        status: 'pending',
        reviewId: review.reviewId,
        evidenceRetained: false,
        message:
          'Your request is saved as pending. There is no administrator review interface yet, so no human approval or XP award is implied.',
      });
    },
  );

  app.use(errorHandler);
  return app;
}

function createAuthenticationMiddleware(auth: IdTokenVerifier) {
  return async (
    request: Request,
    response: Response,
    next: NextFunction,
  ) => {
    const header = request.header('authorization') ?? '';
    const match = /^Bearer\s+([^\s]+)$/i.exec(header);
    if (!match) {
      response.status(401).json({
        error: {
          code: 'authentication_required',
          message: 'Sign in to verify a dare.',
        },
      });
      return;
    }

    try {
      const decoded = await auth.verifyIdToken(match[1]);
      response.locals.authUid = decoded.uid;
      next();
    } catch (error) {
      console.error('Firebase ID token verification failed.', error);
      response.status(401).json({
        error: {
          code: 'invalid_authentication',
          message: 'Your session could not be verified. Sign in again.',
        },
      });
    }
  };
}

function requireConfiguredProvider(analyzer: EvidenceAnalyzer) {
  return (_request: Request, response: Response, next: NextFunction) => {
    if (!analyzer.available) {
      response.status(503).json({
        error: {
          code: 'provider_not_configured',
          message:
            'AI verification is unavailable until a vision provider is configured on the backend.',
        },
      });
      return;
    }
    next();
  };
}

const errorHandler: ErrorRequestHandler = (error, _request, response, _next) => {
  if (error instanceof ApiError) {
    response.status(error.status).json({
      error: {code: error.code, message: error.message},
    });
    return;
  }
  if (error instanceof multer.MulterError) {
    const status = error.code === 'LIMIT_FILE_SIZE' ? 413 : 400;
    response.status(status).json({
      error: {
        code:
          error.code === 'LIMIT_FILE_SIZE'
            ? 'evidence_too_large'
            : 'invalid_upload',
        message:
          error.code === 'LIMIT_FILE_SIZE'
            ? 'The evidence file is larger than the allowed limit.'
            : 'The evidence upload is invalid.',
      },
    });
    return;
  }

  console.error('Dare verification request failed.', error);
  response.status(500).json({
    error: {
      code: 'internal_error',
      message: 'The request could not be completed. Please retry.',
    },
  });
};

async function removeTemporaryFile(filePath: string) {
  try {
    await fs.unlink(filePath);
  } catch (error) {
    if (
      typeof error === 'object' &&
      error !== null &&
      'code' in error &&
      error.code === 'ENOENT'
    ) {
      return;
    }
    console.error('Unable to remove temporary evidence file.', error);
  }
}

export function createSubmissionId() {
  return randomUUID().replace(/-/g, '');
}
