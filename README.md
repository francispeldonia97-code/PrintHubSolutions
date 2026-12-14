# Campus Print

Campus Print is a Vite + React + TypeScript storefront with an Express API, Supabase (Postgres) persistence, email/password authentication, and private file uploads stored in Supabase Storage.

## Stack

- Frontend: React, TypeScript, Vite
- Hosting: Vercel
- API: Express deployed as a Vercel serverless function (`api/[...path].ts`)
- Database: Supabase (Postgres)
- Authentication: Email/password, bcrypt password hashes, signed HTTP-only session cookies
- File storage: Supabase Storage (private `print-files` bucket), 4 MB per file

## Local development

1. Create a Supabase project and run `supabase/schema.sql` in the SQL Editor.
   - Already set up before password reset / email verification was added? Also run `supabase/add_email_verification.sql` once (safe to run again). Without it, those requests fail with "Could not send your request".
2. Copy `.env.example` to `.env` and fill in `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` and `SESSION_SECRET`.
3. Install dependencies with `npm install --legacy-peer-deps`.
4. Run `npm run dev`.

## Deploy to Vercel

See `DEPLOYMENT_CHECKLIST.md` for the full setup. Add every required environment variable to the Vercel project before deploying.

## Important production limitations

- Email address verification and self-service password reset are not implemented yet. Do not open public registration to real customers until email verification and account recovery are added.
- New registrations are always customers. The first admin is created once from the **Admin setup** tab on the login page, using the `ADMIN_SETUP_KEY` environment variable; that tab disappears as soon as an admin exists. After that, admins create other admin accounts from the Super Admin dashboard (Team → Add admin). Staff logins are created by an admin from the Super Admin dashboard (Team → Add staff): enter name, email, branch and a temporary password, and the staff member can sign in right away and open the Staff Portal. Suspending them from the team list also blocks their login. The public registration form cannot grant elevated roles.
- Payment collection is not integrated with a payment gateway. GCash/Maya/bank references require manual staff verification.
- Inventory and team collections start empty. Add real branch, inventory, and staff data before relying on those dashboards.
- Uploaded files are stored in Supabase Storage and count toward your project's storage quota. Only staff and admin accounts can download them.

## Security notes

- Never commit `.env`.
- Never expose `SUPABASE_SERVICE_ROLE_KEY` or `SESSION_SECRET` in `VITE_` variables.
- Use HTTPS in production. Vercel's production deployment provides HTTPS and secure session cookies.
- Keep Row Level Security enabled on every table (the schema does this). The service role key bypasses RLS, so it must only ever live on the server.

## Reports API (sharing sales data with another website)

A read-only, secret-key API lets another website's **server** show this shop's sales numbers. It returns totals only: no customer names, addresses, phone numbers or payment references. Revenue counts Completed orders.

1. Set `REPORTS_API_KEY` to a long random value on this server (`.env` locally, or Vercel environment variables), then restart or redeploy.
2. Run `supabase/schema.sql` once so the `report_*` database functions exist.
3. From the other site's **server code** (never from browser code, where the key would be visible to everyone), send the key as a bearer token:

```bash
curl -H "Authorization: Bearer $REPORTS_API_KEY" "https://YOUR-SITE/api/reports/summary?days=30"
```

| Endpoint | Returns |
| --- | --- |
| `GET /api/reports/summary?days=30` | Orders, completed orders, revenue, average order, items sold, orders by status |
| `GET /api/reports/top-products?days=30&limit=10` | Best-selling items by revenue |
| `GET /api/reports/sales-by-day?days=30` | Daily orders and revenue (Asia/Manila dates) |
| `GET /api/reports/sales-by-shop?days=30` | Orders and revenue per shop |

`days` accepts 1 to 365 (default 30) and `limit` accepts 1 to 100 (default 10). Requests are limited to 60 per minute per IP. To rotate the key, change `REPORTS_API_KEY` and update the other site.
