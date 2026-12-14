# Vercel Deployment Checklist

## 1. Create the external services

### Supabase
1. Create a project at https://supabase.com.
2. Open **SQL Editor**, paste the contents of `supabase/schema.sql`, and run it. This creates the tables, enables Row Level Security, and creates the private `print-files` storage bucket. If your database was created from an older version of the script, also run `supabase/add_email_verification.sql` once; it adds the `account_requests` table and the `email_verified_at` column that password reset and email verification need.
3. Open **Project Settings → API** and copy the **Project URL** and the **service_role** key (keep this one secret; it is server-only).

No separate file storage service is needed: uploads go to the private `print-files` Supabase Storage bucket (4 MB per file).

## 2. Configure Vercel

1. Push this folder to a private GitHub repository.
2. In Vercel, choose **Add New → Project** and import the repository.
3. Framework preset: **Vite**.
4. Build command: `npm run build`.
5. Output directory: `dist`.
6. Set the install command to `npm install --legacy-peer-deps`, then add these Environment Variables for Production, Preview, and Development as appropriate:

| Variable | Value |
|---|---|
| `SUPABASE_URL` | Your Supabase Project URL |
| `SUPABASE_SERVICE_ROLE_KEY` | Your Supabase service_role key |
| `SESSION_SECRET` | A random secret of at least 32 characters |
| `ADMIN_SETUP_KEY` | A long random key used once for first-admin setup |

Generate a session secret locally with:

```bash
openssl rand -base64 48
```

7. Deploy.

## 3. First-run setup

1. Add `ADMIN_SETUP_KEY` (a long random value) to the environment variables and redeploy.
2. Open the deployed site, go to the login page, and choose the **Admin setup** tab. Enter your name, email, a password, and the setup key. This works only once; the tab disappears after the first admin exists.
3. You are signed in to the Super Admin dashboard. Create other admins from Team → **Add admin**.
4. Add real staff and inventory records. To provision a staff login, create the user's account first, then update that user's `users` row to `role = staff`, `account_type = Staff`, and the correct `branch`.
5. Test customer registration, login, logout, order placement, tracking, staff status updates, and file uploads.

## 4. API health check

Open:

```text
https://YOUR-VERCEL-DOMAIN/api/health
```

Expected response includes:

```json
{
  "ok": true,
  "database": "supabase",
  "configured": true,
  "reason": null
}
```

Do not consider the deployment ready if the database is unavailable.

## 5. Production blockers to resolve before public launch

- Email verification and password reset are request-based: the user asks, and the admin sends the link from the dashboard by Gmail. Nothing is emailed automatically. Make sure `supabase/add_email_verification.sql` has been run.
- Payment gateways are not integrated; payment references must be verified manually.
- Confirm the business address, branches, pickup instructions, delivery area, fees, and contact details shown in the UI.
- Configure real inventory and staff data.
- Test private file access using a staff account and confirm a customer account cannot access the staff download endpoint.
- Review your Supabase storage quota and delete old uploaded files when needed.

## 6. Notes

- Firebase SDK, configuration, rules, and Google sign-in have been removed.
- Supabase is mandatory for API operations. There is no production in-memory data fallback.
- Demo order, inventory, and staff records are no longer seeded automatically.
- Session cookies are HTTP-only, SameSite=Lax, and Secure in production.
