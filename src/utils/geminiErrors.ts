export interface GeminiErrorSummary {
  status?: number;
  apiStatus?: string;
  name: string;
  message: string;
}

export interface HttpErrorResponse {
  statusCode: number;
  error: string;
}

export function sanitizeLogMessage(raw: string): string {
  return raw
    .replace(/AIza[0-9A-Za-z_-]{20,}/g, '[REDACTED_KEY]')
    .replace(/([?&]key=)[^&\s"']+/gi, '$1[REDACTED]')
    .slice(0, 400);
}

function tryParseErrorPayload(rawMessage: string): {
  code?: number;
  message?: string;
  status?: string;
} | null {
  const trimmed = rawMessage.trim();
  if (!trimmed) return null;

  const candidates = [trimmed];
  const firstBrace = trimmed.indexOf('{');
  const lastBrace = trimmed.lastIndexOf('}');
  if (firstBrace > 0 && lastBrace > firstBrace) {
    candidates.push(trimmed.slice(firstBrace, lastBrace + 1));
  }

  for (const candidate of candidates) {
    try {
      const parsed = JSON.parse(candidate) as {
        error?: { code?: unknown; message?: unknown; status?: unknown };
      };
      if (parsed && typeof parsed === 'object' && parsed.error && typeof parsed.error === 'object') {
        return {
          ...(typeof parsed.error.code === 'number' ? { code: parsed.error.code } : {}),
          ...(typeof parsed.error.message === 'string' ? { message: parsed.error.message } : {}),
          ...(typeof parsed.error.status === 'string' ? { status: parsed.error.status } : {}),
        };
      }
    } catch {
      // Try next candidate
    }
  }

  return null;
}

export function extractGeminiErrorSummary(err: unknown): GeminiErrorSummary {
  const name = err instanceof Error ? err.name : 'UnknownError';
  const rawMessage = err instanceof Error ? err.message : String(err);
  let cleanMessage = rawMessage;
  let status =
    typeof (err as { status?: unknown })?.status === 'number'
      ? (err as { status: number }).status
      : undefined;
  let apiStatus =
    typeof (err as { apiStatus?: unknown })?.apiStatus === 'string'
      ? (err as { apiStatus: string }).apiStatus
      : undefined;

  const parsedError = tryParseErrorPayload(rawMessage);
  if (parsedError) {
    if (parsedError.message) {
      cleanMessage = parsedError.message;
    }
    if (!status && typeof parsedError.code === 'number') {
      status = parsedError.code;
    }
    if (!apiStatus && typeof parsedError.status === 'string') {
      apiStatus = parsedError.status;
    }
  }

  if (!apiStatus) {
    const upper = cleanMessage.toUpperCase();
    for (const token of [
      'FAILED_PRECONDITION',
      'PERMISSION_DENIED',
      'API_KEY_INVALID',
      'INVALID_ARGUMENT',
      'RESOURCE_EXHAUSTED',
      'DEADLINE_EXCEEDED',
      'UNAVAILABLE',
      'NOT_FOUND',
    ]) {
      if (upper.includes(token)) {
        apiStatus = token;
        break;
      }
    }
  }

  return {
    ...(status !== undefined ? { status } : {}),
    ...(apiStatus ? { apiStatus } : {}),
    name,
    message: sanitizeLogMessage(cleanMessage),
  };
}

function asSummary(errOrSummary: unknown): GeminiErrorSummary {
  if (
    errOrSummary &&
    typeof errOrSummary === 'object' &&
    'name' in errOrSummary &&
    'message' in errOrSummary &&
    typeof (errOrSummary as GeminiErrorSummary).message === 'string'
  ) {
    return errOrSummary as GeminiErrorSummary;
  }
  return extractGeminiErrorSummary(errOrSummary);
}

export function isLocationUnsupportedError(errOrSummary: unknown): boolean {
  const summary = asSummary(errOrSummary);
  const lowerMsg = summary.message.toLowerCase();
  if (lowerMsg.includes('location is not supported')) {
    return true;
  }
  if (summary.apiStatus === 'FAILED_PRECONDITION' && lowerMsg.includes('location')) {
    return true;
  }
  return false;
}

export function isInvalidApiKeyOrAuthError(errOrSummary: unknown): boolean {
  const summary = asSummary(errOrSummary);
  return (
    summary.status === 403 ||
    summary.apiStatus === 'PERMISSION_DENIED' ||
    summary.apiStatus === 'UNAUTHENTICATED' ||
    summary.message.includes('API_KEY_INVALID') ||
    summary.message.includes('PERMISSION_DENIED')
  );
}

export function isTimeoutOrDeadlineError(errOrSummary: unknown): boolean {
  const summary = asSummary(errOrSummary);
  const lowerMsg = summary.message.toLowerCase();
  return (
    summary.status === 504 ||
    summary.apiStatus === 'DEADLINE_EXCEEDED' ||
    summary.name === 'TimeoutError' ||
    summary.name === 'AbortError' ||
    lowerMsg.includes('timeout') ||
    lowerMsg.includes('aborted') ||
    lowerMsg.includes('deadline expired') ||
    lowerMsg.includes('deadline_exceeded')
  );
}

export function isRetryableModelFailure(err: unknown): boolean {
  const summary = extractGeminiErrorSummary(err);
  if (isLocationUnsupportedError(summary) || isInvalidApiKeyOrAuthError(summary)) {
    return false;
  }
  return (
    summary.status === 503 ||
    summary.status === 429 ||
    summary.status === 500 ||
    summary.apiStatus === 'UNAVAILABLE' ||
    summary.apiStatus === 'RESOURCE_EXHAUSTED' ||
    summary.message.includes('503') ||
    summary.message.includes('UNAVAILABLE') ||
    summary.message.includes('high demand') ||
    summary.message.includes('429') ||
    summary.message.includes('RESOURCE_EXHAUSTED')
  );
}

export function shouldFailoverToSecondaryModel(err: unknown): boolean {
  const summary = extractGeminiErrorSummary(err);
  if (isLocationUnsupportedError(summary) || isInvalidApiKeyOrAuthError(summary)) {
    return false;
  }
  return (
    isRetryableModelFailure(err) ||
    isTimeoutOrDeadlineError(summary) ||
    summary.status === 404 ||
    summary.apiStatus === 'NOT_FOUND' ||
    summary.message.includes('NOT_FOUND')
  );
}

export function shouldRetryWithoutSchemaOnPrimary400(err: unknown): boolean {
  const summary = extractGeminiErrorSummary(err);
  if (summary.status !== 400) return false;
  if (isLocationUnsupportedError(summary) || isInvalidApiKeyOrAuthError(summary)) {
    return false;
  }
  if (summary.apiStatus === 'FAILED_PRECONDITION') {
    return false;
  }
  return true;
}

export function mapGeminiErrorToHttpResponse(err: unknown): HttpErrorResponse {
  const summary = extractGeminiErrorSummary(err);

  if (isLocationUnsupportedError(summary)) {
    return {
      statusCode: 400,
      error:
        "Gemini API is currently unavailable from this server's network location (400 FAILED_PRECONDITION: User location is not supported for the API use). Google enforces regional access based on the hosting server's outbound IP rather than your browser.",
    };
  }

  if (isTimeoutOrDeadlineError(summary)) {
    return {
      statusCode: 504,
      error: 'Gemini analysis timed out waiting for the model. Please try again in a moment.',
    };
  }

  if (isInvalidApiKeyOrAuthError(summary)) {
    return {
      statusCode: 403,
      error: 'Gemini API authentication failed. Verify the server GEMINI_API_KEY configuration.',
    };
  }

  if (
    summary.status === 429 ||
    summary.apiStatus === 'RESOURCE_EXHAUSTED' ||
    summary.message.includes('RESOURCE_EXHAUSTED')
  ) {
    return {
      statusCode: 429,
      error: 'Gemini API quota limit reached. Please retry shortly or check quota limits.',
    };
  }

  if (
    summary.status === 503 ||
    summary.apiStatus === 'UNAVAILABLE' ||
    summary.message.includes('UNAVAILABLE')
  ) {
    return {
      statusCode: 503,
      error: `Gemini service is temporarily unavailable: ${summary.message}`,
    };
  }

  if (summary.status === 400) {
    return {
      statusCode: 400,
      error: `Gemini API rejected the request: ${summary.message}`,
    };
  }

  return {
    statusCode: 500,
    error: `Analysis failed: ${summary.message}`,
  };
}
