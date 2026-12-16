import assert from 'node:assert/strict';
import test from 'node:test';
import { formatFirebaseAuthError } from './firebaseAuthErrors.ts';

test('formatFirebaseAuthError maps common Firebase popup errors to actionable copy', () => {
  const closedMsg = formatFirebaseAuthError({ code: 'auth/popup-closed-by-user' });
  assert.match(closedMsg, /popup was closed/i);

  const blockedMsg = formatFirebaseAuthError({ code: 'auth/popup-blocked' });
  assert.match(blockedMsg, /blocked the google sign-in popup/i);

  const domainMsg = formatFirebaseAuthError({ code: 'auth/unauthorized-domain' });
  assert.match(domainMsg, /authorized domains/i);

  const genericMsg = formatFirebaseAuthError(new Error('Unexpected upstream failure'));
  assert.equal(genericMsg, 'Unexpected upstream failure');
});
