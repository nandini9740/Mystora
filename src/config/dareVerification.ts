const localDevelopmentHttpOrigin = 'http://192.168.1.34:4000';

export const DARE_VERIFICATION_API_URL = localDevelopmentHttpOrigin;

export function getDareVerificationApiBaseUrl(
  apiUrl: string,
  isDevelopment: boolean,
) {
  try {
    const url = new URL(apiUrl);
    const isHttps = url.protocol === 'https:';
    const isConfiguredLocalHttp =
      isDevelopment &&
      url.protocol === 'http:' &&
      url.origin === localDevelopmentHttpOrigin &&
      url.pathname === '/' &&
      !url.search &&
      !url.hash;

    if (url.username || url.password || (!isHttps && !isConfiguredLocalHttp)) {
      return null;
    }

    return url.toString().replace(/\/+$/, '');
  } catch {
    return null;
  }
}

export const DARE_MAX_PHOTO_BYTES = 8 * 1024 * 1024;
export const DARE_MAX_VIDEO_BYTES = 15 * 1024 * 1024;
export const DARE_MAX_VIDEO_SECONDS = 30;
