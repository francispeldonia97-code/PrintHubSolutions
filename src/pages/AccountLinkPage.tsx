import React, { useState } from 'react';
import { requestAccountEmail } from '../lib/gmail';

/** Reads the token from a link such as #auth?reset=... or #auth?verify=... */
export const readAccountLink = () => {
  const params = new URLSearchParams(window.location.hash.split('?')[1] || '');
  const reset = params.get('reset');
  const verify = params.get('verify');
  if (reset) return { purpose: 'reset' as const, token: reset };
  if (verify) return { purpose: 'verify' as const, token: verify };
  if (params.has('forgot')) return { purpose: 'forgot' as const, token: '' };
  return null;
};

export const AccountLinkPage: React.FC<{ purpose: 'reset' | 'verify' | 'forgot'; token: string }> = ({ purpose, token }) => {
  const [password, setPassword] = useState('');
  const [email, setEmail] = useState('');
  const isForgot = purpose === 'forgot';
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState('');
  const isReset = purpose === 'reset';

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      if (isForgot) {
        await requestAccountEmail(email, 'reset');
        setDone(true);
        return;
      }
      const res = await fetch(`/api/account/${isReset ? 'reset-password' : 'verify-email'}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, password: isReset ? password : undefined }),
      });
      if (!res.ok) throw new Error((await res.json().catch(() => null))?.error || 'Something went wrong. Please try again.');
      setDone(true);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex-1 bg-light-surface-container-low flex items-center justify-center px-4 py-12">
      <form onSubmit={submit} className="w-full max-w-md bg-light-surface rounded-xl border border-light-outline-variant p-gutter-lg flex flex-col gap-gutter-md text-center">
        <h1 className="font-headline text-headline-md text-light-on-surface">
          {isForgot ? 'Forgot your password?' : isReset ? 'Set a new password' : 'Verify your email'}
        </h1>
        {done ? (
          <>
            <p role="status" className="font-body text-body-md text-light-on-surface">
              {isForgot ? 'Request received. If that email has an account, we will send a reset link to it.' : isReset ? 'Your password has been changed. You can sign in now.' : 'Your email is verified. Thank you!'}
            </p>
            <a href="#auth" onClick={() => window.setTimeout(() => window.location.reload())} className="font-label text-label-lg text-light-primary underline">
              Continue
            </a>
          </>
        ) : (
          <>
            {isForgot && (
              <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Your account email" aria-label="Your account email"
                className="w-full rounded-md border border-light-outline-variant bg-light-surface px-4 py-3 font-body text-body-md text-light-on-surface" />
            )}
            {isReset && (
              <input type="password" required minLength={8} maxLength={72} autoComplete="new-password" value={password}
                onChange={(e) => setPassword(e.target.value)} placeholder="New password (at least 8 characters)" aria-label="New password"
                className="w-full rounded-md border border-light-outline-variant bg-light-surface px-4 py-3 font-body text-body-md text-light-on-surface" />
            )}
            {error && <p role="alert" className="font-body text-body-sm text-light-error">{error}</p>}
            <button type="submit" disabled={busy} className="min-h-11 rounded-full bg-light-primary text-light-on-primary font-label text-label-lg cursor-pointer disabled:opacity-60">
              {busy ? 'Please wait…' : isForgot ? 'Request reset link' : isReset ? 'Change password' : 'Verify my email'}
            </button>
          </>
        )}
      </form>
    </div>
  );
};
