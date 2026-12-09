# Vercel Deployment Checklist

## 1. Create the external services

### Supabase
1. Create a project at https://supabase.com.
2. Open **SQL Editor**, paste the contents of `supabase/schema.sql`, and run it. This creates the tables, enables Row Level Security, and creates the private `print-files` storage bucket.
3. Open **Project Settings → API** and copy the **Project URL** and the **service_role** key (keep this one secret; it is server-only).

No separate file storage service is needed: uploads go to the private `print-files` Supabase Storage bucket (4 MB per file).

## 2. Configure Vercel

1. Push this folder to a private GitHub repository.
2. In Vercel, choose **Add New → Project** and import the repository.
3. Framework preset: **Vite**.
4. Build command: `npm run build`.
5. Output directory: `dist`.
6. Keep the `api/` folder at the repository root; Vercel detects functions from this folder. The `vercel.json` function glob is `api/**/*.ts` so it matches the catch-all TypeScript handler.
7. Set the install command to `npm install --legacy-peer-deps`, then add these Environment Variables for Production, Preview, and Development as appropriate:

| Variable | Value |
|---|---|
| `SUPABASE_URL` | Your Supabase Project URL |
| `SUPABASE_SERVICE_ROLE_KEY` | Your Supabase service_role key |
| `SESSION_SECRET` | A random secret of at least 32 characters |

Generate a session secret locally with:

```bash
openssl rand -base64 48
```

8. Deploy.

## 3. First-run setup

1. Open the deployed site and register the owner's email/password account.
2. In Supabase, open **Table Editor → users**.
3. Find the new user row by email.
4. Change these columns manually:
   - `role`: `admin`
   - `account_type`: `Super Admin`
   - `branch`: `All Branches`
5. Sign out and sign back in. The account will now receive the Super Admin dashboard.
6. Add real staff and inventory records. To provision a staff login, create the user's account first, then update that user's `users` row to `role = staff`, `account_type = Staff`, and the correct `branch`.
7. Test customer registration, login, logout, order placement, tracking, staff status updates, and file uploads.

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

- Email verification is not implemented. A user can currently register with an email address without proving they own it. Add email verification before accepting public signups.
- Password reset is not implemented.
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
