import test from 'node:test';
import assert from 'node:assert/strict';
import {
  extractGeminiErrorSummary,
  isInvalidApiKeyOrAuthError,
  isLocationUnsupportedError,
  isRetryableModelFailure,
  isTimeoutOrDeadlineError,
  mapGeminiErrorToHttpResponse,
  sanitizeLogMessage,
  shouldFailoverToSecondaryModel,
  shouldRetryWithoutSchemaOnPrimary400,
} from './geminiErrors.ts';

test('sanitizeLogMessage redacts Google API keys and key query params', () => {
  const raw =
    'Request failed for https://generativelanguage.googleapis.com/v1beta/models?key=AIzaSyDummySecretValue1234567890 with token AIzaSyAnotherKeyValue1234567890';
  const cleaned = sanitizeLogMessage(raw);
  assert.equal(cleaned.includes('AIzaSy'), false);
  assert.equal(cleaned.includes('[REDACTED]'), true);
  assert.equal(cleaned.includes('[REDACTED_KEY]'), true);
});

test('extractGeminiErrorSummary parses 400 FAILED_PRECONDITION location error cleanly', () => {
  const err = Object.assign(
    new Error(
      JSON.stringify({
        error: {
          code: 400,
          message: 'User location is not supported for the API use.',
          status: 'FAILED_PRECONDITION',
        },
      })
    ),
    { status: 400 }
  );

  const summary = extractGeminiErrorSummary(err);
  assert.equal(summary.status, 400);
  assert.equal(summary.apiStatus, 'FAILED_PRECONDITION');
  assert.equal(summary.message, 'User location is not supported for the API use.');
  assert.equal(isLocationUnsupportedError(err), true);
  assert.equal(isRetryableModelFailure(err), false);
  assert.equal(shouldFailoverToSecondaryModel(err), false);
  assert.equal(shouldRetryWithoutSchemaOnPrimary400(err), false);

  const mapped = mapGeminiErrorToHttpResponse(err);
  assert.equal(mapped.statusCode, 400);
  assert.match(mapped.error, /FAILED_PRECONDITION/);
  assert.match(mapped.error, /network location/i);
  assert.match(mapped.error, /outbound IP/i);
});

test('extractGeminiErrorSummary handles prefixed JSON messages and 400 schema rejections', () => {
  const err = Object.assign(
    new Error(
      'got status: 400 Bad Request. {"error":{"code":400,"message":"Invalid JSON schema property","status":"INVALID_ARGUMENT"}}'
    ),
    { status: 400 }
  );

  const summary = extractGeminiErrorSummary(err);
  assert.equal(summary.status, 400);
  assert.equal(summary.apiStatus, 'INVALID_ARGUMENT');
  assert.equal(isLocationUnsupportedError(err), false);
  assert.equal(shouldRetryWithoutSchemaOnPrimary400(err), true);

  const mapped = mapGeminiErrorToHttpResponse(err);
  assert.equal(mapped.statusCode, 400);
  assert.match(mapped.error, /Invalid JSON schema property/);
});

test('504 DEADLINE_EXCEEDED triggers secondary failover and maps to HTTP 504', () => {
  const err = Object.assign(
    new Error(
      JSON.stringify({
        error: {
          code: 504,
          message: 'Deadline expired before operation could complete.',
          status: 'DEADLINE_EXCEEDED',
        },
      })
    ),
    { status: 504 }
  );

  assert.equal(isTimeoutOrDeadlineError(err), true);
  assert.equal(isRetryableModelFailure(err), false);
  assert.equal(shouldFailoverToSecondaryModel(err), true);

  const mapped = mapGeminiErrorToHttpResponse(err);
  assert.equal(mapped.statusCode, 504);
  assert.match(mapped.error, /timed out/i);
});

test('429, 503, 404, and 403 auth errors are classified and mapped accurately', () => {
  const err503 = Object.assign(new Error('503 UNAVAILABLE'), { status: 503 });
  assert.equal(isRetryableModelFailure(err503), true);
  assert.equal(shouldFailoverToSecondaryModel(err503), true);
  assert.equal(mapGeminiErrorToHttpResponse(err503).statusCode, 503);

  const err429 = Object.assign(new Error('RESOURCE_EXHAUSTED'), { status: 429 });
  assert.equal(isRetryableModelFailure(err429), true);
  assert.equal(shouldFailoverToSecondaryModel(err429), true);
  assert.equal(mapGeminiErrorToHttpResponse(err429).statusCode, 429);

  const err404 = Object.assign(new Error('NOT_FOUND'), { status: 404 });
  assert.equal(isRetryableModelFailure(err404), false);
  assert.equal(shouldFailoverToSecondaryModel(err404), true);

  const err403 = Object.assign(new Error('API_KEY_INVALID'), { status: 403 });
  assert.equal(isInvalidApiKeyOrAuthError(err403), true);
  assert.equal(isRetryableModelFailure(err403), false);
  assert.equal(shouldFailoverToSecondaryModel(err403), false);
  assert.equal(mapGeminiErrorToHttpResponse(err403).statusCode, 403);
});
