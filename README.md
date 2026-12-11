# PrintHub Solutions

PrintHub Solutions is a Vite + React + TypeScript storefront with an Express API, Supabase (Postgres) persistence, email/password authentication, and private file uploads stored in Supabase Storage.

## Stack

- Frontend: React, TypeScript, Vite
- Hosting: Vercel
- API: Express deployed as a Vercel serverless function (`api/[...path].ts`)
- Database: Supabase (Postgres)
- Authentication: Email/password, bcrypt password hashes, signed HTTP-only session cookies
- File storage: Supabase Storage (private `print-files` bucket), 4 MB per file

## Local development

1. Create a Supabase project and run `supabase/schema.sql` in the SQL Editor.
2. Copy `.env.example` to `.env` and fill in `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` and `SESSION_SECRET`.
3. Install dependencies with `npm install --legacy-peer-deps`.
4. Run `npm run dev`.

## Deploy to Vercel

See `DEPLOYMENT_CHECKLIST.md` for the full setup. Add every required environment variable to the Vercel project before deploying.

## Important production limitations

- Email address verification and self-service password reset are not implemented yet. Do not open public registration to real customers until email verification and account recovery are added.
- New registrations are always customers. The first admin is created once from the **Admin setup** tab on the login page, using the `ADMIN_SETUP_KEY` environment variable; that tab disappears as soon as an admin exists. After that, admins create other admin accounts from the Super Admin dashboard (Team → Add admin). The public registration form cannot grant elevated roles.
- Payment collection is not integrated with a payment gateway. GCash/Maya/bank references require manual staff verification.
- Inventory and team collections start empty. Add real branch, inventory, and staff data before relying on those dashboards.
- Uploaded files are stored in Supabase Storage and count toward your project's storage quota. Only staff and admin accounts can download them.

## Security notes

- Never commit `.env`.
- Never expose `SUPABASE_SERVICE_ROLE_KEY` or `SESSION_SECRET` in `VITE_` variables.
- Use HTTPS in production. Vercel's production deployment provides HTTPS and secure session cookies.
- Keep Row Level Security enabled on every table (the schema does this). The service role key bypasses RLS, so it must only ever live on the server.
