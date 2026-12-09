export interface FirebaseClientConfigLike {
  apiKey?: unknown;
  authDomain?: unknown;
  projectId?: unknown;
  appId?: unknown;
  firestoreDatabaseId?: unknown;
}

export function isFirebaseAuthConfigValid(config: FirebaseClientConfigLike | null | undefined): boolean {
  if (!config || typeof config !== 'object') return false;
  const required = [config.apiKey, config.authDomain, config.projectId, config.appId];
  return required.every((val) => {
    if (typeof val !== 'string') return false;
    const trimmed = val.trim();
    return (
      trimmed.length > 0 &&
      !trimmed.includes('remixed-project-id') &&
      !trimmed.includes('YOUR_')
    );
  });
}

export function extractFirebaseAuthCode(error: unknown): string {
  if (!error || typeof error !== 'object') return '';
  if ('code' in error && typeof (error as { code?: unknown }).code === 'string') {
    return (error as { code: string }).code;
  }
  const msg = error instanceof Error ? error.message : String(error);
  const match = msg.match(/\((auth\/[a-z0-9-]+)\)/i);
  return match ? match[1].toLowerCase() : '';
}

export function isAuthPopupCancelled(error: unknown): boolean {
  const code = extractFirebaseAuthCode(error);
  return code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request';
}

export function formatFirebaseAuthError(error: unknown, currentHostname?: string): string {
  const code = extractFirebaseAuthCode(error);
  const host =
    (currentHostname ?? (typeof window !== 'undefined' ? window.location.hostname : '')).trim() ||
    'this domain';

  switch (code) {
    case 'auth/popup-blocked':
      return 'Sign-in popup was blocked by your browser. Allow popups for this site and try again.';
    case 'auth/popup-closed-by-user':
      return 'Google Sign-In was cancelled because the popup window was closed.';
    case 'auth/cancelled-popup-request':
      return 'Another sign-in request superseded this attempt. Please try again.';
    case 'auth/unauthorized-domain':
      return `Domain "${host}" is not authorized for Google Sign-In. Add "${host}" in Firebase Console -> Authentication -> Settings -> Authorized domains.`;
    case 'auth/operation-not-allowed':
      return 'Google Sign-In is not enabled for this Firebase project. Enable the Google provider in Firebase Console -> Authentication -> Sign-in method.';
    case 'auth/network-request-failed':
      return 'Network error while contacting Google Sign-In. Check your connection and try again.';
    case 'auth/web-storage-unsupported':
      return 'Browser storage or third-party cookies are disabled. Enable cookies/storage for this site to sign in.';
    case 'auth/invalid-api-key':
    case 'auth/api-key-not-valid':
    case 'auth/app-not-authorized':
    case 'auth/configuration-not-found':
      return 'Firebase Authentication configuration is invalid or missing. Verify your Firebase project settings in Firebase Console.';
    case 'auth/user-disabled':
      return 'This Google account has been disabled in Firebase Authentication.';
    case 'auth/too-many-requests':
      return 'Too many sign-in attempts. Please wait a moment and try again.';
    case 'auth/account-exists-with-different-credential':
      return 'An account already exists with this email using a different sign-in provider.';
    case 'auth/internal-error':
      return 'Firebase Authentication encountered an internal error. Verify Authorized Domains and Google provider setup in Firebase Console.';
    default: {
      if (error instanceof Error && error.message.trim().length > 0) {
        return error.message;
      }
      return 'Google Sign-In failed. Please verify your network and Firebase Authentication configuration.';
    }
  }
}
