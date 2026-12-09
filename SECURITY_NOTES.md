# Security Notes

- Passwords are hashed with bcrypt before storage. Password hashes are kept in the `auth_accounts` table, separate from profile records.
- Session tokens are signed with `SESSION_SECRET` and stored in an HTTP-only cookie. The cookie is Secure in production and expires after seven days.
- All tables have Row Level Security enabled with no policies, so the public anon key cannot read or write data; only the server's service role key can.
- Login and registration endpoints are rate-limited.
- Public registration can only create customer accounts. Admin/staff roles must be assigned directly in Supabase by the owner.
- Uploads require a signed-in account, are limited to 4 MB and listed file types, are rate-limited, and are stored in a private Supabase Storage bucket under `<user-id>/`.
- Staff-only file access is provided through `/api/uploads/access`; the endpoint requires an authenticated staff/admin session.
- Supabase is required for persistent operations. If it is unavailable, API requests fail rather than silently storing data in process memory.

Not yet implemented: email verification, password reset, and CSRF tokens beyond the SameSite cookie policy. These should be completed and tested before a public production launch.
