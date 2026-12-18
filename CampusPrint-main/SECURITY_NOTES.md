# Security Notes

- Passwords are hashed with bcrypt before storage. Password hashes are kept in the `auth_accounts` table, separate from profile records.
- Session tokens are signed with `SESSION_SECRET` and stored in an HTTP-only cookie. The cookie is Secure in production and expires after seven days.
- All tables have Row Level Security enabled with no policies, so the public anon key cannot read or write data; only the server's service role key can.
- Login and registration endpoints are rate-limited.
- Public registration can only create customer accounts. The first admin is created once through the setup flow (protected by `ADMIN_SETUP_KEY`); further admins can only be created by a signed-in admin.
- Uploads require a signed-in account, are limited to 4 MB and listed file types, are rate-limited, and are stored in a private Supabase Storage bucket under `<user-id>/`.
- Staff-only file access is provided through `/api/uploads/access`; the endpoint requires an authenticated staff/admin session.
- Supabase is required for persistent operations. If it is unavailable, API requests fail rather than silently storing data in process memory.

Password reset and email verification are admin-assisted: an admin sends a one-time link from Gmail. Existing sessions are not signed out after a reset. Not yet implemented: CSRF tokens beyond the SameSite cookie policy.
