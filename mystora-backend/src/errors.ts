export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export class ProviderUnavailableError extends Error {
  constructor(message = 'The verification provider is unavailable.') {
    super(message);
    this.name = 'ProviderUnavailableError';
  }
}
