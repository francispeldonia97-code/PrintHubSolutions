import React, { useCallback, useEffect, useState } from 'react';
import { gmailLink } from '../lib/gmail';

type Request = { email: string; purpose: 'reset' | 'verify'; requested_at: string; token: string };

const emailFor = ({ email, purpose, token }: Request) => {
  const link = `${window.location.origin}/#auth?${purpose}=${token}`;
  const reset = purpose === 'reset';
  return gmailLink(
    email,
    reset ? 'Reset your Campus Print password' : 'Verify your Campus Print email',
    `Hello,\n\nOpen this link to ${reset ? 'set a new password (valid for 1 hour)' : 'verify your email (valid for 3 days)'}:\n${link}\n\nIf you did not ask for this, ignore this message.\n\nCampus Print`,
  );
};

/** Admin inbox: password reset and verification requests, each ready to send from Gmail. */
export const AccountLinkSender: React.FC = () => {
  const [requests, setRequests] = useState<Request[]>([]);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/account-requests', { credentials: 'same-origin' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setRequests(data.requests || []);
      setError('');
    } catch (err) {
      setError((err as Error).message || 'Could not load requests.');
    }
  }, []);

  // Check for new requests every 30 seconds.
  useEffect(() => {
    void load();
    const timer = window.setInterval(() => void load(), 30000);
    return () => window.clearInterval(timer);
  }, [load]);

  const remove = async ({ email, purpose }: Request) => {
    await fetch('/api/admin/account-requests', {
      method: 'DELETE',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, purpose }),
    });
    void load();
  };

  return (
    <section className="mx-4 sm:mx-6 mt-4 rounded-lg border border-light-outline-variant bg-light-surface p-gutter-md">
      <h2 className="font-label text-label-lg text-light-on-surface">Email requests ({requests.length})</h2>
      {error && <p role="alert" className="mt-2 font-body text-body-sm text-light-error">{error}</p>}
      {!error && requests.length === 0 && (
        <p className="mt-2 font-body text-body-sm text-light-on-surface-variant">No password reset or verification requests.</p>
      )}
      <ul className="mt-2 flex flex-col gap-gutter-sm">
        {requests.map((item) => (
          <li key={`${item.email}-${item.purpose}`} className="flex flex-wrap items-center gap-gutter-sm">
            <span className="flex-1 min-w-56 font-body text-body-md text-light-on-surface">
              {item.purpose === 'reset' ? 'Password reset' : 'Email verification'} · {item.email}
            </span>
            <a href={emailFor(item)} target="_blank" rel="noreferrer" className="inline-flex items-center min-h-11 px-4 rounded-full bg-light-primary text-light-on-primary font-label text-label-md">
              Open in Gmail
            </a>
            <button type="button" onClick={() => void remove(item)} className="min-h-11 px-4 rounded-full border border-light-outline-variant font-label text-label-md text-light-primary cursor-pointer">
              Mark as sent
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
};
