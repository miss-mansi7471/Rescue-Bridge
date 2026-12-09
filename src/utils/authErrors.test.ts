import test from 'node:test';
import assert from 'node:assert/strict';
import {
  extractFirebaseAuthCode,
  formatFirebaseAuthError,
  isAuthPopupCancelled,
  isFirebaseAuthConfigValid,
} from './authErrors';

test('isFirebaseAuthConfigValid validates required Firebase config fields and rejects placeholders', () => {
  assert.equal(
    isFirebaseAuthConfigValid({
      apiKey: 'AIzaTestKey123',
      authDomain: 'example-app.firebaseapp.com',
      projectId: 'example-app',
      appId: '1:123:web:abc',
    }),
    true
  );

  assert.equal(
    isFirebaseAuthConfigValid({
      apiKey: '',
      authDomain: 'example-app.firebaseapp.com',
      projectId: 'example-app',
      appId: '1:123:web:abc',
    }),
    false
  );

  assert.equal(
    isFirebaseAuthConfigValid({
      apiKey: 'AIzaTestKey123',
      authDomain: 'remixed-project-id.firebaseapp.com',
      projectId: 'remixed-project-id',
      appId: '1:123:web:abc',
    }),
    false
  );

  assert.equal(isFirebaseAuthConfigValid(null), false);
});

test('extractFirebaseAuthCode and isAuthPopupCancelled identify auth error codes cleanly', () => {
  const errWithCode = Object.assign(new Error('Firebase: Error (auth/popup-blocked).'), {
    code: 'auth/popup-blocked',
  });
  assert.equal(extractFirebaseAuthCode(errWithCode), 'auth/popup-blocked');
  assert.equal(isAuthPopupCancelled(errWithCode), false);

  const closedErr = { code: 'auth/popup-closed-by-user' };
  assert.equal(isAuthPopupCancelled(closedErr), true);

  const cancelledErr = new Error('Firebase: Error (auth/cancelled-popup-request).');
  assert.equal(extractFirebaseAuthCode(cancelledErr), 'auth/cancelled-popup-request');
  assert.equal(isAuthPopupCancelled(cancelledErr), true);
});

test('formatFirebaseAuthError returns actionable messages for popup, domain, network, and config errors', () => {
  assert.match(
    formatFirebaseAuthError({ code: 'auth/popup-blocked' }),
    /popup was blocked/i
  );

  const domainMsg = formatFirebaseAuthError(
    { code: 'auth/unauthorized-domain' },
    'localhost'
  );
  assert.match(domainMsg, /localhost/);
  assert.match(domainMsg, /Authorized domains/i);

  assert.match(
    formatFirebaseAuthError({ code: 'auth/network-request-failed' }),
    /Network error/i
  );

  assert.match(
    formatFirebaseAuthError({ code: 'auth/operation-not-allowed' }),
    /Google provider/i
  );

  assert.match(
    formatFirebaseAuthError({ code: 'auth/invalid-api-key' }),
    /configuration is invalid/i
  );

  assert.match(
    formatFirebaseAuthError({ code: 'auth/web-storage-unsupported' }),
    /cookies\/storage/i
  );

  assert.equal(
    formatFirebaseAuthError(new Error('Custom auth failure')),
    'Custom auth failure'
  );
});
