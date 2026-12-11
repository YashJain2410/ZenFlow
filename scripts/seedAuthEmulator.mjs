// These credentials are public fixtures for the local Auth Emulator.
const testAccounts = [
  'qa-alex@zenflow.test',
  'qa-jordan@zenflow.test',
  'qa-sam@zenflow.test',
];
const password = 'ZenFlow-QA-Only-2026!';
const authEndpoint = 'http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:';
const apiKey = 'AIzaZenFlowEmulator';

async function call(operation, email) {
  const response = await fetch(`${authEndpoint}${operation}?key=${apiKey}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email, password, returnSecureToken: true }),
    signal: AbortSignal.timeout(5000),
  });
  return { ok: response.ok, body: await response.json() };
}

async function seedAccounts() {
  for (const email of testAccounts) {
    const signup = await call('signUp', email);
    if (!signup.ok && signup.body.error?.message !== 'EMAIL_EXISTS') {
      throw new Error(`Could not create ${email}. ${signup.body.error?.message || 'Emulator request failed.'}`);
    }

    const signin = await call('signInWithPassword', email);
    if (!signin.ok || !signin.body.idToken) {
      throw new Error(`Could not verify ${email}. If its fixture password was changed, use a fresh emulator data directory or restore the original password.`);
    }
    console.log(`Ready: ${email}`);
  }
}

seedAccounts().catch(error => {
  console.error(error.message);
  if (error instanceof TypeError || error.name === 'TimeoutError') {
    console.error('Start the Auth Emulator with npm run auth:emulator, then retry.');
  }
  process.exitCode = 1;
});
