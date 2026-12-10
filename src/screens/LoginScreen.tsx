import { useState, type FormEvent } from 'react';
import { ArrowLeft, Circle, Mail } from 'lucide-react';
import { OfflineReady } from '../wellness/OfflineReady';
import { Button } from '../components/UI';
import { isFirebaseConfigured } from '../lib/firebase';
import { authErrorCode, authFeedback } from '../lib/authFeedback';
import { useZenFlowAuth } from '../context/AppContext';

type Mode = 'welcome' | 'login' | 'signup' | 'reset';

export function LoginScreen({ onSOS, loadingAccount }: { onSOS: () => void; loadingAccount: boolean }) {
  const [mode, setMode] = useState<Mode>('welcome');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const { loginWithEmail, loginWithGoogle, resetPassword, enterDemo } = useZenFlowAuth();

  function changeMode(next: Mode) {
    setMode(next);
    setPassword('');
    setError('');
    setNotice('');
  }

  async function run(action: () => Promise<void>) {
    setError('');
    setNotice('');
    setPending(true);
    try { await action(); }
    catch (cause) { setError(authFeedback(cause)); }
    finally { setPending(false); }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void run(async () => {
      if (mode !== 'reset') {
        await loginWithEmail(email, password, mode === 'signup');
        return;
      }
      try { await resetPassword(email); }
      catch (cause) { if (authErrorCode(cause) !== 'auth/user-not-found') throw cause; }
      setNotice('If an account exists for this email, a reset link will be sent.');
    });
  }

  return (
    <main className="zen-shell grid place-items-center px-6 py-12">
      <div className="w-full max-w-sm space-y-7">
        <div className="zen-accent grid h-36 place-items-center rounded-[16px]" aria-hidden="true">
          <Circle size={62} strokeWidth={1} className="text-white" />
        </div>
        <div className="space-y-2">
          <h1 className="text-3xl font-semibold tracking-tight">ZenFlow</h1>
          <p className="zen-label">Breathing, grounding, and recovery.</p>
        </div>
        {mode === 'welcome' ? (
          <div className="grid gap-3">
            {isFirebaseConfigured && <>
              <Button disabled={pending || loadingAccount} onClick={() => changeMode('login')}><Mail size={18} /> Continue with email</Button>
              <Button variant="outline" disabled={pending || loadingAccount} onClick={() => void run(loginWithGoogle)}>Continue with Google</Button>
            </>}
            {loadingAccount && <p role="status" className="zen-label">Checking your account…</p>}
            {!isFirebaseConfigured && <p className="zen-label">Account sign-in needs a Firebase web configuration.</p>}
            <Button variant="secondary" onClick={enterDemo} disabled={pending}>Try the demo</Button>
          </div>
        ) : (
          <form onSubmit={submit} className="grid gap-3">
            <button type="button" className="flex items-center gap-2 text-sm" disabled={pending} onClick={() => changeMode('welcome')}>
              <ArrowLeft size={18} /> Back to sign-in options
            </button>
            <h2 className="zen-title">{mode === 'reset' ? 'Reset your password' : mode === 'signup' ? 'Create an account' : 'Sign in'}</h2>
            <label className="grid gap-1 text-sm">Email address
              <input className="zen-field w-full" type="email" autoComplete="email" required value={email} onChange={event => setEmail(event.target.value)} />
            </label>
            {mode !== 'reset' && <label className="grid gap-1 text-sm">Password
              <input className="zen-field w-full" type="password" autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                required minLength={mode === 'signup' ? 6 : undefined} value={password} onChange={event => setPassword(event.target.value)} />
            </label>}
            <Button type="submit" disabled={pending}>
              {pending ? 'Please wait…' : mode === 'reset' ? 'Send reset link' : mode === 'signup' ? 'Create account' : 'Sign in'}
            </Button>
            <div className="flex flex-wrap gap-3 text-sm">
              {mode === 'login' ? <>
                <button type="button" disabled={pending} onClick={() => changeMode('signup')}>Create an account</button>
                <button type="button" disabled={pending} onClick={() => changeMode('reset')}>Forgot password?</button>
              </> : <button type="button" disabled={pending} onClick={() => changeMode('login')}>Back to sign in</button>}
            </div>
          </form>
        )}
        {error && <p role="alert" className="text-sm text-error">{error}</p>}
        {notice && <p role="status" className="zen-label">{notice}</p>}
        <Button variant="ghost" className="w-full" onClick={onSOS}>Open Crisis Mode</Button>
        <OfflineReady />
      </div>
    </main>
  );
}
