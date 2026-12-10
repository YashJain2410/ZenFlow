const messages: Record<string, string> = {
  'auth/unauthorized-domain': 'Google sign-in is unavailable on this address. Add this hostname under Firebase Authentication → Settings → Authorized domains.',
  'auth/operation-not-allowed': 'This sign-in method is disabled in Firebase Authentication.',
  'auth/popup-blocked': 'Allow pop-ups for this site, then try Google sign-in again.',
  'auth/invalid-credential': 'The email or password is incorrect.',
  'auth/wrong-password': 'The email or password is incorrect.',
  'auth/user-not-found': 'The email or password is incorrect.',
  'auth/email-already-in-use': 'An account already uses this email. Sign in or reset the password.',
  'auth/invalid-email': 'Enter a valid email address.',
  'auth/weak-password': 'Choose a password of at least six characters.',
  'auth/network-request-failed': 'ZenFlow could not reach Firebase. Check your connection and try again.',
  'auth/too-many-requests': 'There have been too many attempts. Try again later.',
  'auth/account-exists-with-different-credential': 'Use the sign-in method you originally chose for this email address.',
  'auth/invalid-api-key': 'The Firebase web configuration needs to be updated.',
};

export function authErrorCode(error: unknown) {
  return error && typeof error === 'object' && 'code' in error && typeof error.code === 'string' ? error.code : '';
}

export function authFeedback(error: unknown) {
  const code = authErrorCode(error);
  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') return '';
  return messages[code] ?? 'ZenFlow could not complete this request. Please try again.';
}
