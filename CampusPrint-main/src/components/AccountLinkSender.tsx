import React, { useState } from 'react';
import { gmailLink } from '../lib/gmail';

/** Admin tool: makes a one-time link and opens it as a ready-to-send Gmail message. */
export const AccountLinkSender: React.FC = () => {
  const [email, setEmail] = useState('');
  const [mail, setMail] = useState('');
  const [error, setError] = useState('');

  const create = async (purpose: 'reset' | 'verify') => {
    setMail('');
    setError('');
    try {
      const res = await fetch('/api/admin/account-links', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, purpose }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      const link = `${window.location.origin}/#auth?${purpose}=${data.token}`;
      const reset = purpose === 'reset';
      setMail(gmailLink(
        data.email,
        reset ? 'Reset your Campus Print password' : 'Verify your Campus Print email',
        `Hello,\n\nOpen this link to ${reset ? 'set a new password (valid for 1 hour)' : 'verify your email (valid for 3 days)'}:\n${link}\n\nIf you did not ask for this, ignore this message.\n\nCampus Print`,
      ));
    } catch (err) {
      setError((err as Error).message || 'Could not create the link.');
    }
  };

  const button = 'min-h-11 px-4 rounded-full border border-light-outline-variant font-label text-label-md text-light-primary cursor-pointer';

  return (
    <details className="mx-4 sm:mx-6 mt-4 rounded-lg border border-light-outline-variant bg-light-surface p-gutter-md">
      <summary className="font-label text-label-lg text-light-on-surface cursor-pointer">Send a password reset or verification email</summary>
      <p className="mt-2 font-body text-body-sm text-light-on-surface-variant">
        Only send a link if the request came from that same email address.
      </p>
      <div className="mt-3 flex flex-wrap gap-gutter-sm">
        <input type="email" value={email} onChange={(e) => { setEmail(e.target.value); setMail(''); }} placeholder="Account email" aria-label="Account email"
          className="flex-1 min-w-56 rounded-md border border-light-outline-variant bg-light-surface px-3 py-2 font-body text-body-md text-light-on-surface" />
        <button type="button" className={button} onClick={() => void create('reset')}>Reset link</button>
        <button type="button" className={button} onClick={() => void create('verify')}>Verification link</button>
      </div>
      {error && <p role="alert" className="mt-2 font-body text-body-sm text-light-error">{error}</p>}
      {mail && (
        <a href={mail} target="_blank" rel="noreferrer" className="mt-3 inline-flex items-center min-h-11 px-4 rounded-full bg-light-primary text-light-on-primary font-label text-label-md">
          Open in Gmail
        </a>
      )}
    </details>
  );
};
