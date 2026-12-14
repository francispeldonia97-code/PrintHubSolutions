/** Opens a new Gmail message with everything filled in; the sender still has to press Send. */
export const gmailLink = (to: string, subject: string, body: string) =>
  `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(to)}&su=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;

/** Asks the admin to email a reset or verification link to this address. */
export const requestAccountEmail = async (email: string, purpose: 'reset' | 'verify') => {
  const res = await fetch('/api/account/request', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, purpose }),
  });
  if (!res.ok) throw new Error((await res.json().catch(() => null))?.error || 'Could not send your request. Please try again.');
};
