# PrintHub Solutions Security Specification

## Authentication
- Email/password accounts are stored in MongoDB.
- Passwords are hashed with bcrypt; plaintext passwords are never stored.
- Authenticated sessions use signed JWTs stored in HTTP-only, SameSite=Lax cookies.
- Session signing requires `SESSION_SECRET` with at least 32 characters.
- Login and registration endpoints are rate-limited.
- Public registration can create customer accounts only. Admin and staff roles must be assigned by an existing administrator or directly by the owner during initial provisioning.
- Email verification and password reset are not implemented yet and are required before unrestricted public launch.

## Data protection
- MongoDB is mandatory for API persistence. The application does not silently fall back to in-memory data.
- Customer order reads are scoped to the authenticated account.
- Staff and administrator APIs enforce role checks on the server.
- Customer file uploads require authentication and are scoped to `printhub/<user-id>/`.
- Uploaded files are stored in MongoDB GridFS and can be downloaded only through a staff-protected API endpoint.
- Never expose `MONGODB_URI` or `SESSION_SECRET` to browser code.

## Operational safeguards
- Demo orders, inventory, and staff accounts are not seeded into production.
- Payment references are not automatically verified. Staff must verify payments manually.
- Verify the business address, branch information, pickup instructions, delivery region, and delivery fees before launch.
