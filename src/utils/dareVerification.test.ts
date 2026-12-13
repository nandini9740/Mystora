import {
  createDareSubmissionId,
  getDareId,
  parseDareVerificationResponse,
  validateDareEvidence,
} from './dareVerification';
import {getDareVerificationApiBaseUrl} from '../config/dareVerification';

describe('Dare verification API URL', () => {
  it('allows HTTPS and only the configured LAN HTTP origin in development', () => {
    expect(
      getDareVerificationApiBaseUrl('https://api.example.com', false),
    ).toBe('https://api.example.com');
    expect(
      getDareVerificationApiBaseUrl('http://192.168.1.34:4000', true),
    ).toBe('http://192.168.1.34:4000');
    expect(
      getDareVerificationApiBaseUrl('http://192.168.1.34:4000', false),
    ).toBeNull();
    expect(
      getDareVerificationApiBaseUrl('http://192.168.1.35:4000', true),
    ).toBeNull();
  });
});

describe('dare verification helpers', () => {
  it('maps supported dare prompts to backend IDs', () => {
    expect(
      getDareId('Create a funny slogan for a lazy superhero.'),
    ).toBe('lazy-superhero-slogan');
    expect(getDareId('Unknown dare')).toBeNull();
  });

  it('rejects unsupported, oversized, and too-long media', () => {
    expect(
      validateDareEvidence(
        {
          uri: 'file:///photo.gif',
          type: 'image/gif',
          fileSize: 1024,
        },
        'photo',
      ).error,
    ).toMatch(/JPEG, PNG, or WebP/);
    expect(
      validateDareEvidence(
        {
          uri: 'file:///video.mp4',
          type: 'video/mp4',
          fileSize: 16 * 1024 * 1024,
          duration: 10,
        },
        'video',
      ).error,
    ).toMatch(/15 MB/);
    expect(
      validateDareEvidence(
        {
          uri: 'file:///video.mp4',
          type: 'video/mp4',
          fileSize: 1024,
          duration: 31,
        },
        'video',
      ).error,
    ).toMatch(/30 seconds/);
  });

  it('validates provider responses and produces unique request IDs', () => {
    expect(
      parseDareVerificationResponse({
        result: {
          completed: true,
          confidence: 0.9,
          status: 'completed',
          explanation: 'Looks consistent.',
        },
        claimedCompletion: 'Complete',
        attemptCount: 1,
        maxAttempts: 3,
        retryAllowed: false,
        alreadyVerified: false,
      })?.result.completed,
    ).toBe(true);
    expect(
      parseDareVerificationResponse({
        result: {completed: true, confidence: 4, status: 'completed'},
        attemptCount: 1,
        retryAllowed: false,
        alreadyVerified: false,
      }),
    ).toBeNull();
    expect(createDareSubmissionId()).not.toBe(createDareSubmissionId());
  });
});
