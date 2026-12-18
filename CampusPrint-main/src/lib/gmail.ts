/** The store's Gmail address. Set VITE_SUPPORT_EMAIL in .env and in Vercel. */
export const SUPPORT_EMAIL: string = (import.meta as unknown as { env: Record<string, string | undefined> }).env
  .VITE_SUPPORT_EMAIL || '';

/** Opens a new Gmail message with everything filled in; the sender still has to press Send. */
export const gmailLink = (to: string, subject: string, body: string) =>
  `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(to)}&su=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
