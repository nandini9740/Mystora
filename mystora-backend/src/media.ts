import {execFile} from 'node:child_process';
import {promises as fs} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {promisify} from 'node:util';
import {fileTypeFromFile} from 'file-type';
import type {SubmissionType} from './verificationTypes.js';
import {ApiError} from './errors.js';

const execFileAsync = promisify(execFile);
const allowedPhotoMimeTypes = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
]);
const allowedVideoMimeTypes = new Set([
  'video/mp4',
  'video/quicktime',
]);

export type MediaLimits = {
  maxPhotoBytes: number;
  maxVideoBytes: number;
  maxVideoSeconds: number;
  ffmpegPath: string;
  ffprobePath: string;
};

export async function inspectEvidence(
  filePath: string,
  submissionType: SubmissionType,
  limits: MediaLimits,
): Promise<string[]> {
  const stats = await fs.stat(filePath);
  const fileType = await fileTypeFromFile(filePath);
  if (!fileType) {
    throw new ApiError(400, 'unsupported_file', 'This file format is not supported.');
  }

  if (submissionType === 'photo') {
    if (!allowedPhotoMimeTypes.has(fileType.mime)) {
      throw new ApiError(400, 'invalid_photo', 'Choose a JPEG, PNG, or WebP photo.');
    }
    if (stats.size > limits.maxPhotoBytes) {
      throw new ApiError(413, 'photo_too_large', 'Photos must be 8 MB or smaller.');
    }
    const bytes = await fs.readFile(filePath);
    return [`data:${fileType.mime};base64,${bytes.toString('base64')}`];
  }

  if (!allowedVideoMimeTypes.has(fileType.mime)) {
    throw new ApiError(400, 'invalid_video', 'Choose an MP4 or MOV video.');
  }
  if (stats.size > limits.maxVideoBytes) {
    throw new ApiError(413, 'video_too_large', 'Videos must be 15 MB or smaller.');
  }

  return extractVideoFrames(filePath, limits);
}

async function extractVideoFrames(
  filePath: string,
  limits: MediaLimits,
): Promise<string[]> {
  const ffprobeResult = await runMediaTool(
    limits.ffprobePath,
    [
      '-v',
      'error',
      '-show_entries',
      'format=duration',
      '-of',
      'default=noprint_wrappers=1:nokey=1',
      filePath,
    ],
    'ffprobe',
  );
  const duration = Number(ffprobeResult.stdout.trim());
  if (!Number.isFinite(duration) || duration <= 0) {
    throw new ApiError(400, 'invalid_video', 'The video duration could not be read.');
  }
  if (duration > limits.maxVideoSeconds) {
    throw new ApiError(
      413,
      'video_too_long',
      `Videos must be ${limits.maxVideoSeconds} seconds or shorter.`,
    );
  }

  const frameDirectory = await fs.mkdtemp(join(tmpdir(), 'mystora-dare-frames-'));
  try {
    const samplePoints = [0.2, 0.5, 0.8];
    const frames: string[] = [];

    for (let index = 0; index < samplePoints.length; index += 1) {
      const outputPath = join(frameDirectory, `frame-${index}.jpg`);
      await runMediaTool(
        limits.ffmpegPath,
        [
          '-hide_banner',
          '-loglevel',
          'error',
          '-ss',
          String(Math.max(0, Math.min(duration * samplePoints[index], duration - 0.01))),
          '-i',
          filePath,
          '-frames:v',
          '1',
          '-vf',
          'scale=512:512:force_original_aspect_ratio=decrease',
          '-q:v',
          '6',
          '-y',
          outputPath,
        ],
        'ffmpeg',
      );
      const bytes = await fs.readFile(outputPath);
      if (bytes.length === 0) {
        throw new ApiError(
          422,
          'video_frame_unavailable',
          'A representative video frame could not be extracted.',
        );
      }
      frames.push(`data:image/jpeg;base64,${bytes.toString('base64')}`);
    }

    return frames;
  } finally {
    await fs.rm(frameDirectory, {recursive: true, force: true});
  }
}

async function runMediaTool(command: string, args: string[], toolName: string) {
  try {
    return await execFileAsync(command, args, {
      timeout: 15_000,
      maxBuffer: 1024 * 1024,
      windowsHide: true,
    });
  } catch (error) {
    if (
      typeof error === 'object' &&
      error !== null &&
      'code' in error &&
      error.code === 'ENOENT'
    ) {
      throw new ApiError(
        503,
        'video_processing_unavailable',
        'Video verification is unavailable until FFmpeg is installed on the backend.',
      );
    }
    console.error(`${toolName} media processing failed.`, error);
    throw new ApiError(
      422,
      'video_processing_failed',
      'The video could not be processed. Try another short MP4 or MOV.',
    );
  }
}
